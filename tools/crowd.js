// a few pretend readers, for looking at: node tools/crowd.js x y z [seconds] [room]
import WebSocket from 'ws';
const [x, y, z, s = 60, room = ''] = process.argv.slice(2), N = ['Wren', 'Ivo', 'Marguerite', 'Old Tam', 'Sable', 'Pip'], SAY = ['Has anyone found the second volume?', '', 'Shh. This bit is good.', '', 'The stairs are at the far end', ''];
N.forEach((name, i) => {
  const w = new WebSocket(`ws://localhost:${process.env.PORT || 5173}/api/live?room=${room}`), a = i * 1.05, r = 1.2 + (i % 3) * 0.5, X = +x + Math.cos(a) * r * 1.5, Z = +z + Math.sin(a) * r; let t = 0;
  w.on('error', () => {}); w.on('open', () => { w.send(JSON.stringify({ t: 'join', name, robe: i + 1 })); if (i % 2) w.send(JSON.stringify({ t: 'me', mic: i === 1, book: i === 1 ? '' : ['Dracula', 'The Time Machine', 'Middlemarch'][i >> 1] }));
    if (process.env.SIT) w.send(JSON.stringify({ t: 'sit', n: +process.env.SIT + i }));
    setInterval(() => { t += 0.1; const m = i === 4 ? Math.sin(t * 0.8) * 2 : 0; w.send(JSON.stringify({ t: 'p', p: [X + m, +y, Z, i === 4 ? (Math.cos(t * 0.8) > 0 ? -1.57 : 1.57) : Math.PI + (i - 2.5) * 0.35, 0] })); }, 100);
    setInterval(() => SAY[i] && w.send(JSON.stringify({ t: 'say', text: SAY[i] })), 5000); });
});
setTimeout(() => process.exit(), s * 1000);
