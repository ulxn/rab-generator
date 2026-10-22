import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { isSupportedNode, nodeMinimums } from '../scripts/check-node.mjs';
import { dependencyFindings } from '../scripts/check-dependencies.mjs';

for (const version of ['22.23.4', '22.24.0', '24.22.1', '24.23.0', '26.12.1', '26.13.0']) {
  assert(isSupportedNode(version), `Patched Node.js ${version} must pass`);
}
for (const version of ['20.20.2', '22.23.3', '24.19.0', '24.22.0', '25.8.2', '26.12.0', '27.0.0', '24.22.1-rc.1', '24', 'invalid']) {
  assert(!isSupportedNode(version), `Unpatched or unsupported Node.js ${version} must fail`);
}
const manifest = JSON.parse(fs.readFileSync('package.json', 'utf8'));
assert.equal(manifest.engines.node, [...nodeMinimums].map(([major, [minor, patch]]) => `^${major}.${minor}.${patch}`).join(' || '));
assert.equal(fs.readFileSync('.node-version', 'utf8').trim(), '24.22.1');
assert.equal(fs.readFileSync('.nvmrc', 'utf8').trim(), '24.22.1');
assert.match(fs.readFileSync('.npmrc', 'utf8'), /^engine-strict=true$/m);
assert.equal(manifest.scripts.build, 'npm run verify && npm run security:audit');
assert.equal(manifest.scripts.predeploy, 'npm run build');
const check = spawnSync(process.execPath, ['scripts/check-node.mjs'], { encoding: 'utf8' });
assert.equal(check.status, isSupportedNode(process.versions.node) ? 0 : 1);
assert.match(check.stdout + check.stderr, /Node.js/);

const lock = {
  lockfileVersion: 3,
  packages: {
    '': { version: manifest.version, devDependencies: manifest.devDependencies },
    'node_modules/wrangler': { version: manifest.devDependencies.wrangler },
    'node_modules/undici': { version: '7.30.1' },
    'node_modules/sharp': { version: '0.35.5' }
  }
};
assert.deepEqual(dependencyFindings(manifest, lock), []);
for (const version of ['6.29.0', '7.29.1', '7.30.0', '8.12.1', '5.29.0', '7.30.1-rc.1']) {
  const outdated = structuredClone(lock);
  outdated.packages['node_modules/miniflare/node_modules/undici'] = { version };
  assert(dependencyFindings(manifest, outdated).length > 0, `Nested Undici ${version} must fail`);
}
for (const version of ['6.29.1', '7.30.1', '8.12.2']) {
  const patched = structuredClone(lock);
  patched.packages['node_modules/undici'].version = version;
  assert.deepEqual(dependencyFindings(manifest, patched), []);
}
const oldSharp = structuredClone(lock);
oldSharp.packages['node_modules/miniflare/node_modules/sharp'] = { version: '0.35.4' };
assert(dependencyFindings(manifest, oldSharp).some(line => line.includes('sharp 0.35.4')));
const stale = structuredClone(lock);
stale.packages['node_modules/wrangler'].version = '4.0.0';
assert(dependencyFindings(manifest, stale).some(line => line.includes('Wrangler')));
const staleManifest = structuredClone(lock);
staleManifest.packages[''].version = '1.9.10';
assert(dependencyFindings(manifest, staleManifest).some(line => line.includes('package.json')));
assert(dependencyFindings(manifest, null).length > 0);
assert(dependencyFindings(manifest, { lockfileVersion: 1 }).length > 0);
assert(dependencyFindings(manifest, { lockfileVersion: 3, packages: {} }).length > 0);
console.log('PASS: Node.js security release boundaries, runtime guard, and nested vulnerable/missing dependency lockfiles');
