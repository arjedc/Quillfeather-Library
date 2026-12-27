// turning somebody's file into plain pages, here in the browser, so only words are ever sent
const inflate = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
const MAX = 7e6, words = (b) => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); } };
export class Wrong extends Error {}
// an epub is a zip of web pages with a list saying what order they go in
function unzip(buf) {
  const v = new DataView(buf), files = new Map(); let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Wrong('That file is damaged, or it isn’t really an EPUB.');
  let p = v.getUint32(e + 16, true); for (let n = v.getUint16(e + 10, true); n--; ) { if (v.getUint32(p, true) !== 0x02014b50) break; const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true); files.set(words(new Uint8Array(buf, p + 46, nl)), { how, size, at }); p += 46 + nl + xl + cl; }
  return async (name) => { const f = files.get(name); if (!f) return null; const s = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), b = new Uint8Array(buf, s, f.size); return words(f.how ? await inflate(b) : b); };
}
const BLOCK = 'h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,dt,dd,td,figcaption,div,section';
function prose(html) {
  const d = new DOMParser().parseFromString(html, 'text/html'), out = []; d.querySelectorAll('script,style,nav,svg,title').forEach((x) => x.remove()); d.querySelectorAll('br').forEach((x) => x.replaceWith('\n'));
  for (const el of d.body.querySelectorAll(BLOCK)) { if (el.querySelector(BLOCK)) { const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join(' ').trim(); if (own) out.push(own.replace(/\s+/g, ' ')); continue; } const t = el.textContent.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').trim(); if (!t) continue; const h = /^H[1-3]$/.test(el.tagName); out.push(h && t.length < 88 ? t.replace(/\s+/g, ' ').toUpperCase() : el.closest('pre') || /\n.*\n/.test(t) && html.includes('<br') ? t : t.replace(/\s*\n\s*/g, ' ')); }
  return out.length ? out.join('\n\n') : d.body.textContent.trim();
}
export async function unpack(file) {
  if (file.size > 60e6) throw new Wrong('That file is too big. The limit is 60 MB.'); const buf = await file.arrayBuffer(), h = new Uint8Array(buf, 0, Math.min(5, buf.byteLength)), sig = String.fromCharCode(...h); let title = file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' '), author = '', text;
  if (sig === '%PDF-') throw new Wrong('PDFs can’t be turned into pages here. Give us an EPUB or a plain text file.');
  if (sig.startsWith('PK')) {
    const get = unzip(buf), xml = (t) => new DOMParser().parseFromString(t, 'application/xml'), box = await get('META-INF/container.xml'); if (!box) throw new Wrong('That isn’t an EPUB. Give us an EPUB or a plain text file.');
    if (await get('META-INF/encryption.xml').then((t) => t && /xmlenc#aes|adept|kindle|fairplay/i.test(t))) throw new Wrong('That book is locked by the shop it came from, so it can’t be shared.');
    const root = xml(box).getElementsByTagNameNS('*', 'rootfile')[0]?.getAttribute('full-path'), o = xml((await get(root)) || '<x/>'), dir = root.includes('/') ? root.slice(0, root.lastIndexOf('/') + 1) : '', tag = (n) => o.getElementsByTagNameNS('*', n);
    title = tag('title')[0]?.textContent.trim() || title; author = tag('creator')[0]?.textContent.trim() || ''; const items = new Map([...tag('item')].map((i) => [i.getAttribute('id'), i.getAttribute('href')])), out = []; let n = 0;
    for (const r of tag('itemref')) { const href = items.get(r.getAttribute('idref')); if (!href) continue; const name = new URL(href, 'http://x/' + dir).pathname.slice(1), t = await get(decodeURIComponent(name)); if (t) { const p = prose(t); out.push(p); n += p.length; if (n > MAX) throw new Wrong('That book is too long for one volume.'); } } text = out.join('\n\n');
  } else { if (new Uint8Array(buf, 0, Math.min(2000, buf.byteLength)).includes(0)) throw new Wrong('We can’t read that kind of file. Give us an EPUB or a plain text file.'); text = words(buf).replace(/^\ufeff/, ''); if (/^\s*(<!doctype html|<html)/i.test(text)) text = prose(text); }
  text = text.replace(/\r\n?/g, '\n').trim(); if (text.length < 200) throw new Wrong('There are hardly any words in it. If its pages are pictures, it won’t work here.'); if (text.length > MAX) throw new Wrong('That book is too long for one volume.');
  return { title: title.slice(0, 140), author: author.slice(0, 80), text };
}
export async function pack(text) { const b = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }
