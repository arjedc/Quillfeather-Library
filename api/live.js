import http from 'node:http';
import { live } from '../lib/live.js';

const server = http.createServer((req, res) => { res.writeHead(426); res.end('This door is for WebSockets'); });
live(server);
export default server;
