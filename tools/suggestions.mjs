// what people have asked for: npm run suggestions (with REDIS_URL set, the ones from the live site)
import { open } from '../lib/box.js';
const l = await open(); for (const { at, text } of l) console.log(at.slice(0, 16).replace('T', ' ') + '  ' + text.replace(/\n/g, '\n                  ')); console.log(l.length ? `\n${l.length} in the box` : 'The box is empty'); process.exit();
