import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const publicRoot = path.resolve('public');
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const htmlFiles = [];
function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(target);
    else if (target.endsWith('.html')) htmlFiles.push(target);
  }
}
walk(publicRoot);

function resolveLocal(url) {
  const clean = url.split('#')[0].split('?')[0];
  if (!clean || /^(?:https?:|data:|mailto:|tel:)/.test(clean)) return null;
  const absolute = clean.startsWith('/') ? clean : `/${clean}`;
  if (absolute === '/') return path.join(publicRoot, 'index.html');
  const target = path.join(publicRoot, absolute);
  return absolute.endsWith('/') ? path.join(target, 'index.html') : target;
}

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  assert.match(html, /<title>[^<]+<\/title>/, `${file}: title`);
  assert.match(html, /<meta name="description" content="[^"]+">/, `${file}: description`);
  assert.match(html, /<meta name="viewport"/, `${file}: viewport`);
  for (const match of html.matchAll(/<(?:a|link|script)[^>]+(?:href|src)="([^"]+)"/g)) {
    const target = resolveLocal(match[1]);
    if (target) assert(fs.existsSync(target), `${file}: broken local link ${match[1]}`);
  }
  for (const match of html.matchAll(/<img\b[^>]*>/g)) assert.match(match[0], /\balt="[^"]*"/, `${file}: image without alt`);
}

const home = fs.readFileSync('public/index.html', 'utf8');
const css = fs.readFileSync('public/assets/app.css', 'utf8');
assert(home.includes('property="og:image"'));
assert(home.includes('property="og:image:alt"'));
assert(home.includes('name="twitter:card"'));
assert(home.includes('Rencana Anggaran Biaya Perjalanan Dinas'));
assert(!home.includes('id="budget-year"'));
assert(!home.includes('class="edition-picker"'));
assert(home.includes('id="destination-search"') && home.includes('aria-required="true"'));
assert(home.includes('id="export-excel" disabled'));
assert(home.includes('<noscript>'));
assert(!htmlFiles.some(file => /🦖|raww?r/i.test(fs.readFileSync(file,'utf8'))));
assert(htmlFiles.every(file => fs.readFileSync(file,'utf8').includes('/favicon.svg?v=' + version)));
assert(home.includes(`RABTOR v${version}`));
assert(css.includes('@media (prefers-reduced-motion: no-preference)'));
assert(css.includes('@media (prefers-reduced-motion: reduce)'));
assert(css.includes('min-height: 44px'));
assert.deepEqual(JSON.parse(fs.readFileSync('public/_routes.json','utf8')).include,['/api/*']);
assert(fs.statSync('public/assets/app.css').size < 23000);
assert(fs.statSync('public/assets/app.js').size < 39000);
assert(fs.statSync('public/assets/validate-data.js').size < 4000);
for(const file of htmlFiles) {
  const html=fs.readFileSync(file,'utf8');
  for(const match of html.matchAll(/(?:href|src)="(\/assets\/[^"?]+)(?:\?([^" ]*))?"/g)) {
    assert.equal(new URLSearchParams(match[2]).get('v'), `${version}-sbm2027`, `${file}: stale asset version`);
  }
}
const png = fs.readFileSync('public/assets/social-preview.png');
assert.equal(png.readUInt32BE(16), 1200);
assert.equal(png.readUInt32BE(20), 630);

const hex = css.match(/--muted:\s*(#[0-9a-f]{6})/i)?.[1];
assert(hex);
const luminance = (color) => {
  const values = color.slice(1).match(/../g).map((part) => parseInt(part, 16) / 255).map((v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126 * values[0] + .7152 * values[1] + .0722 * values[2];
};
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);
assert(contrast(hex, '#f4f6f6') >= 4.5, `Muted contrast too low: ${contrast(hex, '#f4f6f6')}`);

const staticBytes = ['public/index.html','public/assets/app.css','public/assets/app.js','public/assets/component-info.js','public/assets/site.js','public/assets/excel.js','public/assets/validate-data.js'].reduce((sum, file) => sum + fs.statSync(file).size, 0);
assert(staticBytes < 110000, `Initial static asset budget exceeded: ${staticBytes}`);
console.log(`PASS: metadata, local links, image alt policy, 404, SEO files, contrast, mobile CSS, and ${Math.round(staticBytes/1024)} KB static budget`);
