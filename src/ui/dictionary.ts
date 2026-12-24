import { lookup, type Found, type Shard } from '../core/dictionary';

const shards = new Map<string, Promise<Shard>>();
function load(name: string): Promise<Shard> {
  let shard = shards.get(name);
  if (!shard) {
    // Some letter pairs start no word, so they have no file.
    shard = fetch(chrome.runtime.getURL(`dictionary/${name}.json`)).then((r) => r.json() as Promise<Shard>, () => ({}));
    shards.set(name, shard);
  }
  return shard;
}
/** Reads the dictionary files that ship with the extension. Nothing is looked up online. */
export const define = (text: string): Promise<Found[]> => lookup(text, load);
