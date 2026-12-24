import { FONTS, LIMITS, THEMES } from '../core/schema';
import { useSettings } from '../ui/settings';

const THEME_NAMES = { system: 'Match computer', light: 'Light', sepia: 'Sepia', dark: 'Dark' };

function Slider({ label, name, show }: { label: string; name: 'size' | 'spacing' | 'width'; show: (n: number) => string }) {
  const [settings, set] = useSettings();
  return (
    <label className="slider">
      <span>{label}</span>
      <input type="range" {...LIMITS[name]} value={settings[name]} aria-valuetext={show(settings[name])} onChange={(e) => set({ [name]: Number(e.target.value) })} />
      <output>{show(settings[name])}</output>
    </label>
  );
}

export function AppearancePanel() {
  const [settings, set] = useSettings();
  return (
    <div className="stack">
      <fieldset>
        <legend>Theme</legend>
        <div className="themes">
          {THEMES.map((t) => (
            <label key={t} className="choice"><input type="radio" name="theme" checked={settings.theme === t} onChange={() => set({ theme: t })} /><span>{THEME_NAMES[t]}</span></label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Typeface</legend>
        {(Object.keys(FONTS) as (keyof typeof FONTS)[]).map((f) => (
          <label key={f} className={`choice font-${f}`}><input type="radio" name="font" checked={settings.font === f} onChange={() => set({ font: f })} /><span>{FONTS[f]}</span></label>
        ))}
      </fieldset>
      <Slider label="Text size" name="size" show={(n) => `${n} px`} />
      <Slider label="Line spacing" name="spacing" show={(n) => n.toFixed(1)} />
      <Slider label="Line length" name="width" show={(n) => `${n} characters`} />
      <label className="row"><input type="checkbox" checked={settings.images} onChange={(e) => set({ images: e.target.checked })} />Show pictures</label>
      <p className="muted small">Pictures are loaded from the original website.</p>
      <label className="row"><input type="checkbox" checked={settings.shortcuts} onChange={(e) => set({ shortcuts: e.target.checked })} />Single-key shortcuts</label>
    </div>
  );
}
