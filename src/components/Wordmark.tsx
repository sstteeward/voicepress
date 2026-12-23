import { AudioLines } from 'lucide-react';

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5 text-left">
      <AudioLines aria-hidden="true" className="size-7 shrink-0 text-accent" />
      <span>
        <span className="block font-display text-xl leading-6 font-semibold tracking-tight text-ink">
          Voicepress
        </span>
        <span className={`text-xs leading-5 font-medium text-ink-secondary ${compact ? 'hidden md:block' : 'block'}`}>
          Text to Speech &amp; Dialogue Studio
        </span>
      </span>
    </span>
  );
}
