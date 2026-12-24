export type Sense = [definition: string, example?: string];
export type Entry = [pos: 'n' | 'v' | 'adj' | 'adv', ...senses: Sense[]];
export type Shard = Record<string, Entry[]>;
export interface Found {
  word: string;
  entries: Entry[];
}
export const POS_NAMES = { n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb' } as const;

/** Irregular forms that no spelling rule can undo: "base form form". */
const IRREGULAR = `arise arose arisen;be am is are was were been being;bear bore borne;beat beaten;become became;begin began begun;bend bent;bind bound;bite bit bitten;bleed bled;blow blew blown;break broke broken;breed bred;bring brought;build built;burn burnt;buy bought;catch caught;choose chose chosen;cling clung;come came;creep crept;deal dealt;dig dug;do does did done;draw drew drawn;dream dreamt;drink drank drunk;drive drove driven;eat ate eaten;fall fell fallen;feed fed;feel felt;fight fought;find found;flee fled;fling flung;fly flew flown;forbid forbade forbidden;forget forgot forgotten;forgive forgave forgiven;freeze froze frozen;get got gotten;give gave given;go goes went gone;grind ground;grow grew grown;hang hung;have has had;hear heard;hide hid hidden;hold held;keep kept;kneel knelt;know knew known;lay laid;lead led;leap leapt;learn learnt;leave left;lend lent;lie lay lain lying;light lit;lose lost;make made;mean meant;meet met;pay paid;ride rode ridden;ring rang rung;rise rose risen;run ran;say said;see saw seen;seek sought;sell sold;send sent;shake shook shaken;shine shone;shoot shot;show shown;shrink shrank shrunk;sing sang sung;sink sank sunk;sit sat;sleep slept;slide slid;speak spoke spoken;speed sped;spend spent;spin spun;spring sprang sprung;stand stood;steal stole stolen;stick stuck;sting stung;strike struck stricken;strive strove striven;swear swore sworn;sweep swept;swell swollen;swim swam swum;swing swung;take took taken;teach taught;tear tore torn;tell told;think thought;throw threw thrown;tread trod trodden;understand understood;undergo underwent undergone;undertake undertook undertaken;wake woke woken;wear wore worn;weave wove woven;weep wept;win won;wind wound;withdraw withdrew withdrawn;write wrote written;die dying;tie tying;child children;foot feet;goose geese;man men;mouse mice;person people;tooth teeth;woman women;ox oxen;analysis analyses;axis axes;basis bases;crisis crises;criterion criteria;hypothesis hypotheses;phenomenon phenomena;thesis theses;index indices;matrix matrices;appendix appendices;datum data;medium media;bacterium bacteria;curriculum curricula;stimulus stimuli;nucleus nuclei;fungus fungi;good better best;bad worse worst;far farther farthest further furthest;little less least;many more most`;
const BASES = new Map<string, string[]>();
for (const group of IRREGULAR.split(';')) {
  const [base, ...forms] = group.split(' ') as [string, ...string[]];
  for (const f of forms) BASES.set(f, [...(BASES.get(f) ?? []), base]);
}

const ENDINGS: [RegExp, string[]][] = [
  [/(s|x|z|ch|sh)es$/, ['$1', '$1e']],
  [/ies$/, ['y', 'ie']],
  [/ves$/, ['f', 'fe', 've']],
  [/men$/, ['man']],
  [/([^s])s$/, ['$1']],
  [/ied$/, ['y']],
  [/([bdfgklmnprtvz])\1(ed|ing|er|est)$/, ['$1', '$1$1']],
  [/(ed|ing|er|est)$/, ['', 'e']],
  [/(ier|iest|ily)$/, ['y']],
  [/ly$/, ['']],
];

/** Removes punctuation and possessives: “Rivers’” becomes rivers. */
export function cleanWord(text: string): string {
  return text.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/'s$/, '');
}
export function baseForms(word: string): string[] {
  const out: string[] = [];
  for (const [end, bases] of ENDINGS) if (end.test(word)) out.push(...bases.map((b) => word.replace(end, b)).filter((w) => w.length > 2));
  return [...new Set(out)];
}
export const shardName = (word: string) => (/^[a-z]/.test(word) ? word[0]! + (/[a-z]/.test(word[1] ?? '') ? word[1]! : '_') : null);

/** Finds a word, or the word it is a form of. Returns an empty list when the dictionary does not have it. */
export async function lookup(text: string, load: (shard: string) => Promise<Shard>): Promise<Found[]> {
  const word = cleanWord(text);
  const get = async (w: string): Promise<Found | null> => {
    const name = shardName(w);
    const shard = name ? await load(name) : {};
    return Object.hasOwn(shard, w) ? { word: w, entries: shard[w]! } : null;
  };
  const direct = await get(word);
  const found = direct ? [direct] : [];
  for (const base of BASES.get(word) ?? []) {
    const f = await get(base);
    if (f) found.push(f);
  }
  const isVerb = found.some((f) => f.entries.some((e) => e[0] === 'v'));
  if (found.length && (isVerb || !/(ed|ing)$/.test(word))) return found;
  for (const base of baseForms(word)) {
    const f = await get(base);
    // "Running" is a noun in the dictionary, and also a form of the verb "run".
    if (f && (!found.length || f.entries.some((e) => e[0] === 'v'))) return [...found, f];
  }
  return found;
}
