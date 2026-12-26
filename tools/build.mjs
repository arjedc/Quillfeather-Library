// one small file for the browser: our code plus only the parts of three.js it uses
import { build } from 'esbuild';
import path from 'node:path';
const ROOT = path.join(import.meta.dirname, '..');
const r = await build({ entryPoints: { app: path.join(ROOT, 'src', 'main.js'), painter: path.join(ROOT, 'src', 'painter.js') }, outdir: path.join(ROOT, 'public'), bundle: true, minify: true, format: 'esm', target: ['es2022', 'safari15'], legalComments: 'eof', metafile: true, logLevel: 'warning' });
for (const [f, o] of Object.entries(r.metafile.outputs)) console.log(path.basename(f), Math.round(o.bytes / 1024) + ' KB');
