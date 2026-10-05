import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('public');
const data = JSON.parse(fs.readFileSync('data/sbm-2026.json', 'utf8'));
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
    response.end(JSON.stringify({ years: [{ year: 2026 }], activeYear: 2026 }));
    return;
  }
  if (url.pathname === '/api/sbm/2026') {
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ year: data.year, regulationNumber: data.regulationNumber, sbm: data.sbm, routes: data.routes }));
    return;
  }
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = path.resolve(root, `.${pathname}`);
  if (!file.startsWith(`${root}${path.sep}`) || !fs.existsSync(file)) {
    response.statusCode = 404;
    response.end(fs.readFileSync(path.join(root, '404.html')));
    return;
  }
  response.setHeader('Content-Type', types.get(path.extname(file)) || 'application/octet-stream');
  fs.createReadStream(file).pipe(response);
});

server.listen(4173, '0.0.0.0', () => console.log('QA server: http://127.0.0.1:4173'));
