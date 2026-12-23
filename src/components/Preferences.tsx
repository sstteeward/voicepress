import { useEffect, useState } from 'react';
import { Settings2 } from 'lucide-react';
import { Sheet } from './Sheet';
import { usage, price } from '../utils/usage';

const steps = [
  [
    'Start a script',
    'Type in Studio, import a document or choose a template. Try opening AI tools & templates.',
  ],
  [
    'Choose your cast',
    'In Voice settings, choose a voice and language. In Dialogue, use Add speaker to expand the cast.',
  ],
  [
    'Shape the performance',
    'Emotion guides Gemini. Speed and pitch are local processing applied to new renders.',
  ],
  [
    'Generate and listen',
    'Generate sends the script to Gemini. Generate separate clips sends one request per sentence or turn and records the timing.',
  ],
  [
    'Edit and export',
    'Open Timeline on the active recording, preview your changes, then save a new take and export from the player.',
  ],
];
export function Preferences() {
  const [open, set] = useState(false),
    [step, tour] = useState(-1),
    [theme, choose] = useState(() => localStorage.getItem('voicepress.theme') || 'light');
  const [message, say] = useState('');
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme:dark)');
    const sync = () =>
      (document.documentElement.dataset.theme =
        theme === 'system' ? (media.matches ? 'dark' : 'light') : theme);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [theme]);
  useEffect(() => {
    let timer = 0;
    function receive(e: Event) {
      if (document.querySelector('dialog[open]')) return;
      say((e as CustomEvent).detail);
      clearTimeout(timer);
      timer = window.setTimeout(() => say(''), 4500);
    }
    function help(e: KeyboardEvent) {
      if (
        e.key === '?' &&
        !document.querySelector('dialog[open]') &&
        !(e.target as Element).closest('input,textarea,select,[contenteditable]')
      )
        set(true);
    }
    window.addEventListener('vp-message', receive);
    window.addEventListener('keydown', help);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('vp-message', receive);
      window.removeEventListener('keydown', help);
    };
  }, []);
  const [period, setPeriod] = useState('All');
  const now = new Date();
  const rows = open
    ? usage().filter(
        (x) =>
          period === 'All' ||
          x.at >=
            new Date(
              now.getFullYear(),
              now.getMonth(),
              period === 'Today' ? now.getDate() : 1,
            ).getTime(),
      )
    : [];
  return (
    <>
      <button
        aria-label="Studio settings"
        className="grid size-10 shrink-0 place-items-center rounded-lg text-ink-secondary hover:bg-canvas"
        onClick={() => set(true)}
      >
        <Settings2 size={19} />
      </button>
      {message && (
        <div
          className="fixed bottom-24 left-1/2 z-50 w-max max-w-[90vw] -translate-x-1/2 rounded-xl bg-ink px-4 py-3 text-sm text-surface shadow-lg"
          role="status"
        >
          {message}
        </div>
      )}
      {open && (
        <Sheet title="Studio settings" close={() => set(false)}>
          <div className="grid gap-4">
            <div className="flex flex-wrap items-center gap-2">
              Theme{' '}
              {['light', 'dark', 'system'].map((t) => (
                <button
                  className="capitalize"
                  aria-pressed={t === theme}
                  key={t}
                  onClick={() => {
                    choose(t);
                    localStorage.setItem('voicepress.theme', t);
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                set(false);
                tour(0);
              }}
            >
              Start studio tour
            </button>
            <details>
              <summary>Keyboard shortcuts</summary>
              <p>
                Ctrl or ⌘ + S saves. Ctrl or ⌘ + Enter generates after confirmation. Ctrl or ⌘ + Z
                undoes. Add Shift to redo. Space plays or pauses outside controls. Esc exits focus mode.
                ? opens settings.
              </p>
            </details>
            <details>
              <summary>API usage · {rows.length} requests</summary>
              <div className="mb-3 flex gap-2">
                {['Today', 'This month', 'All'].map((p) => (
                  <button key={p} aria-pressed={period === p} onClick={() => setPeriod(p)}>
                    {p}
                  </button>
                ))}
              </div>
              <p>
                From the last 500 requests in this browser · {rows.reduce((s, x) => s + x.attempts, 0)}{' '}
                attempts · {rows.filter((x) => x.status === 429).length} quota errors
              </p>
              <h3 className="my-2 font-display text-2xl text-ink">
                ${rows.reduce((s, x) => s + price(x), 0).toFixed(4)} estimated
              </h3>
              <p>
                Standard paid rates for measured tokens. Free allowances and unreported costs are
                excluded.
              </p>
              {!rows.length && <p className="mt-3">No Gemini requests recorded yet.</p>}
              {rows.map((x, i) => (
                <div key={i} className="mt-3 border-t border-line pt-2">
                  <strong>{x.model}</strong> · {x.path} ·{' '}
                  {x.status === 429 ? 'Quota exceeded' : x.status || 'Interrupted'}
                  <br />
                  {new Date(x.at).toLocaleString()} ·{' '}
                  {x.measured ? '$' + price(x).toFixed(5) : 'Usage unavailable'}
                </div>
              ))}
            </details>
          </div>
        </Sheet>
      )}
      {step >= 0 && (
        <div
          role="region"
          aria-label="Studio tour"
          className="vp fixed right-4 bottom-24 z-50 grid w-80 max-w-[90vw] gap-3 rounded-2xl border border-line bg-surface p-5 shadow-xl"
        >
          <strong aria-live="polite">
            {step + 1} / 5 · {steps[step][0]}
          </strong>
          <p>{steps[step][1]}</p>
          <div className="flex gap-2">
            <button onClick={() => tour(-1)}>Skip</button>
            <button disabled={!step} onClick={() => tour(step - 1)}>
              Back
            </button>
            <button className="primary" onClick={() => tour(step === 4 ? -1 : step + 1)}>
              {step === 4 ? 'Finish' : 'Next'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
