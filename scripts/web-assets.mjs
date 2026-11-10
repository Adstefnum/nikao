// Vercel skips every folder named node_modules on upload, so the hosted export's
// fonts and icons (relay/app/assets/node_modules/...) would 404. Rename the folder
// and the paths in the bundle.
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2] ?? '../nikao-relay/relay/app';
fs.renameSync(path.join(root, 'assets/node_modules'), path.join(root, 'assets/vendor'));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
for (const f of walk(root).filter((f) => /\.(js|html|json)$/.test(f))) {
  const s = fs.readFileSync(f, 'utf8');
  if (s.includes('assets/node_modules/')) fs.writeFileSync(f, s.replaceAll('assets/node_modules/', 'assets/vendor/'));
}
