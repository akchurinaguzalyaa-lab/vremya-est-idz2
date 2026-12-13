import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};
const port = Number(process.env.PORT) || 5173;
createServer(async (req, res) => {
  try {
    const target = decodeURIComponent(new URL(req.url, `http://localhost:${port}`).pathname);
    const pathname = normalize(target).replace(/^([\\/]*\.\.[\\/])+/, '');
    const dest = join(root, target === '/' ? 'index.html' : pathname);
    if (!dest.startsWith(root)) { res.writeHead(403).end('Forbidden'); return; }
    const s = await stat(dest);
    if (!s.isFile()) throw Error('Not a file');
    const data = await readFile(dest);
    res.writeHead(200, { 'Content-Type': mime[extname(dest)] || 'application/octet-stream' });
    res.end(data);
  } catch (err) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Файл не найден');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Время есть → http://localhost:${port}`);
});
