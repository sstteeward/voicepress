import { useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import type { GeminiVoice } from '../types/studio';
import { VOCAL_CUES, VOICE_PROFILES } from '../data/voices';

interface VoiceGuideProps {
  onPreviewVoice: (voice: GeminiVoice, sampleLine: string, style: string) => Promise<void>;
  onAssignVoice: (target: 'A' | 'B' | 'narrator', voice: GeminiVoice, style: string) => void;
  previewError: string | null;
}

export function VoiceGuide({
  onPreviewVoice,
  onAssignVoice,
  previewError,
}: VoiceGuideProps) {
  const [previewingVoice, setPreviewingVoice] = useState<GeminiVoice | null>(null);

  const handlePreview = async (voice: GeminiVoice, sampleLine: string, style: string) => {
    setPreviewingVoice(voice);
    try {
      await onPreviewVoice(voice, sampleLine, style);
    } finally {
      setPreviewingVoice(null);
    }
  };

  return (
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
        {VOICE_PROFILES.map((voice) => {
          const isLoading = previewingVoice === voice.id;
          return (
            <article
              key={voice.id}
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
              </div>
            </article>
          );
        })}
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
      </section>
    </main>
  );
}
