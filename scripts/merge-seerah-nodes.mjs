// Merges drafted timeline nodes (content/seerah/new-nodes-*.yaml) into content/seerah/timeline.yaml.
// Each drafted node says where it belongs with `after: <node id>`; nodes may follow one another.
// Comments and formatting in timeline.yaml are kept. Merged draft files are removed.
//   node scripts/merge-seerah-nodes.mjs [new-nodes-x.yaml ...]
import { readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { isMap, parse, parseDocument } from 'yaml';

const DIR = 'content/seerah';
const doc = parseDocument(await readFile(`${DIR}/timeline.yaml`, 'utf8'));
const nodes = doc.get('nodes');
const idOf = (item) => (isMap(item) ? item.get('id') : item?.id);
const ids = () => nodes.items.map(idOf);

// Pass file names to merge only those (others may still be being written); default: all of them.
const only = process.argv.slice(2);
const files = (await readdir(DIR)).filter((f) => /^new-nodes-.*\.ya?ml$/.test(f) && (!only.length || only.includes(f)));
let pending = [];
for (const f of files) {
  const list = parse(await readFile(`${DIR}/${f}`, 'utf8'));
  for (const n of Array.isArray(list) ? list : (list?.nodes ?? [])) pending.push({ ...n, file: f });
}

const problems = [];
for (let pass = 0; pending.length && pass < 20; pass++) {
  const next = [];
  for (const n of pending) {
    if (ids().includes(n.id)) {
      problems.push(`${n.file}: ${n.id} already exists, skipped`);
      continue;
    }
    const at = ids().indexOf(n.after);
    if (at < 0) {
      next.push(n);
      continue;
    }
    // Several nodes after the same one keep their file order: put each after the last of its run.
    let i = at;
    while (i + 1 < nodes.items.length && nodes.items[i + 1].get?.('_after') === n.after) i++;
    const { after, file, ...node } = n;
    const item = doc.createNode(node);
    item.set('_after', after);
    nodes.items.splice(i + 1, 0, item);
  }
  pending = next;
}
for (const n of pending) problems.push(`${n.file}: ${n.id} has unknown 'after: ${n.after}', not merged`);
for (const item of nodes.items) item.delete?.('_after');

await writeFile(`${DIR}/timeline.yaml`, doc.toString({ lineWidth: 0 }));
if (!pending.length) for (const f of files) await unlink(`${DIR}/${f}`);
console.log(`Merged ${files.length} file(s); timeline now has ${nodes.items.length} nodes.`);
if (problems.length) console.log(problems.join('\n'));
