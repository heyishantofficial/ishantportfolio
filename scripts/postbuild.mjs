// `next build` copies public/ into out/. Locally public/media is a symlink to the
// encoded videos (for `next dev`), so drop that copy: the server serves /media
// from the volume instead.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import zlib from 'node:zlib';

const OUT = fileURLToPath(new URL('../out', import.meta.url));
fs.rmSync(path.join(OUT, 'media'), { recursive: true, force: true });

// With no published posts (or side projects), their [slug] page builds a placeholder (a static
// export needs at least one). Remove it so /journal/_none is a real 404.
for (const section of ['journal', 'playground']) {
  for (const f of ['_none.html', '_none.txt', '_none']) fs.rmSync(path.join(OUT, section, f), { recursive: true, force: true });
}

// Every text file gets a .br next to it, squeezed as hard as Brotli can (about 15% smaller than
// what the server could do on the fly). server/index.js sends it to browsers that take it: all of them.
const TEXT = new Set(['.html', '.js', '.css', '.txt', '.svg', '.xml', '.json']);
const brotli = promisify(zlib.brotliCompress);
const files = fs
  .readdirSync(OUT, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && TEXT.has(path.extname(e.name)))
  .map((e) => path.join(e.parentPath, e.name));
let before = 0;
let after = 0;
await Promise.all(
  files.map(async (file) => {
    const text = fs.readFileSync(file);
    if (text.length < 1024) return; // not worth it
    const small = await brotli(text, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: text.length } });
    fs.writeFileSync(`${file}.br`, small);
    before += text.length;
    after += small.length;
  }),
);
console.log(`Compressed the text files: ${(before / 1e6).toFixed(1)} MB → ${(after / 1e6).toFixed(1)} MB.`);
