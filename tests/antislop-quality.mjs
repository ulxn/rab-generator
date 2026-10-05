import fs from 'node:fs';
import assert from 'node:assert/strict';

const home = fs.readFileSync('public/index.html', 'utf8');
const app = fs.readFileSync('public/assets/app.js', 'utf8');
const css = fs.readFileSync('public/assets/app.css', 'utf8');
const publicText = [
  home,
  app,
  fs.readFileSync('public/privacy/index.html', 'utf8'),
  fs.readFileSync('public/terms/index.html', 'utf8'),
  fs.readFileSync('public/404.html', 'utf8')
].join('\n');

assert(!publicText.includes('—'), 'Public text must not contain em dashes');
assert(home.includes('Advanced settings'));
assert(home.includes('>Clear<') && home.includes('>Undo clear<'));
assert(!css.includes('font-family:Inter'));
assert(home.includes('id="export-excel" disabled'));
assert(app.includes("'ArrowDown'"));
assert(app.includes("'aria-activedescendant'"));
assert(app.includes('setActionsReady(false)'));
assert(css.includes('min-height: 44px'));
assert(css.includes('@media (max-width: 400px)'));
assert(css.includes('@media (prefers-reduced-motion: reduce)'));

for (const required of ['data/sbm-2026.json', 'scripts/generate-seed.mjs', 'migrations/0001_schema.sql', 'seed/2026.sql', 'wrangler.jsonc']) {
  assert(fs.existsSync(required), `Missing project file: ${required}`);
}

console.log('PASS: anti-slop copy, interaction, touch target, mobile, motion, and project completeness checks');
