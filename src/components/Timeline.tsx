import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Scissors, Trash2, Plus, Undo2, Redo2 } from 'lucide-react';
import type { ActiveAudioState } from '../types/studio';
import {
  defaults,
  keepSpeech,
  loadData,
  mixAudio,
  notify,
  put,
  report,
  saveData,
  split,
  type Clip,
  type Mix,
} from '../utils/production';
import { loadEpisodeAudio } from '../utils/episodeStore';
import { wav } from '../utils/delivery';
import { getWavDurationSeconds, triggerWavDownload } from '../utils/audioUtils';

const rate = 24000;
async function samples(key: string) {
  const blob = await loadEpisodeAudio(key);
  if (!blob) throw Error('Missing timeline asset. Reopen the source take.');
  const ctx = new OfflineAudioContext(1, 1, rate);
  const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
  if (buffer.numberOfChannels === 1) return buffer.getChannelData(0);
  const mono = new Float32Array(buffer.length);
  for (let i = 0; i < buffer.numberOfChannels; i++) {
    const channel = buffer.getChannelData(i);
    for (let j = 0; j < mono.length; j++) mono[j] += channel[j] / buffer.numberOfChannels;
  }
  return mono;
}
function Range({
  label,
  value,
  min = 0,
  max,
  step = 0.01,
  change,
}: {
  label: string;
  value: number;
  min?: number;
  max: number;
  step?: number;
  change: (v: number) => void;
}) {
  return (
    <label>
      {label} · {+value.toFixed(2)}
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        step={step}
        onChange={(e) => change(+e.target.value)}
      />
    </label>
  );
}
export function Timeline({
  audio,
  generate,
  save,
}: {
  audio: ActiveAudioState;
  generate: (text: string, role?: string) => Promise<Blob>;
  save: (blob: Blob, clips: Clip[], cross: number) => Promise<void>;
}) {
  const prefix = 'edit:' + audio.episodeId + ':' + (audio.takeId || 'legacy') + ':';
  const [mix, set] = useState<Mix>(defaults),
    [index, select] = useState(0),
    [busy, working] = useState(true);
  const [threshold, level] = useState(0.01),
    [minimum, time] = useState(0.6),
    [zoom, scale] = useState(1);
  const [point, seek] = useState(0),
    [preview, url] = useState(''),
    [rendered, render] = useState<Blob>();
  const [past, back] = useState<Mix[]>([]),
    [future, forward] = useState<Mix[]>([]);
  const [detected, detect] = useState<Clip[]>([]);
  const [wave, draw] = useState<number[]>([]);
  const player = useRef<HTMLAudioElement>(null);
  const writes = useRef(Promise.resolve());
  const clips = mix.clips,
    c = clips[index];
  useEffect(() => {
    let active = true;
    draw([]);
    if (c && !c.gap)
      void samples(c.key)
        .then((data) => {
          if (!active) return;
          const step = Math.max(1, Math.floor(((c.end - c.start) * rate) / 160));
          const peaks = Array.from({ length: 160 }, (_, i) => {
            let peak = 0;
            const from = Math.round(c.start * rate) + step * i;
            for (let n = from; n < Math.min(data.length, from + step); n++)
              peak = Math.max(peak, Math.abs(data[n]));
            return peak;
          });
          const max = Math.max(0.001, ...peaks);
          draw(peaks.map((p) => p / max));
        })
        .catch(report);
    return () => {
      active = false;
    };
  }, [c?.key, c?.start, c?.end]);
  async function run(fn: () => Promise<void>) {
    working(true);
    try {
      await fn();
    } catch (e) {
      report(e);
    } finally {
      working(false);
    }
  }
  useEffect(() => {
    void run(async () => {
      const saved = await loadData<Mix | null>(prefix + 'mix', null);
      if (saved) {
        set(saved);
        return;
      }
      const key = prefix + 'original';
      await put(key, audio.wavBlob);
      const end = await getWavDurationSeconds(audio.wavBlob);
      const cuts = await loadData<Clip[]>(prefix + 'cuts', []);
      const initial = {
        ...defaults,
        clips: cuts.length
          ? cuts.map((x) => ({ ...x, key }))
          : [
              {
                key,
                start: 0,
                end,
                gain: 1,
                text: audio.sourceSnapshot || audio.turnsSnapshot?.map((t) => t.text).join(' ') || '',
              },
            ],
      };
      await saveData(prefix + 'mix', initial);
      set(initial);
    });
  }, []);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  function update(next: Partial<Mix>, i = index, record = true) {
    if (record) {
      back([...past.slice(-39), mix]);
      forward([]);
    }
    const m = { ...mix, ...next };
    set(m);
    select(Math.max(0, Math.min(i, m.clips.length - 1)));
    detect([]);
    render(undefined);
    url('');
    writes.current = writes.current.then(() => saveData(prefix + 'mix', m)).catch(report);
  }
  function replace(...parts: Clip[]) {
    const list = [...clips];
    list.splice(index, 1, ...parts);
    update({ clips: list });
  }
  function move(i: number) {
    const list = [...clips];
    list.splice(index, 1);
    list.splice(i, 0, c);
    update({ clips: list }, i);
  }
  async function build(selection = false) {
    if (clips.reduce((s, x) => s + x.end - x.start, 0) > 3600)
      throw Error('Mix up to 60 minutes at a time.');
    const cache = new Map<string, Float32Array>();
    const tracks: Float32Array[] = [];
    for (const x of selection ? [c] : clips) {
      if (x.gap) {
        tracks.push(new Float32Array(Math.round((x.end - x.start) * rate)));
        continue;
      }
      if (!cache.has(x.key)) cache.set(x.key, await samples(x.key));
      tracks.push(cache.get(x.key)!.subarray(Math.round(x.start * rate), Math.round(x.end * rate)));
    }
    const data = mixAudio(
      selection ? { ...defaults, clips: [c] } : mix,
      tracks,
      rate,
      !selection && mix.bed ? await samples(mix.bed) : undefined,
    );
    const blob = new Blob([wav(data, rate).slice().buffer], { type: 'audio/wav' });
    url(URL.createObjectURL(blob));
    render(selection ? undefined : blob);
  }
  return (
    <fieldset
      onKeyDown={(e) => {
        if (
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.ctrlKey ||
          e.metaKey ||
          busy ||
          !c
        )
          return;
        if (e.key === 'Delete' && clips.length > 1) replace();
        if (e.key.toLowerCase() === 's')
          replace(...split(c, point > c.start && point < c.end ? point : (c.start + c.end) / 2));
      }}
      disabled={busy}
      className="vp grid min-w-0 gap-4"
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          disabled={!past.length}
          onClick={() => {
            forward([mix, ...future]);
            back(past.slice(0, -1));
            update(past.at(-1)!, 0, false);
          }}
        >
          <Undo2 size={15} />
          Undo
        </button>
        <button
          disabled={!future.length}
          onClick={() => {
            back([...past, mix]);
            forward(future.slice(1));
            update(future[0], 0, false);
          }}
        >
          <Redo2 size={15} />
          Redo
        </button>
        <button onClick={() => scale(Math.min(12, zoom + 1))}>Zoom +</button>
        <button onClick={() => scale(Math.max(1, zoom - 1))}>−</button>
      </div>
      <div className="flex gap-1 overflow-x-auto rounded-xl bg-canvas p-2">
        {clips.map((x, i) => (
          <button
            key={i}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-voicepress', String(i));
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const source = e.dataTransfer.getData('application/x-voicepress');
              if (!source) return;
              const list = [...clips];
              const [dragged] = list.splice(+source, 1);
              if (!dragged) return;
              list.splice(i, 0, dragged);
              update({ clips: list }, i);
            }}
            style={{ minWidth: Math.max(86, Math.min(1500, (x.end - x.start) * 15 * zoom)) }}
            aria-pressed={index === i}
            onClick={() => {
              select(i);
              seek((x.start + x.end) / 2);
              detect([]);
            }}
          >
            {x.gap ? 'Pause' : (x.role || 'Clip') + ' ' + (i + 1)} · {(x.end - x.start).toFixed(2)}s
          </button>
        ))}
      </div>
      {c && (
        <>
          <div
            aria-hidden="true"
            className="relative flex h-16 cursor-crosshair touch-none items-center gap-px overflow-hidden rounded-xl bg-canvas"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const box = e.currentTarget.getBoundingClientRect();
              seek(c.start + ((c.end - c.start) * (e.clientX - box.left)) / box.width);
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const box = e.currentTarget.getBoundingClientRect();
              seek(c.start + ((c.end - c.start) * (e.clientX - box.left)) / box.width);
            }}
          >
            {wave.map((p, i) => (
              <span
                className="flex-1 rounded bg-ink-muted"
                key={i}
                style={{ height: 3 + p * 90 + '%' }}
              />
            ))}
            <span
              className="absolute inset-y-0 w-0.5 bg-accent"
              style={{
                left:
                  (point > c.start && point < c.end ? (point - c.start) / (c.end - c.start) : 0.5) *
                    100 +
                  '%',
              }}
            />
          </div>
          <Range
            label="Cut position (source seconds)"
            min={c.start}
            max={c.end}
            value={point > c.start && point < c.end ? point : (c.start + c.end) / 2}
            change={seek}
          />
          <div className="flex flex-wrap gap-2">
            <button onClick={() => run(() => build(true))}>Listen to clip</button>
            {['Trim left', 'Split', 'Trim right'].map((label, i) => (
              <button
                key={label}
                onClick={() => {
                  const halves = split(
                    c,
                    point > c.start && point < c.end ? point : (c.start + c.end) / 2,
                  );
                  replace(...(i === 1 ? halves : [halves[i === 0 ? 1 : 0]]));
                  seek(0);
                }}
              >
                {i === 1 && <Scissors size={14} />}
                {label}
              </button>
            ))}
            <button aria-label="Move left" disabled={!index} onClick={() => move(index - 1)}>
              <ArrowLeft size={15} />
            </button>
            <button
              aria-label="Move right"
              disabled={index === clips.length - 1}
              onClick={() => move(index + 1)}
            >
              <ArrowRight size={15} />
            </button>
            <button onClick={() => replace(c, c)}>Duplicate</button>
            <button
              onClick={() => replace(c, { key: '', start: 0, end: 1, gain: 1, gap: true, text: '' })}
            >
              <Plus size={14} />
              1s pause
            </button>
            <button aria-label="Delete clip" disabled={clips.length === 1} onClick={() => replace()}>
              <Trash2 size={15} />
            </button>
          </div>
          {!c.gap && (
            <>
              <Range
                label="Clip gain"
                value={c.gain}
                max={2}
                change={(gain) => replace({ ...c, gain })}
              />
              <details>
                <summary>Regenerate selected speech</summary>
                <p className="my-2">
                  Split around the sentence first. Check the words and listen before replacing this clip.
                  Text boundaries on continuous recordings are estimates.
                </p>
                {audio.mode === 'podcast' && (
                  <label>
                    Speaker
                    <select
                      value={c.role ?? 'A'}
                      onChange={(e) => replace({ ...c, role: e.target.value })}
                    >
                      {audio.hostsSnapshot?.map((h) => (
                        <option key={h.role} value={h.role}>
                          {h.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <textarea
                  rows={3}
                  aria-label="Replacement sentence"
                  value={c.text}
                  onChange={(e) => replace({ ...c, text: e.target.value })}
                />
                <button
                  disabled={!c.text.trim()}
                  onClick={() =>
                    run(async () => {
                      const blob = await generate(c.text, c.role),
                        key = prefix + crypto.randomUUID();
                      await put(key, blob);
                      replace({ ...c, key, start: 0, end: await getWavDurationSeconds(blob) });
                      notify('Clip replaced. Undo keeps the original.');
                    })
                  }
                >
                  Regenerate clip with Gemini
                </button>
              </details>
              <details>
                <summary>Remove silence</summary>
                <Range
                  label="Threshold"
                  value={threshold}
                  min={0.001}
                  max={0.08}
                  step={0.001}
                  change={(v) => {
                    level(v);
                    detect([]);
                  }}
                />
                <Range
                  label="Minimum pause (s)"
                  value={minimum}
                  min={0.2}
                  max={3}
                  change={(v) => {
                    time(v);
                    detect([]);
                  }}
                />
                <button
                  onClick={() =>
                    run(async () => {
                      const ranges = keepSpeech(
                        (await samples(c.key)).subarray(
                          Math.round(c.start * rate),
                          Math.round(c.end * rate),
                        ),
                        rate,
                        threshold,
                        minimum,
                      );
                      const words = c.text.split(/\s+/);
                      let consumed = 0;
                      const duration = ranges.reduce((s, [a, b]) => s + b - a, 0);
                      const parts = ranges.map(([a, b]) => {
                        const from = Math.round((words.length * consumed) / duration);
                        consumed += b - a;
                        return {
                          ...c,
                          start: c.start + a,
                          end: Math.min(c.end, c.start + b),
                          text: words
                            .slice(from, Math.round((words.length * consumed) / duration))
                            .join(' '),
                        };
                      });
                      if (!parts.length || duration >= c.end - c.start - 0.01)
                        notify('No removable gaps found.');
                      else detect(parts);
                    })
                  }
                >
                  Analyze clip
                </button>
                {!!detected.length && (
                  <button onClick={() => replace(...detected)}>
                    Keep {detected.length} regions · remove{' '}
                    {(c.end - c.start - detected.reduce((s, x) => s + x.end - x.start, 0)).toFixed(2)}s
                  </button>
                )}
                <p>Check intentional pauses before applying. Separate pause clips are preserved.</p>
              </details>
            </>
          )}
        </>
      )}
      <details>
        <summary>Music, levels & transitions {mix.name && '· ' + mix.name}</summary>
        <label>
          Background music
          <input
            type="file"
            accept="audio/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file)
                void run(async () => {
                  if (file.size > 50 * 1024 * 1024) throw Error('Choose music under 50 MB.');
                  const key = prefix + crypto.randomUUID();
                  await put(key, file);
                  await samples(key);
                  update({ bed: key, name: file.name });
                });
            }}
          />
        </label>
        {mix.bed && (
          <div className="flex flex-wrap gap-3">
            <button onClick={() => update({ bed: undefined, name: undefined })}>Remove music</button>
            <button aria-pressed={mix.loop} onClick={() => update({ loop: !mix.loop })}>
              Loop
            </button>
            <button aria-pressed={mix.duck} onClick={() => update({ duck: !mix.duck })}>
              Auto duck
            </button>
          </div>
        )}
        <div className="grid gap-3 py-3 sm:grid-cols-2">
          {(
            [
              ['voice', 'Voice', 2],
              ['music', 'Music', 1],
              ['offset', 'Music start in file (s)', 120],
              ['fadeIn', 'Fade in (s)', 10],
              ['fadeOut', 'Fade out (s)', 10],
              ['cross', 'Crossfade (s)', 2],
            ] as const
          ).map(([k, label, max]) => (
            <Range key={k} label={label} value={mix[k]} max={max} change={(v) => update({ [k]: v })} />
          ))}
        </div>
      </details>
      {preview && <audio ref={player} className="w-full" controls src={preview} />}
      <div className="flex flex-wrap gap-2">
        <button className="primary" onClick={() => run(() => build())}>
          {busy ? 'Processing…' : 'Preview mix'}
        </button>
        {rendered && (
          <>
            <button onClick={() => triggerWavDownload(rendered, 'Voicepress mix.wav')}>
              Download WAV
            </button>
            <button onClick={() => run(() => save(rendered, clips, mix.cross))}>
              Save mix as new take
            </button>
          </>
        )}
      </div>
      <p>Edits save to this take. Save a new take for MP3 and caption exports.</p>
    </fieldset>
  );
}
