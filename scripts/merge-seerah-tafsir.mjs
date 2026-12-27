// Merges drafted tafsir verse links (content/seerah/new-tafsir-*.yaml) into timeline.yaml:
// each entry adds its verse range to the node and its tafsir excerpt to the node's sources.
// Entries listed with `skip: true` are left out. Merged draft files are removed.
//   node scripts/merge-seerah-tafsir.mjs [new-tafsir-x.yaml ...]
import { readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { isMap, parse, parseDocument } from 'yaml';

const DIR = 'content/seerah';
const doc = parseDocument(await readFile(`${DIR}/timeline.yaml`, 'utf8'));
const nodes = doc.get('nodes').items;
const only = process.argv.slice(2);
const files = (await readdir(DIR)).filter((f) => /^new-tafsir-.*\.ya?ml$/.test(f) && (!only.length || only.includes(f)));

let added = 0;
const problems = [];
for (const f of files) {
  for (const e of parse(await readFile(`${DIR}/${f}`, 'utf8')) ?? []) {
    if (e.skip) continue;
    const node = nodes.find((n) => isMap(n) && n.get('id') === e.id);
    if (!node) {
      problems.push(`${f}: no node ${e.id}`);
      continue;
    }
    if (!node.get('verses')) node.set('verses', doc.createNode([]));
    const verses = node.get('verses');
    if (!verses.items.some((v) => String(v.value ?? v) === e.verses)) verses.add(doc.createNode(e.verses));
    if (!node.get('sources')) node.set('sources', doc.createNode([]));
    node.get('sources').add(doc.createNode(e.source));
    added++;
  }
}
await writeFile(`${DIR}/timeline.yaml`, doc.toString({ lineWidth: 0 }));
for (const f of files) await unlink(`${DIR}/${f}`);
console.log(`Added ${added} tafsir verse link(s) from ${files.length} file(s).`);
if (problems.length) console.log(problems.join('\n'));
