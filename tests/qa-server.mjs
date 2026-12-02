import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('public');
const editions = Object.fromEntries([2026,2027].map(year => [year,JSON.parse(fs.readFileSync(`data/sbm-${year}.json`,'utf8'))]));
const types = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.xml', 'application/xml; charset=utf-8']
]);

const server = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1:4173');
  if (url.pathname === '/api/years') {
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ years: [{ year: 2027 },{ year: 2026 }], activeYear: 2027 }));
    return;
  }
  if (/^\/api\/sbm\/(2026|2027)$/.test(url.pathname)) {
    const data = editions[url.pathname.split('/').at(-1)];
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ year: data.year, regulationNumber: data.regulationNumber, sbm: data.sbm, routes: data.routes }));
    return;
  }
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { response.writeHead(400);response.end();return; }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = path.resolve(root, `.${pathname}`);
  if (!file.startsWith(`${root}${path.sep}`) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    response.statusCode = 404;
    response.end(fs.readFileSync(path.join(root, '404.html')));
    return;
  }
  response.setHeader('Content-Type', types.get(path.extname(file)) || 'application/octet-stream');
  fs.createReadStream(file).pipe(response);
});

server.listen(4173, '127.0.0.1', () => console.log('QA server: http://127.0.0.1:4173'));
