// where to look over the books people have given: npm run review
import { key } from '../lib/gifts.js';
console.log(`With the library running, open\n\n  http://localhost:${process.env.PORT || 5173}/keeper.html#${key()}\n\nOn the live site it's /keeper.html, and the key is the OWNER_KEY you set there.`);
