import { useEffect, useState, type RefObject } from 'react';
import type { Article } from '../core/schema';
import { patchArticle } from '../data/db';

const TOP = 72;
const blocksOf = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('p, li, h2, h3, h4, blockquote, figure, .wide')];

/** Follows how far someone has read, saves it, and returns to the same paragraph next time. */
export function useProgress(article: Article, body: RefObject<HTMLElement | null>): number {
  const [progress, setProgress] = useState(article.progress);
  useEffect(() => {
    const root = body.current;
    if (!root) return;
    history.scrollRestoration = 'manual';
    const blocks = blocksOf(root);
    // The fonts change where every line falls, so the place is found once they are ready.
    let ready = false;
    let alive = true;
    void document.fonts.ready.then(() => {
      if (!alive) return;
      if (article.block > 0) scrollTo({ top: (blocks[article.block]?.getBoundingClientRect().top ?? 0) + scrollY - TOP, behavior: 'instant' });
      ready = true;
      update();
    });
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = { progress: article.progress, block: article.block };
    const save = () => { clearTimeout(timer); timer = undefined; void patchArticle(article.id, last); };
    const update = () => {
      if (!ready) return;
      const box = root.getBoundingClientRect();
      const now = Math.min(1, Math.max(0, (innerHeight - box.top) / box.height));
      const atTop = scrollY < 10;
      const block = atTop ? 0 : Math.max(0, blocks.findIndex((b) => b.getBoundingClientRect().bottom > TOP + 4));
      const value = Math.round((atTop && now < 1 ? 0 : now) * 100) / 100;
      if (value === last.progress && block === last.block) return;
      last = { progress: value, block };
      setProgress(value);
      timer ??= setTimeout(save, 400);
    };
    const leave = () => { if (timer) save(); };
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    addEventListener('visibilitychange', leave);
    return () => {
      alive = false;
      leave();
      removeEventListener('scroll', update);
      removeEventListener('resize', update);
      removeEventListener('visibilitychange', leave);
    };
    // The starting place is read once per article, not every time it is saved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [article.id, body]);
  return progress;
}
