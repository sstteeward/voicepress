import { LANGUAGE_OPTIONS } from '../data/voices';
import { emotions } from '../utils/delivery';
import type { Delivery } from '../types/studio';
export function DeliveryFields<T extends Delivery & { language?: string }>({
  value,
  change,
  host = false,
}: {
  value: T;
  change: (v: T) => void;
  host?: boolean;
}) {
  return (
    <div className="vp grid gap-3">
      <div className={host ? 'grid grid-cols-2 gap-2' : ''}>
        {host && (
          <label>
            Language
            <select
              value={value.language ?? 'auto'}
              onChange={(e) => change({ ...value, language: e.target.value })}
            >
              {LANGUAGE_OPTIONS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Emotion · AI direction
          <select
            value={value.emotion ?? 'Neutral'}
            onChange={(e) => change({ ...value, emotion: e.target.value })}
          >
            {emotions.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <details>
        <summary>
          Local delivery · {value.speed ?? 1}× / {value.pitch ?? 0} st
        </summary>
        <div className="grid gap-2 pt-3">
          <label>
            Speed · {value.speed ?? 1}×
            <input
              type="range"
              min=".5"
              max="2"
              step=".05"
              value={value.speed ?? 1}
              onChange={(e) => change({ ...value, speed: +e.target.value })}
            />
          </label>
          <label>
            Pitch · {value.pitch ?? 0} semitones
            <input
              type="range"
              min="-6"
              max="6"
              value={value.pitch ?? 0}
              onChange={(e) => change({ ...value, pitch: +e.target.value })}
            />
          </label>
          <button onClick={() => change({ ...value, speed: 1, pitch: 0 })}>Reset delivery</button>
        </div>
      </details>
    </div>
  );
}
