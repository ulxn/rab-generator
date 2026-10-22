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
assert(home.includes('property="og:title" content="🦖 RABTOR | Dinas ke mana, RAB berapa?"'));
assert(home.includes('name="twitter:title" content="🦖 RABTOR | Dinas ke mana, RAB berapa?"'));
assert(home.includes('<a class="skip-link" href="#main-content">Skip to main content</a>'));
assert(home.includes('id="cookie-notice"'));
assert(home.includes('id="reset" hidden'));
assert(home.includes('Dinas ke mana, RAB berapa?'));
assert(home.includes('id="days" class="numeric-input" type="number"'));
assert(home.includes('id="day-warning"'));
assert(home.includes('id="add-II"') && home.includes('id="add-I"'));
assert(home.includes('id="add-room-IV"') && home.includes('id="room-group-IV" hidden'));
assert(home.includes('id="advanced-settings" hidden') && home.includes('id="room-settings" hidden'));
assert(home.includes('1x perjalanan') && home.includes('PP x jumlah peserta'));
assert(home.includes('id="component-dialog"') && home.includes('/assets/component-info.js?v=1.9.10'));
assert(home.includes('id="copy-rab" aria-label="Copy tabel RAB"') && home.includes('id="print-rab" aria-label="Print RAB"'));
assert(home.includes('id="component-dialog-definition"') && home.includes('id="component-dialog-source"'));
assert(htmlFiles.every(file => fs.readFileSync(file, 'utf8').includes('<link rel="icon" href="data:,">')));
assert(!htmlFiles.some(file => fs.readFileSync(file, 'utf8').includes('favicon.svg')));
assert(home.includes('<div class="passenger-picker"') && !home.includes('<details class="passenger-picker"'));
assert(home.includes('id="room-warning-III"') && home.includes('id="room-warning-IV"'));
assert(!home.includes('id="passenger-label"'));
const footer = home.match(/<footer\b[^>]*class="site-footer"[^>]*>([\s\S]*?)<\/footer>/)?.[1];
assert(footer && footer.includes('RABTOR') && footer.includes('href="/privacy/"') && footer.includes('href="/terms/"'), 'Footer brand and legal links');
assert(footer.includes('href="/whats-new/"') && footer.includes(`RABTOR v${version}`));
assert(footer.includes('RAB Generator 🦖🦖🦖'));
assert(footer.includes('© 2026 <a href="https://ulxn.github.io"') && !footer.includes('© ulxn 2026'));
assert(home.includes('<title>RABTOR | Dinas ke mana, RAB berapa?</title>'));
assert(fs.readFileSync('public/whats-new/index.html','utf8').includes(`What's New in RABTOR v${version}`));
assert(fs.readFileSync('public/sitemap.xml','utf8').includes('/whats-new/'));
assert(!fs.readFileSync('public/privacy/index.html','utf8').includes('Tentang data kamu'));
assert(!fs.readFileSync('public/terms/index.html','utf8').includes('Sebelum dipakai'));
assert(home.includes('https://jdih.kemenkeu.go.id/api/download/ccce2e9f-11fe-41ee-9da3-c7d42609b484/2025pmkeuangan032.pdf'));
assert(home.includes('id="destination-search"') && home.includes('aria-required="true"'));
assert.equal((home.match(/class="btn btn-primary"/g) || []).length, 1, 'Home must have one primary CTA');
assert(fs.existsSync('public/404.html'));
assert(fs.existsSync('public/robots.txt'));
assert(fs.existsSync('public/sitemap.xml'));
assert(fs.existsSync('public/privacy/index.html'));
assert(fs.existsSync('public/terms/index.html'));
assert(/@media\s*\(max-width:\s*400px\)/.test(css) && /@media\s*\(max-width:\s*520px\)/.test(css));
assert(css.includes('.top { text-align: center; }'));
assert(css.includes('backdrop-filter: blur(12px)'));
assert(css.includes('white-space: nowrap; font-size: .78rem; font-weight: 400;'));
assert(css.includes('.cookie-actions { display: grid; grid-template-columns: 1fr;'));
assert(css.includes('(hover: none), (max-width: 520px) { .info-tip { display: none !important; } }'));
assert(css.includes('padding: 14px 16px; text-align: center; }'));
assert(css.includes('.site-footer { align-items: center; flex-direction: column;'));
assert(css.includes('.pill { flex: none;') && !css.includes('.pill { border:'));
assert(fs.statSync('public/assets/app.css').size < 21000, 'CSS budget exceeded');
assert(fs.statSync('public/assets/app.js').size < 35000, 'JS budget exceeded');
assert(fs.statSync('public/assets/component-info.js').size < 6500, 'Info JS budget exceeded');
assert(fs.statSync('public/assets/social-preview.png').size < 100000, 'Social image budget exceeded');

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

const staticBytes = ['public/index.html','public/assets/app.css','public/assets/app.js','public/assets/component-info.js','public/assets/site.js','public/assets/excel.js','public/assets/social-preview.png'].reduce((sum, file) => sum + fs.statSync(file).size, 0);
assert(staticBytes < 100000, `Initial static asset budget exceeded: ${staticBytes}`);
console.log(`PASS: metadata, local links, image alt policy, 404, SEO files, contrast, mobile CSS, and ${Math.round(staticBytes/1024)} KB static budget`);
