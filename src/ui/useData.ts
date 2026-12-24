import { useEffect, useState } from 'react';
import { onChange } from '../data/db';

/** Loads something from the database, and again whenever any ClearPage tab changes it. */
export function useData<T>(load: () => Promise<T>): { data: T | undefined; failed: boolean } {
  const [state, setState] = useState<{ data: T | undefined; failed: boolean }>({ data: undefined, failed: false });
  useEffect(() => {
    let latest = 0;
    let alive = true;
    const go = () => {
      const mine = ++latest;
      load().then(
        (data) => { if (alive && mine === latest) setState({ data, failed: false }); },
        (e: unknown) => { console.error(e); if (alive) setState((s) => ({ ...s, failed: true })); },
      );
    };
    go();
    const stop = onChange(go);
    return () => { alive = false; stop(); };
  }, [load]);
  return state;
}
