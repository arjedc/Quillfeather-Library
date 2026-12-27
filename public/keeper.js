const $ = (s) => document.querySelector(s), h = (t, o = {}, ...k) => { const e = Object.assign(document.createElement(t), o); e.append(...k); return e; };
let key = decodeURIComponent(location.hash.slice(1)) || sessionStorage.getItem('keeper') || ''; if (location.hash) history.replaceState(null, '', location.pathname);
const ask = async (what, id) => { const r = await fetch('/api/keeper', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, what, id }) }), d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || 'No answer. Try again in a moment.'), { code: r.status }); return d; };
const row = (g) => {
  const page = h('pre', { hidden: true }), say = h('span'), act = (text, what, cls, sure) => h('button', { textContent: text, className: cls || '', onclick: async (e) => { if (sure && !confirm(sure)) return; e.target.disabled = true; try { await ask(what, g.id); await list(); } catch (x) { say.textContent = x.message; e.target.disabled = false; } } });
  const read = h('button', { textContent: 'Read it', onclick: async () => { if (!page.hidden) { page.hidden = true; read.textContent = 'Read it'; return; } try { page.textContent ||= (await ask('read', g.id)).text; page.hidden = false; read.textContent = 'Close it'; } catch (x) { say.textContent = x.message; } } }), gone = `Delete “${g.title}” for good? This can’t be undone.`;
  return h('div', { className: 'hit' }, h('b', { textContent: g.title }), h('span', { textContent: `${g.author} · ${g.section} · about ${Math.max(1, Math.round(g.size / 1800)).toLocaleString()} pages` }), h('i', { textContent: `Given by ${g.by} on ${new Date(g.at).toLocaleDateString()}. “${g.rights}”` }), h('div', {}, ...(g.state === 'in' ? [read, act('Take it off the shelf', 'wait'), act('Delete', 'no', '', gone)] : [act('Add to the library', 'yes', 'go'), read, act('Turn it down', 'no', '', gone)])), say, page);
};
async function list() {
  const { books } = await ask('list'), wait = books.filter((g) => g.state !== 'in'), inn = books.filter((g) => g.state === 'in'); sessionStorage.setItem('keeper', key); $('#door').hidden = true;
  $('#pile').replaceChildren(h('h2', { textContent: wait.length ? `Waiting for you: ${wait.length}` : 'Nothing is waiting' }), ...wait.map(row), ...(inn.length ? [h('h2', { textContent: `In the library: ${inn.length}` }), ...inn.map(row)] : []));
}
const enter = () => list().catch((e) => { $('#door').hidden = false; $('#line').textContent = e.message; if (e.code === 403) sessionStorage.removeItem('keeper'); });
$('#door').onsubmit = (e) => { e.preventDefault(); key = $('#key').value.trim(); $('#key').value = ''; enter(); }; if (key) enter();
