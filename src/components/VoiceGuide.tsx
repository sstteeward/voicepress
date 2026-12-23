import { useEffect, useState } from 'react';
import { AudioLines, BookOpen, Check, Loader2, Play } from 'lucide-react';
import type { GeminiVoice } from '../types/studio';
import { VOCAL_CUES, VOICE_PROFILES } from '../data/voices';

const roles = [
  { id: 'narrator', label: 'Speech' },
  { id: 'A', label: 'Host A' },
  { id: 'B', label: 'Host B' },
] as const;

interface VoiceGuideProps {
  assignedVoices: Record<(typeof roles)[number]['id'], GeminiVoice>;
  onPreviewVoice: (voice: GeminiVoice, sampleLine: string, style: string) => Promise<void>;
  onAssignVoice: (target: 'A' | 'B' | 'narrator', voice: GeminiVoice, style: string) => void;
  previewError: string | null;
}

export function VoiceGuide({
  assignedVoices,
  onPreviewVoice,
  onAssignVoice,
  previewError,
}: VoiceGuideProps) {
  const [previewingVoice, setPreviewingVoice] = useState<GeminiVoice | null>(null);
  const [lastPreview, setLastPreview] = useState<GeminiVoice | null>(null);

  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id.startsWith('voice-')) return;
    const heading = document.getElementById(id);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start' });
  }, []);

  const handlePreview = async (voice: GeminiVoice, sampleLine: string, style: string) => {
    setLastPreview(voice);
    setPreviewingVoice(voice);
    try {
      await onPreviewVoice(voice, sampleLine, style);
    } finally {
      setPreviewingVoice(null);
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8 2xl:max-w-[1440px]">
      <div className="mb-5">
        <h1 className="font-display text-[clamp(1.75rem,2.5vw,2.125rem)] leading-tight font-semibold tracking-tight text-ink">
          Voice Guide
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
          Preview a voice, then choose its role in Studio. Checkmarks show your current voices.
        </p>
      </div>

      <section
        aria-label="Studio voices"
        className="grid gap-4 sm:grid-cols-2 lg:gap-5 xl:grid-cols-3"
      >
        {VOICE_PROFILES.map((voice) => {
          const isLoading = previewingVoice === voice.id;
          return (
            <article
              key={voice.id}
              aria-labelledby={`voice-${voice.id}`}
              className="flex min-w-0 flex-col rounded-2xl border border-line bg-surface p-4 shadow-xs lg:p-5"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-canvas text-accent">
                  <AudioLines aria-hidden="true" className="size-5" />
                </span>
                <h2 id={`voice-${voice.id}`} tabIndex={-1} className="scroll-mt-36 font-display text-2xl font-semibold tracking-tight text-ink target:text-accent">
                  {voice.name}
                </h2>
                <button
                  type="button"
                  aria-label={isLoading ? `Generating ${voice.name} preview` : `Preview ${voice.name}`}
                  disabled={previewingVoice !== null}
                  onClick={() => handlePreview(voice.id, voice.sampleLine, voice.recommendedStyle)}
                  className="ml-auto inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-accent px-3 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-wait disabled:opacity-60"
                >
                  {isLoading ? (
                    <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                  ) : (
                    <Play aria-hidden="true" className="size-3.5 fill-current" />
                  )}
                  {isLoading ? 'Loading' : 'Preview'}
                </button>
              </div>

              {lastPreview === voice.id && previewError && (
                <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm wrap-anywhere text-accent-hover">
                  {previewError}
                </p>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-secondary">
                <span className="font-semibold text-ink">{voice.temperament}</span>
                <span>{voice.register}</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{voice.description}</p>
              <p className="mt-2 mb-4 text-xs leading-5 text-ink-secondary">
                <span className="mr-2 font-semibold text-ink">Best for</span>{voice.bestFor}
              </p>

              <blockquote className="mt-auto rounded-xl bg-canvas px-4 py-3 font-display text-[15px] leading-6 text-ink-secondary">
                &ldquo;{voice.sampleLine}&rdquo;
              </blockquote>

              <div
                role="group"
                aria-label={`Use ${voice.name} in Studio`}
                className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4"
              >
                {roles.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    aria-label={`Use ${voice.name} for ${label}`}
                    data-assigned={assignedVoices[id] === voice.id}
                    aria-description={assignedVoices[id] === voice.id ? 'Currently assigned' : undefined}
                    onClick={() => onAssignVoice(id, voice.id, voice.recommendedStyle)}
                    className="inline-flex min-h-10 items-center justify-center gap-1 rounded-lg border border-line bg-canvas text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent data-[assigned=true]:border-accent/30 data-[assigned=true]:bg-accent/5 data-[assigned=true]:text-accent min-[370px]:text-[13px]"
                  >
                    {assignedVoices[id] === voice.id && <Check aria-hidden="true" className="size-3.5" />}
                    {label}
                  </button>
                ))}
              </div>
            </article>
          );
        })}

        <section aria-labelledby="cue-guide-heading" className="rounded-2xl border border-line bg-surface p-4 shadow-xs lg:p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-canvas text-accent">
              <BookOpen aria-hidden="true" className="size-5" />
            </span>
            <h2 id="cue-guide-heading" className="font-display text-2xl font-semibold tracking-tight text-ink">
              Expressive cues
            </h2>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
            Add these cues to dialogue or expressive speech to guide pacing and reactions.
          </p>
          <dl className="mt-3 divide-y divide-line">
            {VOCAL_CUES.map((cue) => (
              <div key={cue.token} className="py-2.5 last:pb-0">
                <dt className="text-[13px] font-semibold text-ink">
                  <code className="float-right ml-2 rounded-md border border-line bg-canvas px-2 py-1 font-mono text-xs font-medium text-accent">
                    {cue.token}
                  </code>
                  {cue.label}
                </dt>
                <dd className="mt-0.5 text-xs leading-4 text-ink-secondary">{cue.note}</dd>
              </div>
            ))}
          </dl>
        </section>
      </section>
    </main>
  );
}
