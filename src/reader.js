// the book in your hands: two pages, set in columns, a few thousand words at a time, or one long page to scroll
const $ = (s) => document.querySelector(s);
const keep = { get: (k) => { try { return JSON.parse(localStorage.getItem('stacks.' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('stacks.' + k, JSON.stringify(v)); } catch {} } };
export { keep };

// typewriter quotes and dashes, set properly
const set = (t) => t.replace(/(^|[\s([{_\u2014-])"/g, '$1\u201c').replace(/"/g, '\u201d').replace(/(^|[\s([{_\u2014\u201c-])'/g, '$1\u2018').replace(/'/g, '\u2019').replace(/([^-])--(?!-)/g, '$1\u2014');
const inline = (el, t) => set(t).split(/(_[^_\n]{1,400}_)/).forEach((p, i) => { if (i % 2) { const e = document.createElement('em'); e.textContent = p.slice(1, -1); el.append(e); } else if (p) el.append(p); });
const heading = (b) => b.length < 90 && !/\n.*\n/.test(b) && (/^(chapter|book|part|act|scene|canto|volume|letter|section|preface|introduction|epilogue|prologue|contents|appendix|stave)\b/i.test(b) || (/[A-Z]{3}/.test(b) && b === b.toUpperCase() && !/^["'“‘(\[]/.test(b)) || /^[IVXLC]+\.?$/.test(b));

export class Reader {
  constructor(on) {
    this.on = on; this.el = $('#reader'); this.leaf = $('#leaf'); this.size = keep.get('size') || 19; this.long = !!keep.get('long'); this.pages = $('#pages');
    $('#r-mode').onclick = () => { const f = this.parts && this.frac(); this.long = !this.long; keep.set('long', this.long); this.label(); if (this.parts) this.show(this.part, f); }; this.label();
    this.pages.addEventListener('scroll', () => { if (this.rolling && !this.due) this.due = requestAnimationFrame(() => { this.due = 0; if (this.rolling) this.roll(); }); }, { passive: true });
    $('#r-close').onclick = () => this.close(); $('#r-next').onclick = () => this.turn(1); $('#r-prev').onclick = () => this.turn(-1);
    $('#r-big').onclick = () => this.scale(1.5); $('#r-small').onclick = () => this.scale(-1.5);
    $('#r-parts').onchange = (e) => { this.go(+e.target.value, 0, e.target.selectedOptions[0].dataset.h); e.target.blur(); };
    addEventListener('keydown', (e) => { if (!this.shown || e.target.matches('input,select')) return; if (this.rolling && ['ArrowDown', 'ArrowUp', 's', 'S', 'w', 'W'].includes(e.key)) { this.pages.scrollBy({ top: ['ArrowDown', 's', 'S'].includes(e.key) ? 90 : -90 }); e.preventDefault(); } else if (['ArrowRight', 'PageDown', ' ', 'd', 'D'].includes(e.key)) { this.turn(1); e.preventDefault(); } else if (['ArrowLeft', 'PageUp', 'a', 'A'].includes(e.key)) this.turn(-1); else if (e.key === 'Escape') this.close(); });
    let x0 = null; const pg = $('#pages'); pg.addEventListener('pointerdown', (e) => { x0 = e.clientX; }); pg.addEventListener('pointerup', (e) => { if (x0 === null || this.rolling) return; const d = e.clientX - x0; x0 = null; if (Math.abs(d) > 45) this.turn(d < 0 ? 1 : -1); else if (!String(getSelection())) { const r = pg.getBoundingClientRect(), u = (e.clientX - r.left) / r.width; if (u > 0.72) this.turn(1); else if (u < 0.28) this.turn(-1); } });
    addEventListener('resize', () => { if (this.shown && this.parts) this.show(this.part, this.frac()); });
  }
  label() { const b = $('#r-mode'); b.textContent = this.long ? 'Pages' : 'Scroll'; b.title = this.long ? 'Turn pages instead' : 'Scroll down one long page instead'; }
  begin(title, author) { this.shown = true; this.parts = null; this.rolling = false; $('#book').classList.remove('long'); this.el.className = 'on'; $('#r-title').textContent = title; $('#r-author').textContent = author || ''; this.leaf.replaceChildren(); $('#r-note').textContent = 'Opening…'; $('#r-note').hidden = false; $('#scan').replaceChildren(); $('#r-src').hidden = true; $('#r-parts').replaceChildren(); $('#r-place').textContent = ''; this.on.open(title); }
  fail(m) { $('#r-note').textContent = m; $('#r-note').hidden = false; }
  async gutenberg(id, title, author) {
    this.begin(title, author); const mine = (this.job = {});
    try {
      const r = await fetch('/api/book/' + id), b = await r.json(); if (this.job !== mine || !this.shown) return; if (!r.ok) return this.fail(b.error);
      this.id = id; const s = $('#r-src'); s.hidden = false; if (b.by) { s.removeAttribute('href'); s.textContent = 'Given by ' + b.by; } else { s.href = 'https://www.gutenberg.org/ebooks/' + id; s.textContent = 'Project Gutenberg, book ' + id; }
      const blocks = b.text.split(/\n\s*\n+/).map((t) => t.replace(/^\n+|\s+$/g, '')).filter((t) => t.trim());
      this.parts = []; this.heads = []; let cur = [], n = 0;
      for (const t of blocks) { const h = heading(t.trim()); if (n > 14000 || (h && n > 5000)) { this.parts.push(cur); cur = []; n = 0; } if (h) this.heads.push([this.parts.length, t.trim().replace(/\s+/g, ' ')]); cur.push([h, t]); n += t.length; }
      if (cur.length) this.parts.push(cur);
      const sel = $('#r-parts'); const seen = this.heads.length > 1 ? this.heads.slice(0, 400) : this.parts.map((_, i) => [i, 'Part ' + (i + 1)]); seen.forEach(([p, t], i) => { const o = document.createElement('option'); o.value = p; o.textContent = t.slice(0, 60); o.dataset.h = this.heads.length > 1 ? i : ''; sel.append(o); });
      const at = keep.get('at.' + id) || [0, 0]; $('#r-note').hidden = true; this.show(Math.min(at[0], this.parts.length - 1), at[1]);
    } catch { if (this.job === mine) this.fail("The pages wouldn't open. Check your connection and try again."); }
  }
  // a page we already have to hand
  page1(title, author, head, lines) { this.begin(title, author); this.job = null; this.id = 'film'; this.heads = [[0, head]]; this.parts = [[[true, head], ...lines.map((l) => [false, l])]]; $('#r-note').hidden = true; const s = this.size; this.size = Math.max(17, innerHeight * 0.0285); this.show(0, 0); this.size = s; $('#r-place').textContent = ''; }
  scan(id, title, author) { this.begin(title, author); this.el.classList.add('scan'); $('#r-note').hidden = true; const f = document.createElement('iframe'); f.src = 'https://archive.org/embed/' + encodeURIComponent(id); f.allowFullscreen = true; f.referrerPolicy = 'no-referrer'; f.title = title; $('#scan').append(f); const s = $('#r-src'); s.hidden = false; s.href = 'https://archive.org/details/' + encodeURIComponent(id); s.textContent = 'Internet Archive'; }
  go(p, f, h) { this.show(p, f); if (h) { const e = this.leaf.querySelector(`[data-h="${h}"]`); if (e && this.rolling) { this.pages.scrollTop += e.getBoundingClientRect().top - this.pages.getBoundingClientRect().top; this.roll(); } else if (e) { this.page = Math.floor((e.getBoundingClientRect().left - this.leaf.getBoundingClientRect().left + 4) / this.step); this.place(); } } }
  words(p) {
    let hn = this.heads.findIndex((h) => h[0] === p); const f = document.createDocumentFragment();
    for (const [h, t] of this.parts[p]) {
      const lines = t.split('\n'), verse = !h && lines.length > 1 && lines.slice(0, -1).every((l) => l.length < 58), ends = /^(.*?\S)[ .]{2,}(\d{1,4}|[ivxlc]{1,7})\s*$/i, listed = !h && lines.filter((l) => ends.test(l)).length >= Math.max(1, lines.length * 0.35) || (!h && lines.length > 2 && lines.filter((l) => /^\s*(chapter|book|part|letter|act|scene|[ivxlc]+[.\s]|\d+[.\s])/i.test(l)).length > lines.length * 0.6), table = !h && !listed && lines.length > 2 && lines.filter((l) => /\S {3,}\S/.test(l)).length > lines.length / 2;
      const e = document.createElement(h ? 'h3' : 'p'); if (h) { e.dataset.h = hn++; } if (listed) { e.className = 'index'; for (const l of lines) { const m = l.match(ends), r = document.createElement('span'); inline(r, m ? m[1].trim() : l.trim()); if (m) { const n = document.createElement('b'); n.textContent = m[2]; r.append(n); r.className = 'to'; } e.append(r); } f.append(e); continue; } if (verse || table) e.className = 'verse'; if (/^\s*(\*\s*){3,}$/.test(t)) { e.className = 'stars'; e.textContent = '✦'; } else if (/^\[Illustration/i.test(t)) { e.className = 'pic'; inline(e, t.replace(/^\[Illustration:?\s*|\]$/gi, '') || '❦'); } else inline(e, verse || table ? t : t.replace(/\s*\n\s*/g, ' ')); f.append(e);
    }
    return f;
  }
  // one long page: the parts before and after are joined on as you get near them
  strip(p) { const s = document.createElement('section'); s.dataset.p = p; s.append(this.words(p)); return s; }
  roll() {
    const b = this.pages, l = this.leaf; for (let n = 0; n < 4; n++) { const p = +l.lastChild.dataset.p + 1; if (p >= this.parts.length || b.scrollHeight - b.scrollTop - b.clientHeight > b.clientHeight * 2) break; l.append(this.strip(p)); }
    const first = +l.firstChild.dataset.p; if (first && b.scrollTop < b.clientHeight) { const h = b.scrollHeight, t = b.scrollTop; l.prepend(this.strip(first - 1)); b.scrollTop = t + b.scrollHeight - h; }
    let at = l.firstChild; for (const s of l.children) if (s.offsetTop <= b.scrollTop + 2) at = s; else break; this.part = +at.dataset.p; this.into = Math.min(0.9999, Math.max(0, (b.scrollTop - at.offsetTop) / at.offsetHeight));
    const end = this.part === this.parts.length - 1 || +l.lastChild.dataset.p === this.parts.length - 1 ? b.scrollTop + b.clientHeight >= b.scrollHeight - 3 : false; this.mark(end ? 1 : (this.part + this.into) / this.parts.length);
  }
  mark(all) { $('#r-place').textContent = Math.max(1, Math.round(all * 100)) + '% read'; $('#r-bar').style.width = all * 100 + '%'; keep.set('at.' + this.id, [this.part, this.frac()]); }
  show(p, frac = 0) {
    this.part = p; const l = this.leaf; l.style.fontSize = this.size + 'px'; this.rolling = this.long && this.id !== 'film'; $('#book').classList.toggle('long', this.rolling);
    if (this.rolling) { $('#book').classList.remove('two'); l.style.transform = l.style.columnCount = l.style.columnGap = ''; const s = this.strip(p); l.replaceChildren(s); if (p + 1 < this.parts.length) l.append(this.strip(p + 1)); this.pages.scrollTop = s.offsetTop + Math.min(1, frac) * s.offsetHeight; this.roll(); return; }
    this.pages.scrollTop = 0; l.replaceChildren(this.words(p)); const box = $('#pages'), two = box.clientWidth > 760, gap = two ? 132 : 40, w = parseFloat(getComputedStyle(this.leaf).width); this.leaf.style.columnGap = gap + 'px'; this.leaf.style.columnCount = two ? 2 : 1; this.step = w + gap; $('#book').classList.toggle('two', two);
    this.count = Math.max(1, Math.round((this.leaf.scrollWidth + gap) / this.step + 0.3)); this.page = Math.min(this.count - 1, frac >= 1 ? this.count - 1 : Math.round(frac * this.count)); this.place();
  }
  frac() { return this.rolling ? this.into : this.page / this.count; }
  place() { this.leaf.style.transform = `translateX(${-this.page * this.step}px)`; const all = (this.part + (this.page + 1) / this.count) / this.parts.length; this.mark(all); }
  turn(d) { if (!this.parts) return; if (this.rolling) { this.pages.scrollBy({ top: d * this.pages.clientHeight * 0.88, behavior: 'smooth' }); return; } const p = this.page + d; if (p >= this.count) { if (this.part + 1 < this.parts.length) this.show(this.part + 1, 0); else return; } else if (p < 0) { if (this.part) this.show(this.part - 1, 1); else return; } else { this.page = p; this.place(); } this.on.turn(); const l = $('#turn'); l.className = ''; void l.offsetWidth; l.className = d > 0 ? 'fwd' : 'back'; }
  scale(d) { this.size = Math.min(30, Math.max(14, this.size + d)); keep.set('size', this.size); if (this.parts) this.show(this.part, this.frac()); }
  close() { if (!this.shown) return; this.shown = false; this.job = null; this.el.className = ''; $('#scan').replaceChildren(); this.on.close(); }
}
