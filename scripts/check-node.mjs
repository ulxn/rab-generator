import { pathToFileURL } from 'node:url';

export const nodeMinimums = new Map([[22, [23, 4]], [24, [22, 1]], [26, [12, 1]]]);

export function isSupportedNode(version) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:\+[-\w.]+)?$/.exec(version);
  if (!match) return false;
  const [major, minor, patch] = match.slice(1).map(Number);
  const minimum = nodeMinimums.get(major);
  return Boolean(minimum && (minor > minimum[0] || (minor === minimum[0] && patch >= minimum[1])));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!isSupportedNode(process.versions.node)) {
    console.error(`Node.js ${process.versions.node} belum memenuhi kebijakan keamanan proyek. Gunakan Node.js 24.22.1 (rekomendasi), 22.23.4, atau 26.12.1, atau rilis stabil lebih baru pada major yang sama. Buka terminal baru setelah memperbarui Node.js.`);
    process.exitCode = 1;
  } else {
    console.log(`PASS: Node.js ${process.versions.node} memenuhi batas minimum rilis keamanan 21 Oktober 2026.`);
  }
}
