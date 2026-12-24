import { sentences } from '../core/text';

const BLOCKS = 'p, li, h1, h2, h3, h4, h5, h6, blockquote, figcaption, dt, dd, td, th, caption, div, section, summary';
const SKIP = 'pre, script, style, sup, rt';

/** Every sentence of an article as a range in the page, in reading order. */
export function findSentences(root: HTMLElement, lang: string): Range[] {
  const doc = root.ownerDocument;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const out: Range[] = [];
  let block: Element | null = null;
  let nodes: { node: Text; start: number }[] = [];
  let text = '';
  const flush = () => {
    const at = (offset: number, end: boolean) => {
      const hit = nodes.findLast((n) => (end ? n.start < offset : n.start <= offset))!;
      return [hit.node, offset - hit.start] as const;
    };
    for (const s of sentences(text, lang)) {
      const range = doc.createRange();
      range.setStart(...at(s.start, false));
      range.setEnd(...at(s.end, true));
      out.push(range);
    }
    nodes = [];
    text = '';
  };
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (node.parentElement!.closest(SKIP)) continue;
    const owner = node.parentElement!.closest(BLOCKS) ?? root;
    if (owner !== block) flush();
    block = owner;
    nodes.push({ node, start: text.length });
    text += node.data;
  }
  flush();
  return out;
}
export const rangeText = (r: Range) => r.toString().replace(/\s+/g, ' ').trim();

/** The sentence around a position in the article, to remember a new word in context. */
export function sentenceAt(list: Range[], node: Node, offset: number): string {
  const hit = list.find((r) => r.isPointInRange(node, offset));
  return hit ? rangeText(hit).slice(0, 1000) : '';
}
