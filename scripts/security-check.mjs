import fs from 'node:fs';
import path from 'node:path';

const roots = ['functions', 'public', 'scripts', 'tests'];
const extensions = new Set(['.js', '.mjs', '.html', '.css', '.json', '.sql']);
const secretPatterns = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /(?:CLOUDFLARE_API_TOKEN|CF_API_TOKEN)\s*[=:]\s*[^\s"']+/i,
  /(?:api[_-]?key|secret[_-]?key)\s*[=:]\s*["'][^"']{16,}["']/i
];
function files(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? files(target) : [target];
  });
}
const findings = [];
for (const file of roots.flatMap(files).filter((file) => extensions.has(path.extname(file)))) {
  const contents = fs.readFileSync(file, 'utf8');
  for (const pattern of secretPatterns) if (pattern.test(contents)) findings.push(`${file}: pola secret ditemukan`);
}
const html = fs.readFileSync('public/index.html', 'utf8');
if (/<script(?!\s+src=)/i.test(html)) findings.push('public/index.html: inline script ditemukan');
if (/<style[\s>]/i.test(html)) findings.push('public/index.html: inline style ditemukan');
if (/REPLACE_AFTER_D1_CREATE/.test(fs.readFileSync('wrangler.jsonc', 'utf8'))) console.warn('INFO: pertahankan database_id production milikmu saat merge.');
if (findings.length) { console.error(findings.join('\n')); process.exit(1); }
console.log('PASS: tidak ada pola secret umum atau inline asset yang melemahkan CSP.');

