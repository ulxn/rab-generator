import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Run from the repository root, AFTER the new dataset has been seeded.
const revision = process.argv[2];
const valid = /^(20\d{2})-r([1-9]\d{0,5})$/;
if (process.argv.length !== 3 || !valid.test(revision ?? '')) {
  throw new Error('Usage: node scripts/revise-sbm-cache.mjs 2027-r2');
}
const path = resolve('functions/_middleware.js');
const raw = readFileSync(path, 'utf8');
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
let source = raw.replace(/\r\n/g, '\n');
const once = (oldText, newText) => {
  if (source.split(oldText).length !== 2) {
    throw new Error('Unexpected middleware baseline; no changes written. Review functions/_middleware.js.');
  }
  source = source.replace(oldText, () => newText);
};
const oldKey = "  const cacheUrl = new URL(url.origin + url.pathname);\n  cacheUrl.search = '?release=2.1.0-sbm2027';";
const newKey = "  const cachePath = cacheable ? url.pathname.replace(/\\/$/, '') : url.pathname;\n  const cacheUrl = new URL(url.origin + cachePath);\n  cacheUrl.search = new URLSearchParams({ release: CACHE_SCHEMA_VERSION, dataset: SBM_DATA_REVISION }).toString();";
const declared = [...source.matchAll(/^const SBM_DATA_REVISION = '(20\d{2}-r[1-9]\d{0,5})';$/gm)];
if (declared.length === 0) {
  if (source.includes('SBM_DATA_REVISION') || source.includes('CACHE_SCHEMA_VERSION')) throw new Error('Unexpected cache constants; no changes written.');
  once(oldKey, newKey);
  once('export async function onRequest(context) {', `// Cache schema and published dataset revisions are independent.\nconst CACHE_SCHEMA_VERSION = '1';\nconst SBM_DATA_REVISION = '${revision}';\n\nexport async function onRequest(context) {`);
} else {
  if (declared.length !== 1 || !source.includes(newKey) || !/^const CACHE_SCHEMA_VERSION = '[^'\n]+';$/m.test(source)) {
    throw new Error('Unexpected cache implementation; no changes written.');
  }
  const [, oldYear, oldN] = valid.exec(declared[0][1]);
  const [, newYear, newN] = valid.exec(revision);
  if (+newYear < +oldYear || (newYear === oldYear && +newN <= +oldN)) {
    throw new Error('Dataset revision must increase; no changes written.');
  }
  once(declared[0][0], `const SBM_DATA_REVISION = '${revision}';`);
}
writeFileSync(path, eol === '\r\n' ? source.replace(/\n/g, '\r\n') : source, 'utf8');
console.log(`Updated cache dataset revision to ${revision}. No database or remote changes performed.`);
