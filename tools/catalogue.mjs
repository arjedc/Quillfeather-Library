// Project Gutenberg's own catalogue, sorted onto the shelves
import fs from 'node:fs';
import path from 'node:path';
import { FACES, ALCOVES, RESTRICTED, split } from '../src/layout.js';

const DIR = path.join(import.meta.dirname, '..', 'data');
const CSV = path.join(DIR, 'pg_catalog.csv');
const SOURCE = 'https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv';

function parse(s) {
  const rows = [];
  let r = [], from = 0, f = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (q) {
      if (c !== 34) continue;
      f += s.slice(from, i);
      if (s.charCodeAt(i + 1) === 34) { f += '"'; i++; } else q = false;
      from = i + 1;
    } else if (c === 34) { f += s.slice(from, i); from = i + 1; q = true; }
    else if (c === 44) { r.push(f + s.slice(from, i)); f = ''; from = i + 1; }
    else if (c === 10) { r.push((f + s.slice(from, i)).replace(/\r$/, '')); rows.push(r); r = []; f = ''; from = i + 1; }
  }
  return rows;
}

// one book, one genre: the first line it fits, most particular first. c: Gutenberg's own categories and subjects,
// l: Library of Congress class, for the ones nobody has put in a category
const GENRES = [
  ['Ghosts & Horror', 'The Restricted Section', /ghost stor|horror|witchcraft|occult|vampire|\bmagic\b|alchem|demonolog|supernatural|gothic fiction|werewol|necromanc|\bdevil\b|spiritualism|haunted/i],
  ["Children's Books", 'Nursery tales and school stories', /Children & Young|Children's|juvenile fiction|juvenile lit/i, /^PZ/],
  ['Science Fiction & Fantasy', 'Other worlds, other times', /Science-?\s?Fiction|fantasy/i],
  ['Crime & Mystery', 'Detectives, thieves and thrillers', /Crime, Thrillers|detective and mystery|mystery fiction/i],
  ['Myths & Folk Tales', 'Legends, fairy tales and folklore', /Mythology, Legends|folklore|fairy tales/i, /^GR|^BL[78]/],
  ['Plays & Theatre', 'Comedies, tragedies and scripts', /Plays\/Films|\bdrama\b|tragedies|comedies/i],
  ['Poetry', 'Verse, ballads and songs', /Category: Poetry|\bpoetry\b|ballads/i],
  ['Humour', 'Jokes, satire and nonsense', /Category: Humour|humor|\bsatire\b/i],
  ['Romance', 'Love stories', /Category: Romance|love stories/i],
  ['Historical Novels', 'Stories set in the past', /Historical Novels|historical fiction/i],
  ['Adventure', 'Sea stories, westerns and quests', /Category: Adventure|adventure stories|western stories|sea stories/i],
  ['Short Stories', 'Tales to read in one sitting', /Short Stories/i],
  ['Novels', 'General fiction', /Category: Novels|-- Fiction|\bfiction\b/i],
  ['Cookery & Home', 'Recipes, housekeeping and health', /Cooking|cookbook|Nutrition|home economics|Health & Medicine|Drugs\/Alcohol|medicine/i, /^TX|^R/],
  ['Art, Music & Buildings', 'Painting, music and architecture', /Category: Art|Architecture|Category: Music|\bmusic\b/i, /^[MN]/],
  ['Nature & Animals', 'Gardens, birds, beasts and farms', /Nature\/Gardening|Agricultural|Environmental|\banimals\b|botany|birds|zoology/i, /^Q[KLH]|^S/],
  ['Science & Engineering', 'Physics, chemistry, maths and machines', /Science -|Engineering|mathematics|astronomy/i, /^[QT]/],
  ['War & Battles', 'Armies, navies and campaigns', /Warfare|World War|Civil War/i, /^[UV]/],
  ['Lives & Memoirs', 'Biographies, diaries and memoirs', /Biographies|biography|diaries/i, /^CT/],
  ['Travel & Exploration', 'Voyages, places and peoples', /Travel|voyages|Archaeology & Anth/i, /^G/],
  ['Religion', 'Faiths, sermons and scripture', /Religion\/|History - Religious|sermons|bible|church/i, /^B[LMPQRSTVX]/],
  ['Philosophy & Mind', 'Ethics, thought and psychology', /Philosophy|Psychology/i, /^B/],
  ['American History', 'From the first peoples onward', /History - American/i, /^[EF]/],
  ['World History', 'Britain, Europe and beyond', /Category: History/i, /^[CD]/],
  ['Law & Society', 'Politics, money, law and customs', /Politics|Law &|Sociology|Economics|Gender|Business|Parenthood|Social/i, /^[HJK]/],
  ['Language & Learning', 'Dictionaries, schools and speech', /Teaching|Encyclopedias|Language &|How To|Sports/i, /^L|^P[1-9A-EGJKLM]|^P$|^Z/],
  ['Magazines & Journals', 'Weeklies, monthlies and papers', /Journals|Journalism|periodicals|\bPunch\b/i, /^A/],
  ['Essays & Letters', 'Essays, speeches and criticism', /Essays|Literature|\bletters\b/i, /^P[NRSQTH]/],
];
const genre = (tags, code) => { let g = GENRES.findIndex((v) => v[2].test(tags)); if (g < 0) g = GENRES.findIndex((v) => v[3]?.test(code)); return g < 0 ? GENRES.findIndex((v) => v[0] === 'Essays & Letters') : g; };
// who stands where. A case only ever holds one genre. Downstairs an alcove has three cases: n (door side), b (back),
// f (far side); upstairs it's one long one
const PLAN = {
  'Ghosts & Horror': ['0b'], 'Crime & Mystery': ['0nf'], 'Science Fiction & Fantasy': ['1'], 'Adventure': ['2nb'], 'Essays & Letters': ['2f'], 'Historical Novels': ['3'], 'Novels': ['4', '5'],
  'Romance': ['6'], 'Short Stories': ['7nb'], 'Magazines & Journals': ['7f'], "Children's Books": ['8', '9', '10n'], 'Myths & Folk Tales': ['10bf'], 'Poetry': ['11'], 'Lives & Memoirs': ['12'],
  'Nature & Animals': ['13'], 'Science & Engineering': ['14nf'], 'Cookery & Home': ['14b'], 'Art, Music & Buildings': ['15nb'], 'Law & Society': ['15f'],
  'Plays & Theatre': ['16', '17'], 'Humour': ['18', '19'], 'Religion': ['20', '21'], 'Philosophy & Mind': ['22'], 'Language & Learning': ['23'], 'American History': ['24'], 'World History': ['25', '26'], 'War & Battles': ['27', '28'], 'Travel & Exploration': ['29', '30', '31'],
};
const casesOf = (list) => list.flatMap((x) => { const [, id, which] = /^(\d+)(\w*)$/.exec(x), f = ALCOVES[id].faces; return which ? [...which].map((c) => f['nbf'.indexOf(c)]) : f; });
export const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export async function open() {
  if (!fs.existsSync(CSV)) {
    fs.mkdirSync(DIR, { recursive: true });
    console.log('Fetching the Project Gutenberg catalogue (about 21 MB, once)...');
    const res = await fetch(SOURCE);
    if (!res.ok) throw new Error('catalogue: ' + res.status);
    fs.writeFileSync(CSV + '.part', Buffer.from(await res.arrayBuffer()));
    fs.renameSync(CSV + '.part', CSV);
  }
  const books = [];
  for (const x of parse(fs.readFileSync(CSV, 'utf8'))) {
    if (x[1] !== 'Text' || !/^\d+$/.test(x[0])) continue;
    const who = x[5].split('; ').filter((a) => !/\[(?!Editor)/.test(a))[0] || x[5].split('; ')[0] || '';
    const parts = who.replace(/\[.*?\]/g, '').split(', ').filter((p) => !/\d{3,4}|^\d|BCE?$/.test(p));
    const author = parts.length > 1 ? parts.slice(1).join(' ').replace(/ \(.*?\)/, '') + ' ' + parts[0] : parts[0] || 'Unknown';
    const code = x[7].split(';')[0].trim();
    const b = { id: +x[0], title: x[3].replace(/\s*\n\s*/g, ': ').trim(), author: author.trim(), sort: norm(who) || 'zz', lang: x[4], group: 0, about: x[6] + '; ' + x[8] };
    b.group = genre(x[8] + '; ' + x[6], code);
    books.push(b);
  }
  // each genre by author, spread evenly over its own cases
  const faces = FACES.map(() => []), genreOf = [], sections = [], byId = new Map(), shelved = [];
  GENRES.forEach(([name, about], g) => {
    const mine = casesOf(PLAN[name]).map((i) => FACES[i]), room = mine.reduce((n, f) => n + f.count, 0);
    let list = books.filter((b) => b.group === g);
    if (list.length > room) { console.log(`${name}: no room for the newest ${list.length - room}`); list = list.sort((a, b) => a.id - b.id).slice(0, room); }
    list.sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : a.id - b.id));
    let k = 0, seen = 0;
    for (const f of mine) { seen += f.count; const to = Math.round((list.length * seen) / room); faces[f.id] = list.slice(k, to); k = to; genreOf[f.id] = g; }
    for (const b of list) shelved.push(b);
    sections.push({ name, about, count: list.length, faces: mine.map((f) => f.id), alcoves: [...new Set(mine.map((f) => f.alcove))] });
  });
  for (const f of FACES) {
    let at = 0;
    split(f, faces[f.id].length).forEach((n, row) => {
      for (let col = 0; col < n; col++) { const b = faces[f.id][at++]; b.at = [f.id, row, col]; byId.set(b.id, b); }
    });
  }
  const name = (g) => GENRES[g][0];
  const signs = ALCOVES.map((a) => {
    const many = (g) => a.faces.filter((i) => genreOf[i] === g).length, kinds = [...new Set(a.faces.map((i) => genreOf[i]))].sort((x, y) => many(y) - many(x));
    if (a.id === RESTRICTED) return ['Restricted Section', kinds.map(name).reverse().join(', ')];
    if (kinds.length > 1) return [name(kinds[0]), 'and ' + kinds.slice(1).map(name).join(', ')];
    const all = a.faces.flatMap((i) => faces[i]), L = (b) => b.sort[0].toUpperCase(), latin = all.filter((b) => /^[a-z]/.test(b.sort));
    return [name(kinds[0]), sections[kinds[0]].alcoves.length > 1 ? `authors ${L(latin[0])} – ${L(latin.at(-1))}` : GENRES[kinds[0]][1]];
  });
  return { books: shelved, faces, byId, signs, sections, name };
}

