// finding things: by title, by author, or by describing what you're after
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { FACES, split } from '../src/layout.js';

const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

let lib;
export function shelves() {
  if (lib) return lib;
  const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(import.meta.dirname, '..', 'stock', 'books.json.gz'))));
  const group = []; d.sections.forEach((s) => s.faces.forEach((f) => (group[f] = s.name)));
  const books = [], byId = new Map(), writers = new Map(); let i = 0;
  for (const f of FACES) split(f, d.counts[f.id]).forEach((n, row) => {
    for (let col = 0; col < n; col++) {
      const [id, title, author, lang, tags] = d.rows[i++], who = ' ' + norm(author) + ' ', b = { id, title, author, lang, tags, at: [f.id, row, col], group: group[f.id], key: ' ' + norm(title) + ' ', who };
      books.push(b); byId.set(id, b); if (!writers.has(who)) writers.set(who, { name: author, count: 0, first: 1e9 }); const w = writers.get(who); w.count++; w.first = Math.min(w.first, id);
    }
  });
  return (lib = { books, byId, writers, subjects: d.subjects.map((s) => ' ' + norm(s) + ' '), dirty: new Set(d.subjects.flatMap((s, k) => (/erotic|pornogra/i.test(s) ? [k] : []))) });
}
export const sections = () => [...new Set(shelves().books.map((b) => b.group))];
// particular books, by number, in the order asked
export const pick = (ids) => { const w = new Map(ids.map((id) => [id, null])); for (const b of shelves().books) if (w.has(b.id)) w.set(b.id, brief(b)); return [...w.values()].filter(Boolean); };
export const brief = (b) => ({ id: b.id, title: b.title, author: b.author, lang: b.lang, at: b.at, group: b.group });

function look(words) {
  const whole = words.join(' '), hits = [], { books, writers } = shelves();
  for (const b of books) {
    let ok = true, s = 0;
    for (const w of words) { const t = b.key.includes(' ' + w), a = b.who.includes(' ' + w); if (!t && !a) { ok = false; break; } s += (t ? 3 : 0) + (a ? 2 : 0); }
    if (!ok) continue;
    if (b.key === ` ${whole} `) s += 40; else if (b.key.startsWith(` ${whole} `)) s += 22; else if (b.who.includes(` ${whole} `)) s += 14;
    s -= Math.min(10, b.key.length / 14) + b.id / 40000; if (KNOWN.has(b.id)) s += 6; // the early ones are mostly the famous ones
    if (b.lang === 'en') s += 1;
    hits.push([s, b]);
  }
  hits.sort((x, y) => y[0] - x[0]);
  const authors = []; for (const [k, w] of writers) if (!/^ (various|anonymous|unknown) $/.test(k) && words.every((x) => k.includes(' ' + x))) authors.push([(k.endsWith(` ${whole} `) || k === ` ${whole} ` ? 1000 : 0) + w.count * 3 - w.first / 500, w]);
  authors.sort((a, b) => b[0] - a[0]);
  // near misses on a name: jane austin, charels dickens
  if (words.length > 1 && !(authors[0]?.[1].count > 4)) for (const [k, w] of writers) { if (w.count < 5) continue; const n = k.trim().split(' '); if (n.length >= words.length && words.every((x) => n.some((y) => slips(x, y, x.length > 6 ? 2 : 1) < 3)) && !authors.some((a) => a[1] === w)) authors.push([w.count * 3, w]); }
  authors.sort((a, b) => b[0] - a[0]);
  return { hits, authors };
}
// how many slips of the finger between two words, giving up after `most`
function slips(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return 9; let p = Array.from({ length: b.length + 1 }, (_, i) => i), pp;
  for (let i = 1; i <= a.length; i++) { const r = [i]; let low = i; for (let j = 1; j <= b.length; j++) { let v = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + 1); r.push(v); if (v < low) low = v; } if (low > most) return 9; pp = p; p = r; }
  return p[b.length];
}
let vocab;
function mend(words) {
  if (!vocab) { vocab = new Map(); for (const b of shelves().books) if (b.lang === 'en') for (const w of new Set((b.key + b.who).split(' '))) if (w.length > 2) vocab.set(w, (vocab.get(w) || 0) + 1); }
  return words.map((w) => { if (vocab.has(w) || w.length < 4) return w; const most = w.length > 6 ? 2 : 1; let best = w, cost = 9; for (const [v, n] of vocab) { const c = slips(w, v, most); if (c > most) continue; const k = c + (v[0] === w[0] ? 0 : 0.6) - Math.min(0.5, Math.log10(n) / 6); if (k < cost) { cost = k; best = v; } } return best; });
}
export function search(q, limit = 40) {
  let words = norm(q).split(' ').filter(Boolean).slice(0, 8); if (!words.length) return { books: [], authors: [] };
  let r = look(words), meant; if (!r.hits.length && !r.authors.length) { const m = mend(words); if (m.join() !== words.join()) { r = look(m); if (r.hits.length) meant = m.join(' '); } }
  return { meant, authors: r.authors.slice(0, 5).map(([, w]) => ({ name: w.name, count: w.count })), books: r.hits.slice(0, limit).map((h) => brief(h[1])) };
}
export function by(name) { const who = ` ${norm(name)} `; return shelves().books.filter((b) => b.who === who).sort((a, b) => (a.lang !== 'en') - (b.lang !== 'en') || a.id - b.id).slice(0, 200).map(brief); }

// ---------------------------------------------------------------- "something frightening, set at sea"
// what well-known books are about, in the words people use for them
const KNOWN = new Map(Object.entries({
  345: 'vampire count castle transylvania blood horror scary gothic garlic stake', 84: 'monster scientist creates creature lightning alive horror gothic science experiment', 11: 'girl falls rabbit hole tea party queen cards cheshire cat nonsense dream mad hatter', 1661: 'detective london clues watson baker street mystery', 2701: 'whale captain ship obsession revenge sea hunt ahab', 1342: 'love proud rich man sisters marriage darcy bennet romance england', 2591: 'fairy tales cinderella rapunzel witch wolf forest princess snow white', 164: 'submarine captain nemo sea ocean underwater squid adventure', 98: 'french revolution paris london guillotine sacrifice', 1400: 'orphan boy convict rich benefactor old bride pip', 46: 'christmas ghost miser scrooge kindness', 174: 'portrait painting never ages young beautiful vain man soul', 1260: 'governess orphan love secret attic wife mansion romance', 768: 'moors tragic love revenge ghost heathcliff', 158: 'matchmaker young woman village love comedy', 161: 'two sisters love heartbreak marriage', 1232: 'power politics ruler ruthless how to rule', 2542: 'wife leaves husband marriage forged loan', 844: 'funny comedy false name handbag love', 74: 'boy mischief river cave treasure fence friends', 76: 'boy runaway slave raft river mississippi friendship', 120: 'pirates treasure map island boy ship parrot adventure', 103: 'race around the world balloon train bet travel', 35: 'time travel future machine', 36: 'aliens martians invasion earth war space', 5230: 'invisible scientist mad', 159: 'island animals turned into humans mad scientist experiment', 43: 'two sides good evil potion split personality doctor', 5200: 'man wakes up insect bug giant beetle family alienation strange', 16: 'boy forever young flying fairy pirates neverland', 55: 'girl dog tornado witch yellow road scarecrow tin man lion wizard', 236: 'boy raised by wolves jungle tiger bear animals', 113: 'orphan girl hidden garden healing nature', 514: 'four sisters family war', 41: 'headless horseman ghost village teacher halloween', 209: 'ghosts governess children haunted house scary', 219: 'africa river colonial madness ivory', 829: 'tiny people giants islands voyage satire', 996: 'knight windmills mad old man horse funny', 1184: 'revenge prison escape treasure betrayal', 1257: 'swords friends king france musketeers', 135: 'convict bread police france revolution poor redemption', 2600: 'napoleon russia war families', 1399: 'affair married woman train russia tragic love', 2554: 'murder guilt student russia pawnbroker', 28054: 'brothers father murder faith russia', 4300: 'dublin one day stream of consciousness', 64317: 'rich parties jazz love green light american dream 1920s', 1952: 'woman locked room madness wallpaper husband', 205: 'living alone woods simple life nature', 1497: 'justice ideal city cave philosophy', 2680: 'stoic calm emperor how to live philosophy', 132: 'strategy war tactics general', 1727: 'journey home sea monsters cyclops sirens greek hero gods', 6130: 'trojan war achilles greek heroes gods', 8800: 'hell heaven purgatory journey afterlife', 1322: 'poems america nature self', 215: 'dog sled wolf wild gold rush alaska', 910: 'wolf dog wild tamed', 521: 'shipwreck alone island survival', 421: 'boy kidnapped ship scotland highlands', 583: 'mystery woman asylum identity theft sisters', 155: 'stolen diamond detective mystery', 2852: 'giant hound moor curse detective scary', 558: 'spy chase innocent man on the run', 863: 'poison murder country house poirot detective', 61262: 'detective murder short cases poirot', 1155: 'spies young couple tommy tuppence secret papers', 1695: 'spies anarchists nightmare police', 73: 'soldier fear courage civil war battle', 45: 'orphan red hair girl farm imagination canada', 1514: 'fairies forest lovers comedy magic donkey', 1513: 'young lovers families feud tragic love poison', 1524: 'prince ghost father revenge skull madness', 1533: 'witches king murder ambition scotland guilt', 160: 'woman freedom marriage sea independence', 541: 'new york high society forbidden love', 2641: 'italy love travel young woman florence', 394: 'village ladies gentle funny small town', 145: 'small town marriage ambition ideals', 1023: 'court case fog lawsuit secrets london', 580: 'funny travels club gentlemen', 766: 'orphan boy becomes writer', 271: 'horse animal kindness cruelty', 289: 'mole rat toad badger river animals friends motorcar', 500: 'puppet wooden boy nose lies whale', 902: 'statue swallow sad kind fairy tales', 1597: 'mermaid ugly duckling snow queen match girl fairy tales', 21: 'animals moral fables fox tortoise hare', 8492: 'play drives readers mad cursed book horror strange', 14833: 'vampire horror blood', 10007: 'vampire girl woman gothic horror', 696: 'haunted castle gothic ghost prophecy', 86: 'time travel knights camelot modern man funny', 3300: 'economics money trade markets', 4363: 'morality good evil philosophy', 7849: 'arrested for no reason court nightmare', 20203: 'self made life inventor founding father', 2148: 'horror murder heartbeat premature burial scary short stories', 2147: 'horror mystery scary plague short stories detective',
}).map(([k, v]) => [+k, ` ${v} `]));
// words that mean much the same on a catalogue card
const LIKE = [
  'scary spooky frightening creepy terrifying horror ghost ghosts haunted supernatural', 'vampire vampires', 'witch witches witchcraft magic', 'magic magical wizard wizards magicians fantasy enchanted', 'monster monsters creature dragons', 'funny hilarious comic comedy laugh humor humorous humour satire comedies', 'sad tragic tragedy heartbreaking tragedies grief', 'love romance romantic lovers courtship', 'marriage wedding wife husband marry married', 'space planet planets aliens alien interplanetary martians mars astronauts outer', 'robot robots androids machines', 'future futuristic', 'sea ocean sailor sailors ship ships seafaring voyage voyages maritime nautical', 'pirate pirates buccaneers', 'whale whales whaling', 'island islands shipwreck castaways', 'detective detectives crime murder mystery sleuth', 'murder murderer killer killing', 'spy spies espionage secret service', 'thief thieves robbery heist burglars stolen', 'war battle battles soldiers army military', 'knight knights chivalry medieval arthurian', 'cowboy cowboys western west ranch frontier', 'kid kids child children childrens juvenile', 'girl girls daughter', 'boy boys', 'dog dogs puppy puppies', 'cat cats kitten kittens', 'horse horses pony', 'animal animals', 'bird birds', 'school schools teacher students boarding', 'food cooking cookery recipes cook baking cookbook', 'garden gardening gardens plants flowers rose roses grow growing', 'music musician musicians songs opera', 'art painting painter painters artist artists', 'philosophy philosophical ethics wisdom', 'god religion religious christian faith', 'myth myths mythology gods legends', 'poem poems poetry verse', 'play plays drama theatre theater', 'king queen kings queens royalty princes princess', 'egypt egyptian pharaoh', 'rome roman romans', 'greece greek greeks', 'france french paris', 'england english london british', 'scotland scottish highlands', 'ireland irish', 'germany german', 'russia russian', 'japan japanese', 'china chinese', 'india indian', 'philippines philippine filipino filipinos manila tagalog', 'africa african', 'america american united states', 'christmas santa', 'winter snow arctic polar antarctic', 'jungle forest rainforest', 'mountain mountains climbing mountaineering', 'explorer explorers exploration discovery expedition', 'science scientist scientists scientific', 'maths math mathematics geometry algebra', 'medicine doctor doctors physicians medical', 'psychology mind dreams', 'slavery slave slaves enslaved', 'women woman feminist feminism', 'orphan orphans', 'family families siblings brothers sisters', 'treasure treasures gold', 'train trains railroad railroads railway', 'airplane airplanes aviation flying pilots', 'health diet exercise', 'money business economics finance rich', 'death dying dead', 'revenge vengeance', 'prison prisoners escape', 'history historical', 'fairy fairies tales folklore', 'insect insects bug bugs bees', 'fish fishing', 'sport sports games baseball', 'house home household housekeeping', 'travel travels traveling journey', 'short stories',
].map((l) => l.split(' '));
const SKIP = new Set('a an the and or but of in on at to for from by with without about into over under is are was were be been being am it its this that these those there where when which who whom whose what how why i im me my we us our you your he him his she her hers they them their do does did done can could would should will shall may might must have has had having not no some any all something someone anything thing things kind type sort like want wants wanted looking look find give show tell please book books story stories novel novels read reading set takes place where whos goes going gets get got one very really quite bit lot more most much good great best nice maybe explore recommend suggestion suggest feel feels feeling orlin main character old new certain called named people person man men through his after before while during as if so then than up down out off just also around set'.split(' '));
const TONGUES = { french: 'fr', german: 'de', spanish: 'es', italian: 'it', dutch: 'nl', finnish: 'fi', portuguese: 'pt', tagalog: 'tl', filipino: 'tl', latin: 'la', chinese: 'zh', greek: 'el', swedish: 'sv', hungarian: 'hu', esperanto: 'eo', japanese: 'ja' };
const forms = (w) => { const s = new Set([w]), root = w.length > 4 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 4 && /(sh|ch|x|ss)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && /[^su]s$/.test(w) ? w.slice(0, -1) : w; s.add(root); s.add(root + 's'); if (root.endsWith('y')) s.add(root.slice(0, -1) + 'ies'); for (const e of ['ing', 'ed']) if (w.length > e.length + 3 && w.endsWith(e)) { const b = w.slice(0, -e.length); s.add(b); s.add(b + 'e'); if (b.at(-1) === b.at(-2)) s.add(b.slice(0, -1)); } return [...s]; };
const any = (l) => new RegExp(` (?:${l.join('|')}) `);
export function ask(q, limit = 24) {
  let text = norm(q).slice(0, 200), lang = null; const { books, subjects, dirty } = shelves();
  const t = text.match(/\b(?:in|written in) (\w+)$/); if (t && TONGUES[t[1]] && !/set in \w+$/.test(text)) { lang = TONGUES[t[1]]; text = text.slice(0, t.index); }
  let words = [...new Set(text.split(' '))].filter((w) => w && !SKIP.has(w)).slice(0, 10); if (words.includes('short') && /short stor/.test(text)) words = [...words.filter((w) => w !== 'short'), 'tales'];
  const terms = words.map((w) => { const f = forms(w), like = LIKE.find((l) => l.slice(0, 3).some((x) => f.includes(x))) || LIKE.find((l) => l.some((x) => f.includes(x))); const own = any(f), near = like && any(like.filter((x) => !f.includes(x))); return { w, own, near, tag: subjects.map((s) => (own.test(s) ? 1 : near && near.test(s) ? 0.8 : 0)), n: 0 }; });
  if (!terms.length) return { words: [], books: [] };
  const got = [];
  for (const b of books) {
    if (lang ? !b.lang.split('; ').includes(lang) : b.lang !== 'en') continue; if (b.tags.some((k) => dirty.has(k))) continue;
    const known = KNOWN.get(b.id); let v = null;
    for (let i = 0; i < terms.length; i++) { const m = terms[i]; let s = 0; for (const k of b.tags) if (m.tag[k] > s) s = m.tag[k]; if (known && m.own.test(known)) s = 1.5; else if (known && s < 1 && m.near?.test(known)) s = 1; if (m.own.test(b.key)) s = Math.max(s, 1) + 0.25; else if (!s && m.own.test(b.who)) s = 0.8; if (s) { m.n++; (v ??= new Float32Array(terms.length))[i] = s; } }
    if (v) got.push([0, b, v]);
  }
  // a rare word says more than a common one, and a book that fits all of it beats one that only fits half
  const say = terms.map((m) => Math.log(1 + books.length / (m.n + 40))), whole = say.reduce((a, b) => a + b, 0) || 1;
  for (const g of got) { let s = 0, hit = 0; g[2].forEach((x, i) => { s += x * say[i]; if (x) hit += say[i]; }); g[0] = (s / whole) * (0.35 + 0.65 * (hit / whole) ** 1.5) + (KNOWN.has(g[1].id) ? 0.12 : 0) + 0.1 * Math.max(0, 1 - g[1].id / 40000); }
  got.sort((a, b) => b[0] - a[0]); const seen = new Set(), out = [];
  for (const [, b, v] of got) { const k = b.key.split(' ').slice(1, 5).join(' ') + b.who; if (seen.has(k)) continue; seen.add(k); out.push({ ...brief(b), why: terms.filter((_, i) => v[i]).map((m) => m.w) }); if (out.length >= limit) break; }
  return { words: terms.map((m) => m.w), books: out };
}
// for when you don't know: something well known, or anything at all
export function surprise() { const { books, byId, dirty } = shelves(), k = [...KNOWN.keys()]; const pick = Math.random() < 0.5 ? byId.get(k[Math.floor(Math.random() * k.length)]) : null; if (pick) return brief(pick); for (;;) { const b = books[Math.floor(Math.random() * books.length)]; if (b.lang === 'en' && !b.tags.some((x) => dirty.has(x))) return brief(b); } }
