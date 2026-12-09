# Rope Wars, step 1: drop-in files

Copy into your rope-wars folder, replacing when asked:
- src/          (replace the whole folder; the demo counter is gone)
- devvit.json   (if yours has a different "name", keep YOUR name)
- scripts/      (new: holds move-assets.mjs)

Then run in the VS Code terminal, from the rope-wars folder:
  node scripts/move-assets.mjs
  npm run dev

Assets end up in public/art and public/audio (served as /art/... and /audio/...).
Never run npm run launch.
