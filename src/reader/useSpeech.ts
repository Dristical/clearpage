import { useCallback, useEffect, useRef, useState } from 'react';
import type { Settings } from '../core/schema';
import { rangeText } from './spoken';

const HIGHLIGHT = 'spoken';

/** Voices on this computer come first. Others are marked, because they send the text to their maker. */
export function useVoices(lang: string) {
  const [voices, setVoices] = useState(() => speechSynthesis.getVoices());
  useEffect(() => {
    const load = () => setVoices(speechSynthesis.getVoices());
    load();
    speechSynthesis.addEventListener('voiceschanged', load);
    return () => speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);
  const base = lang.slice(0, 2).toLowerCase();
  const score = (v: SpeechSynthesisVoice) => (v.localService ? 2 : 0) + (base && v.lang.toLowerCase().startsWith(base) ? 1 : 0);
  return voices.toSorted((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
}

export type SpeechState = 'off' | 'playing' | 'paused';

/** Reads one sentence at a time. Chrome drops long texts and forgets pauses, and short pieces avoid both. */
export function useSpeech(getSentences: () => Range[], voices: SpeechSynthesisVoice[], settings: Settings) {
  const [state, setState] = useState<SpeechState>('off');
  const [error, setError] = useState('');
  const index = useRef(0);
  const turn = useRef(0);
  const latest = useRef({ getSentences, voices, settings });
  useEffect(() => { latest.current = { getSentences, voices, settings }; });

  const speak = useCallback((from: number) => {
    const mine = ++turn.current;
    speechSynthesis.cancel();
    const list = latest.current.getSentences();
    const next = (i: number) => {
      const range = list[i];
      if (!range) { CSS.highlights.delete(HIGHLIGHT); index.current = 0; setState('off'); return; }
      index.current = i;
      CSS.highlights.set(HIGHLIGHT, new Highlight(range));
      const box = range.getBoundingClientRect();
      if (box.top < 90 || box.bottom > innerHeight - 120) scrollBy({ top: box.top - innerHeight * 0.3 });
      const { voices: all, settings: s } = latest.current;
      const u = new SpeechSynthesisUtterance(rangeText(range));
      const voice = all.find((v) => v.voiceURI === s.voice) ?? all.find((v) => v.localService);
      if (voice) { u.voice = voice; u.lang = voice.lang; }
      u.rate = s.rate;
      u.onend = () => { if (mine === turn.current) next(i + 1); };
      u.onerror = (e) => {
        if (mine !== turn.current || e.error === 'canceled' || e.error === 'interrupted') return;
        setState('paused');
        setError('The voice stopped working. Try another voice.');
      };
      speechSynthesis.speak(u);
    };
    setError('');
    setState('playing');
    next(Math.max(0, Math.min(from, list.length - 1)));
  }, []);

  const halt = useCallback((to: SpeechState) => {
    turn.current++;
    speechSynthesis.cancel();
    if (to === 'off') { CSS.highlights.delete(HIGHLIGHT); index.current = 0; }
    setState(to);
  }, []);
  useEffect(() => {
    const stop = () => speechSynthesis.cancel();
    addEventListener('pagehide', stop);
    return () => { removeEventListener('pagehide', stop); halt('off'); };
  }, [halt]);

  return {
    state,
    error,
    /** Starts at the first sentence on screen, or carries on after a pause. */
    toggle: useCallback(() => {
      if (state === 'playing') halt('paused');
      else if (state === 'paused') speak(index.current);
      else speak(Math.max(0, latest.current.getSentences().findIndex((r) => r.getBoundingClientRect().top > 60)));
    }, [state, halt, speak]),
    skip: useCallback((by: number) => { if (state !== 'off') speak(index.current + by); }, [state, speak]),
    restart: useCallback(() => { if (state === 'playing') speak(index.current); }, [state, speak]),
    stop: useCallback(() => halt('off'), [halt]),
  };
}
