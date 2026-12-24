import { useEffect, useRef, useState } from 'react';
import { makeBackup, readBackup } from '../core/export';
import { THEMES, UserError, type Settings } from '../core/schema';
import { importBackup, listArticles, listWords } from '../data/db';
import { useSettings } from '../ui/settings';
import { download, fileDate } from './download';

export function BackupDialog({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [settings, set] = useSettings();
  const [message, setMessage] = useState({ text: '', bad: false });
  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  const attempt = async (job: () => Promise<string>) => {
    try { setMessage({ text: await job(), bad: false }); } catch (e) {
      if (!(e instanceof UserError)) console.error(e);
      setMessage({ text: e instanceof UserError ? e.message : 'That did not work. Nothing was changed.', bad: true });
    }
  };
  const save = () => attempt(async () => {
    download(`clearpage-${fileDate()}.json`, makeBackup((await listArticles()).filter((a) => a.savedAt !== null), await listWords(), Date.now()), 'application/json');
    return '';
  });
  const restore = (f: File) => attempt(async () => {
    const added = await importBackup(readBackup(await f.text()));
    return `Done. Added ${added.articles} ${added.articles === 1 ? 'article' : 'articles'} and ${added.words} ${added.words === 1 ? 'word' : 'words'}.`;
  });
  return (
    <dialog ref={dialog} onClose={close} aria-label="Backup and theme">
      <h2>Backup</h2>
      <p>Your saved articles and words live only in this browser. Save a backup before you switch computers or remove ClearPage.</p>
      <div className="row wrap">
        <button className="btn" onClick={() => void save()}>Save a backup</button>
        <button className="btn" onClick={() => file.current?.click()}>Add from a backup</button>
        <input ref={file} type="file" hidden accept="application/json,.json" aria-label="Backup file" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void restore(f); }} />
      </div>
      <p className="muted small">Adding a backup never changes or deletes what is already here.</p>
      {message.text && <p role={message.bad ? 'alert' : 'status'} className={message.bad ? 'error' : ''}>{message.text}</p>}
      <label className="field"><span>Theme</span>
        <select value={settings.theme} onChange={(e) => set({ theme: e.target.value as Settings['theme'] })}>{THEMES.map((t) => <option key={t} value={t}>{{ system: 'Match my computer', light: 'Light', sepia: 'Sepia', dark: 'Dark' }[t]}</option>)}</select>
      </label>
      <button className="btn primary" onClick={() => dialog.current?.close()}>Close</button>
    </dialog>
  );
}
