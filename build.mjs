// build.mjs — assembles index.html from the sources in src/.
// Run with:  node build.mjs            writes index.html
//            node build.mjs --check    fails if index.html differs from the sources   (Node >= 18, no dependency)
//
// src/index.html is the skeleton of the page. Each line "@@include <path>" is replaced by the content of
// src/<path>, byte for byte: no other transformation. The parts of one <script> block are consecutive
// slices of the same script (they are not modules and do not need to be valid on their own).

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, 'src');
const target = join(here, 'index.html');
const SKELETON = 'index.html';

const fail = (message) => { console.error(message); process.exit(1); };

const read = (name) => {
  let text;
  try { text = readFileSync(join(src, name), 'utf8'); } catch (err) { fail(`src/${name}: ${err.code === 'ENOENT' ? 'file not found' : err.message}`); }
  if (text.includes('\r')) fail(`src/${name}: CRLF line endings, LF expected`);
  if (!text.endsWith('\n')) fail(`src/${name}: missing final newline`);
  return text;
};

const included = new Set();
const page = read(SKELETON).replace(/^@@include (.*)\n/gm, (line, name) => {
  if (included.has(name)) fail(`src/${name}: included twice`);
  included.add(name);
  return read(name);
});

// A source file that nothing includes would be silently ignored.
const orphans = readdirSync(src, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile() && !e.name.startsWith('.'))
  .map((e) => relative(src, join(e.parentPath ?? e.path, e.name)).split(sep).join('/'))
  .filter((name) => name !== SKELETON && !included.has(name));
if (orphans.length) fail(`not included by src/${SKELETON}: ${orphans.join(', ')}`);

if (process.argv.includes('--check')) {
  const current = readFileSync(target, 'utf8');
  if (current !== page) {
    const a = current.split('\n');
    const b = page.split('\n');
    let i = 0;
    while (i < a.length && a[i] === b[i]) i += 1;
    fail(`index.html differs from the sources, first at line ${i + 1}.\n`
      + 'Edit the files in src/, then run: node build.mjs\n'
      + '(a change made directly in index.html must be moved to src/ first, the build overwrites it)');
  }
  console.log(`index.html is up to date (${included.size} parts)`);
} else {
  writeFileSync(target, page);
  console.log(`index.html written (${included.size} parts)`);
}
