<<<<<<< HEAD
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
=======
import { useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import type { GeminiVoice } from '../types/studio';
import { VOCAL_CUES, VOICE_PROFILES } from '../data/voices';

interface VoiceGuideProps {
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
  onPreviewVoice: (voice: GeminiVoice, sampleLine: string, style: string) => Promise<void>;
  onAssignVoice: (target: 'A' | 'B' | 'narrator', voice: GeminiVoice, style: string) => void;
  previewError: string | null;
}

export function VoiceGuide({
<<<<<<< HEAD
  assignedVoices,
=======
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
  onPreviewVoice,
  onAssignVoice,
  previewError,
}: VoiceGuideProps) {
  const [previewingVoice, setPreviewingVoice] = useState<GeminiVoice | null>(null);
<<<<<<< HEAD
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
=======

  const handlePreview = async (voice: GeminiVoice, sampleLine: string, style: string) => {
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
    setPreviewingVoice(voice);
    try {
      await onPreviewVoice(voice, sampleLine, style);
    } finally {
      setPreviewingVoice(null);
    }
  };

  return (
<<<<<<< HEAD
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
=======
    <main className="mx-auto w-full max-w-[1040px] px-4 pt-8 pb-8 sm:px-6 sm:pt-10 lg:px-8 2xl:max-w-[1200px]">
      <div className="border-b border-[#DFE3E8] pb-7">
        <h1 className="font-display text-[clamp(1.85rem,3vw,2.5rem)] leading-[1.1] font-semibold tracking-tight text-[#111315]">
          Voice Guide
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4A515A]">
          Audition the five studio voices for text-to-speech generation and two-host dialogue, then assign them straight into your current draft.
        </p>
      </div>

      {previewError && (
        <div
          role="alert"
          className="mt-6 rounded-lg border border-[#F2C6C0] bg-[#FDF2F0] px-4 py-3 text-sm text-[#8F2416]"
        >
          {previewError}
        </div>
      )}

      <section aria-label="Studio voices" className="divide-y divide-[#DFE3E8]">
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
        {VOICE_PROFILES.map((voice) => {
          const isLoading = previewingVoice === voice.id;
          return (
            <article
              key={voice.id}
<<<<<<< HEAD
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
=======
              className="grid gap-5 py-7 md:grid-cols-[180px_1fr_auto] md:items-start"
            >
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#111315]">
                  {voice.name}
                </h2>
                <p className="mt-1 text-xs font-medium text-[#4A515A]">
                  {voice.temperament}
                </p>
                <p className="mt-0.5 text-xs text-[#68707A]">{voice.register}</p>
              </div>

              <div className="space-y-2.5">
                <p className="text-sm leading-relaxed text-[#2C3137]">
                  {voice.description}
                </p>
                <p className="text-xs text-[#68707A]">
                  Best for: <span className="text-[#4A515A]">{voice.bestFor}</span>
                </p>
                <blockquote className="text-[13px] italic leading-relaxed text-[#4A515A]">
                  “{voice.sampleLine}”
                </blockquote>
              </div>

              <div className="flex flex-wrap items-center gap-2 md:flex-col md:items-stretch">
                <button
                  type="button"
                  disabled={previewingVoice !== null}
                  onClick={() =>
                    handlePreview(voice.id, voice.sampleLine, voice.recommendedStyle)
                  }
                  className="flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#111315] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C43A28] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Preview Voice
                    </>
                  )}
                </button>

                <div className="flex w-full items-center gap-1.5 md:w-auto">
                  <button
                    type="button"
                    onClick={() =>
                      onAssignVoice('narrator', voice.id, voice.recommendedStyle)
                    }
                    className="min-h-[40px] flex-1 whitespace-nowrap rounded-lg border border-[#C43A28]/40 bg-[#FDF4F2] px-2.5 py-1.5 text-xs font-semibold text-[#C43A28] transition-colors hover:border-[#C43A28] hover:bg-[#C43A28] hover:text-white sm:min-h-0"
                  >
                    Speech
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onAssignVoice('A', voice.id, voice.recommendedStyle)
                    }
                    className="min-h-[40px] flex-1 whitespace-nowrap rounded-lg border border-[#D4D9DF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111315] transition-colors hover:border-[#C43A28] hover:text-[#C43A28] sm:min-h-0"
                  >
                    Host A
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onAssignVoice('B', voice.id, voice.recommendedStyle)
                    }
                    className="min-h-[40px] flex-1 whitespace-nowrap rounded-lg border border-[#D4D9DF] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111315] transition-colors hover:border-[#244F7A] hover:text-[#244F7A] sm:min-h-0"
                  >
                    Host B
                  </button>
                </div>
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
              </div>
            </article>
          );
        })}
<<<<<<< HEAD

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
=======
      </section>

      <section
        aria-labelledby="cue-guide-heading"
        className="mt-12 border-t border-[#DFE3E8] pt-10"
      >
        <h2
          id="cue-guide-heading"
          className="font-display text-2xl font-semibold text-[#111315]"
        >
          Expressive Dialogue Cues
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-[#4A515A]">
          When using two-host dialogue mode or expressive speech, drop these inline tokens inside any turn for natural pacing and reactions.
        </p>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#DFE3E8] text-xs font-medium text-[#68707A]">
                <th className="py-2.5 pr-4">Cue</th>
                <th className="py-2.5 pr-4">Token</th>
                <th className="py-2.5">Effect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAEDF0]">
              {VOCAL_CUES.map((cue) => (
                <tr key={cue.token}>
                  <td className="py-3 pr-4 font-medium text-[#111315]">
                    {cue.label}
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs text-[#C43A28]">
                    {cue.token}
                  </td>
                  <td className="py-3 text-[#4A515A]">{cue.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
      </section>
    </main>
  );
}
