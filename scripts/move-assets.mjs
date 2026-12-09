// Moves /art and /audio into /public so Vite serves them to the client
// (public/art/x.jpg is loaded as "/art/x.jpg"). Safe to run more than once.
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const publicDir = join(root, 'public');

for (const folder of ['art', 'audio']) {
  const from = join(root, folder);
  const to = join(publicDir, folder);
  if (!existsSync(from)) {
    console.log(`- ${folder}/ not found in project root (already moved?)`);
    continue;
  }
  mkdirSync(to, { recursive: true });
  for (const file of readdirSync(from)) {
    renameSync(join(from, file), join(to, file));
    console.log(`✓ ${folder}/${file} -> public/${folder}/${file}`);
  }
  if (readdirSync(from).length === 0) rmdirSync(from);
}

// The template ships a Snoo image; Rope Wars must not use it.
const snoo = join(publicDir, 'snoo.png');
if (existsSync(snoo)) {
  rmSync(snoo);
  console.log('✓ removed public/snoo.png');
}
