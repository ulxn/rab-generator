import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

function versionParts(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:\+[-\w.]+)?$/.exec(version || '');
  return match ? match.slice(1).map(Number) : null;
}

function olderThan(version, minimum) {
  for (let i = 0; i < minimum.length; i++) {
    if (version[i] !== minimum[i]) return version[i] < minimum[i];
  }
  return false;
}

export function dependencyFindings(manifest, lock) {
  const findings = [];
  if (![2, 3].includes(lock?.lockfileVersion) || !lock.packages || typeof lock.packages !== 'object') {
    return ['package-lock.json v2/v3 belum tersedia. Jalankan npm install, lalu commit package-lock.json.'];
  }
  const root = lock.packages[''];
  const expectedWrangler = manifest.devDependencies.wrangler;
  if (root?.version !== manifest.version || root?.devDependencies?.wrangler !== expectedWrangler) {
    findings.push('package-lock.json belum sesuai package.json. Jalankan npm install.');
  }
  if (lock.packages['node_modules/wrangler']?.version !== expectedWrangler) {
    findings.push(`Lockfile harus memakai Wrangler ${expectedWrangler}. Jalankan npm install.`);
  }

  const found = new Set();
  for (const [location, entry] of Object.entries(lock.packages)) {
    const name = /(?:^|\/)node_modules\/(undici|sharp)$/.exec(location)?.[1];
    if (!name) continue;
    found.add(name);
    const version = versionParts(entry?.version);
    if (!version) {
      findings.push(`${location}: versi tidak dapat diperiksa.`);
      continue;
    }
    if (name === 'sharp' && olderThan(version, [0, 35, 5])) {
      findings.push(`${location}: sharp ${entry.version} masih terdampak GHSA-wq5f-xc86-pv6w. Perbarui ke 0.35.5 atau lebih baru.`);
    }
    if (name === 'undici') {
      const minimum = new Map([[6, [6, 29, 1]], [7, [7, 30, 1]], [8, [8, 12, 2]]]).get(version[0]);
      if (version[0] < 6 || (minimum && olderThan(version, minimum))) {
        findings.push(`${location}: Undici ${entry.version} belum memuat perbaikan keamanan Oktober 2026. Jalankan npm install dan npm audit.`);
      }
    }
  }
  for (const name of ['undici', 'sharp']) {
    if (!found.has(name)) findings.push(`Entri ${name} tidak ditemukan dalam lockfile toolchain. Jalankan npm install.`);
  }
  return findings;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const manifest = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    const lock = fs.existsSync('package-lock.json') ? JSON.parse(fs.readFileSync('package-lock.json', 'utf8')) : null;
    const findings = dependencyFindings(manifest, lock);
    if (findings.length) {
      console.error(findings.join('\n'));
      process.exitCode = 1;
    } else {
      console.log('PASS: lockfile memuat Wrangler yang ditetapkan dan versi Undici/Sharp di atas batas rentan yang diperiksa. Jalankan npm audit untuk advisory lainnya.');
    }
  } catch (error) {
    console.error(`Gagal membaca konfigurasi dependensi: ${error.message}`);
    process.exitCode = 1;
  }
}
