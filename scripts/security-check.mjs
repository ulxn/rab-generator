import fs from 'node:fs';
import path from 'node:path';

const excluded = new Set(['.git','node_modules','.wrangler','.cache','.tmp','test-results','playwright-report']);
const textExtensions = new Set(['.js','.mjs','.html','.css','.json','.jsonc','.sql','.md','.txt','.yml','.yaml','.svg']);
const secretPatterns = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{50,}\b/,
  /\bAKIA[A-Z0-9]{16}\b/,
  /(?:CLOUDFLARE_API_TOKEN|CF_API_TOKEN)\s*[=:]\s*["']?[A-Za-z0-9_-]{20,}/,
  /(?:api[_-]?key|secret[_-]?key|password)\s*[=:]\s*["'][A-Za-z0-9_+/=-]{16,}["']/i
];
function files(directory) {
  return fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
    if (excluded.has(entry.name)) return [];
    const target=path.join(directory,entry.name);
    if(entry.isSymbolicLink()) throw Error(`Symlink tidak diizinkan dalam audit: ${target}`);
    return entry.isDirectory()?files(target):[target];
  });
}
const findings=[];
for(const file of files('.')) {
  const name=path.basename(file);
  if (/^(?:\.env|\.dev\.vars)(?:\.|$)/.test(name) && !name.endsWith('.example')) findings.push(`${file}: file environment privat`);
  if (/\.(?:pem|key|p12|pfx|db|sqlite3?)$/i.test(name)) findings.push(`${file}: periksa file privat/database`);
  if (!textExtensions.has(path.extname(file)) && !name.startsWith('.')) continue;
  const contents=fs.readFileSync(file,'utf8');
  for(const pattern of secretPatterns) if(pattern.test(contents)) findings.push(`${file}: pola kredensial ditemukan (nilai tidak ditampilkan)`);
  if(file.startsWith('public/') && /\.html$/.test(file)) {
    if(/<script(?!\s+src=)/i.test(contents)||/<style[\s>]/i.test(contents)||/\son\w+=/i.test(contents)) findings.push(`${file}: inline executable content`);
  }
}
if(findings.length){console.error(findings.join('\n'));process.exitCode=1;}
else console.log('PASS: source snapshot scanned for common credentials, private files and inline executable HTML. Git history and service settings are outside this scan.');
