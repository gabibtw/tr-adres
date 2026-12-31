// Demo için küçük yerel sunucu: npm run demo
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOK = normalize(fileURLToPath(new URL('..', import.meta.url)));
const PORT = Number(process.env.PORT) || 4173;
const TUR = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };

createServer((istek, yanit) => {
  try {
    const { pathname } = new URL(istek.url, 'http://yerel');
    if (pathname === '/' || pathname === '/demo') return yanit.writeHead(302, { location: '/demo/' }).end();
    let yol = normalize(join(KOK, decodeURIComponent(pathname)));
    if (!['demo', 'dist'].some((k) => yol.startsWith(join(KOK, k) + sep))) throw new Error('izin yok');
    if (statSync(yol).isDirectory()) yol = join(yol, 'index.html');
    statSync(yol);
    yanit.writeHead(200, { 'content-type': `${TUR[extname(yol)] ?? 'application/octet-stream'}; charset=utf-8`, 'cache-control': 'no-store' });
    createReadStream(yol).pipe(yanit);
  } catch {
    yanit.writeHead(404).end('Bulunamadı');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Demo: http://localhost:${PORT}/demo/`));
