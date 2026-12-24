import '@fontsource-variable/literata';
import '@fontsource-variable/literata/wght-italic.css';
import { useState } from 'react';
import { mount } from '../ui/mount';
import { ArticleList } from './ArticleList';
import { BackupDialog } from './BackupDialog';
import { WordList } from './WordList';
import './library.css';

export interface Toast {
  text: string;
  undo?: () => Promise<void>;
}
function App() {
  const [view, setView] = useState<'articles' | 'words'>(location.hash === '#words' ? 'words' : 'articles');
  const [toast, setToast] = useState<Toast | null>(null);
  const [backup, setBackup] = useState(false);
  const show = (v: typeof view) => { setView(v); history.replaceState(null, '', v === 'words' ? '#words' : '#'); };
  return (
    <div className="page">
      <header>
        <img src="icon.svg" alt="" width={32} height={32} />
        <span className="name grow">ClearPage</span>
        <nav aria-label="Library">
          <button className="btn quiet" aria-current={view === 'articles' ? 'page' : undefined} onClick={() => show('articles')}>Reading list</button>
          <button className="btn quiet" aria-current={view === 'words' ? 'page' : undefined} onClick={() => show('words')}>Words</button>
        </nav>
        <button className="btn quiet" onClick={() => setBackup(true)}>Backup and theme</button>
      </header>
      <main>{view === 'articles' ? <ArticleList setToast={setToast} /> : <WordList setToast={setToast} />}</main>
      {toast && (
        <div className="toast" role="status">{toast.text}
          {toast.undo && <button className="btn" onClick={() => { void toast.undo!(); setToast(null); }}>Undo</button>}
          <button className="btn" onClick={() => setToast(null)}>Close</button>
        </div>
      )}
      {backup && <BackupDialog close={() => setBackup(false)} />}
    </div>
  );
}
mount(<App />);
