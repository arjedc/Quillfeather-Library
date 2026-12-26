import { paint } from './paints.js';
onmessage = ({ data: [name, S] }) => { const p = paint(name, S); postMessage({ name, ...p }, [p.c.buffer, p.n.buffer, p.o.buffer]); };
