import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { LIMITS } from '../core/schema';
import { useSettings } from '../ui/settings';
import type { useSpeech } from './useSpeech';

export function ListenBar({ speech, voices }: { speech: ReturnType<typeof useSpeech>; voices: SpeechSynthesisVoice[] }) {
  const [settings, set] = useSettings();
  const playing = speech.state === 'playing';
  const change = (patch: Parameters<typeof set>[0]) => { set(patch); setTimeout(speech.restart, 150); };
  const chosen = voices.find((v) => v.voiceURI === settings.voice) ?? voices.find((v) => v.localService);
  return (
    <section className="listen" aria-label="Read aloud">
      <button className="btn icon" aria-label="Previous sentence" onClick={() => speech.skip(-1)}><SkipBack size={18} /></button>
      <button className="btn primary icon" aria-label={playing ? 'Pause' : 'Play'} onClick={speech.toggle}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
      <button className="btn icon" aria-label="Next sentence" onClick={() => speech.skip(1)}><SkipForward size={18} /></button>
      <label className="rate"><span>Speed</span><input type="range" {...LIMITS.rate} value={settings.rate} aria-valuetext={`${settings.rate} times`} onChange={(e) => change({ rate: Number(e.target.value) })} /><output>{settings.rate.toFixed(1)}×</output></label>
      <label className="voice"><span className="sr">Voice</span>
        <select value={chosen?.voiceURI ?? ''} onChange={(e) => change({ voice: e.target.value })}>
          {!chosen && <option value="">Choose a voice</option>}
          {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}{v.localService ? '' : ' (online)'}</option>)}
        </select>
      </label>
      <button className="btn quiet icon" aria-label="Stop reading aloud" onClick={speech.stop}><X size={18} /></button>
      {chosen && !chosen.localService && <p className="small">This voice sends the article’s text to its maker to be spoken.</p>}
      {speech.error && <p className="error" role="alert">{speech.error}</p>}
    </section>
  );
}
