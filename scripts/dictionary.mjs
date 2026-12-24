// Turns WordNet 3.1 into small JSON files the extension can load on demand: npm run dictionary
// Words are grouped by their first two letters. Entry: { word: [[part of speech, [definition, example?], ...], ...] }
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const SOURCE = 'node_modules/wordnet-db/dict';
const OUT = 'public/dictionary';
const SENSES = 4;
const POS = { 1: ['noun', 'n'], 2: ['verb', 'v'], 3: ['adj', 'a'], 4: ['adv', 'r'], 5: ['adj', 'a'] };

const glosses = new Map();
for (const file of ['noun', 'verb', 'adj', 'adv']) {
  for (const line of (await readFile(`${SOURCE}/data.${file}`, 'utf8')).split('\n')) {
    if (line.startsWith('  ') || !line) continue;
    const gloss = line.slice(line.indexOf('| ') + 2).trim();
    const quote = gloss.search(/[;:]\s*"/);
    const definition = (quote < 0 ? gloss : gloss.slice(0, quote)).replace(/[;\s]+$/, '');
    const example = quote < 0 ? '' : (/"([^"]+)"/.exec(gloss.slice(quote))?.[1] ?? '');
    glosses.set(file + line.slice(0, 8), example ? [definition, example] : [definition]);
  }
}

// index.sense: "lemma%type:... offset senseNumber tagCount". The count says how often each sense is used.
const words = new Map();
for (const line of (await readFile(`${SOURCE}/index.sense`, 'utf8')).split('\n')) {
  const [key, offset, number, count] = line.trim().split(' ');
  if (!count) continue;
  const lemma = key.slice(0, key.indexOf('%'));
  if (!/^[a-z][a-z'_.-]*$/.test(lemma)) continue;
  const [file, short] = POS[key[key.indexOf('%') + 1]];
  const word = lemma.replaceAll('_', ' ');
  const byPos = words.get(word) ?? words.set(word, new Map()).get(word);
  const entry = byPos.get(short) ?? byPos.set(short, { uses: 0, senses: [] }).get(short);
  entry.uses += Number(count);
  const [definition, example] = glosses.get(file + offset);
  // Synonyms share a gloss, so an example is kept only if it uses this word.
  const uses = example?.toLowerCase().includes(word.length > 4 ? word.slice(0, -1) : word);
  entry.senses.push([Number(number), uses ? [definition, example] : [definition]]);
}

const shards = new Map();
for (const word of [...words.keys()].sort()) {
  const second = /[a-z]/.test(word[1] ?? '') ? word[1] : '_';
  const shard = shards.get(word[0] + second) ?? shards.set(word[0] + second, {}).get(word[0] + second);
  shard[word] = [...words.get(word)].sort((a, b) => b[1].uses - a[1].uses).map(([pos, { senses }]) => [pos, ...senses.sort((a, b) => a[0] - b[0]).slice(0, SENSES).map((s) => s[1])]);
}
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
let bytes = 0;
for (const [name, shard] of shards) {
  const json = JSON.stringify(shard);
  bytes += json.length;
  await writeFile(`${OUT}/${name}.json`, json);
}
await writeFile(`${OUT}/LICENSE.txt`, await readFile('node_modules/wordnet-db/LICENSE', 'utf8'));
console.log(`${words.size} words in ${shards.size} files, ${(bytes / 1e6).toFixed(1)} MB`);
