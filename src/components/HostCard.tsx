import {DeliveryFields} from './DeliveryFields';
import { useState } from 'react';
import type { GeminiVoice, HostConfig } from '../types/studio';
import { VOICE_PROFILES, VOICE_STYLE_PRESETS } from '../data/voices';

interface HostCardProps {
  host: HostConfig;
  label: string;
  onChange: (updated: HostConfig) => void;
}

export function HostCard({ host, label, onChange }: HostCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const accentText = host.role === 'A' ? 'text-[#C43A28]' : 'text-[#244F7A]';
  const ringTone = host.role === 'A' ? 'bg-[#C43A28]' : 'bg-[#244F7A]';

  const handlePresetChange = (presetId: string) => {
    const preset = VOICE_STYLE_PRESETS.find((p) => p.id === presetId);
    onChange({
      ...host,
      stylePresetId: presetId,
      stylePrompt: preset && presetId !== 'custom' ? preset.prompt : host.stylePrompt,
    });
  };

  return (
    <section
      aria-label={`${label} voice configuration`}
      className="space-y-3 py-3.5 first:pt-0.5 last:pb-1"
    >
      <div className="flex items-center gap-3">
        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#DFE3E8] bg-[#EEF0F3]">
          {!imgFailed && host.avatarUrl ? (
            <img
              src={host.avatarUrl}
              alt={`Portrait of ${host.name || label}`}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className={`flex h-full w-full items-center justify-center text-sm font-semibold text-white ${ringTone}`}
            >
              {(host.name || label).slice(0, 1).toUpperCase()}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#68707A]">
            <span className={accentText}>{label}</span>
            <span aria-hidden="true">·</span>
            <span>{host.voice}</span>
          </div>
          <label className="sr-only" htmlFor={`host-name-${host.role}`}>
            {label} name
          </label>
          <input
            id={`host-name-${host.role}`}
            type="text"
            value={host.name}
            maxLength={32}
            onChange={(e) => onChange({ ...host, name: e.target.value })}
            placeholder={host.role === 'A' ? 'Maya' : 'Devon'}
            className="-ml-1 w-full rounded-md border border-transparent bg-transparent px-1 py-0 text-[15px] font-semibold text-[#111315] transition-colors hover:border-[#DFE3E8] focus:border-[#C43A28] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-[124px_minmax(0,1fr)] gap-2.5">
        <div>
          <label
            htmlFor={`host-voice-${host.role}`}
            className="mb-1 block text-[11px] font-medium text-[#4A515A]"
          >
            Voice
          </label>
          <select
            id={`host-voice-${host.role}`}
            value={host.voice}
            onChange={(e) =>
              onChange({ ...host, voice: e.target.value as GeminiVoice })
            }
            className="w-full rounded-lg border border-[#D4D9DF] bg-white px-2.5 py-1.5 text-[13px] text-[#111315] transition-colors hover:border-[#9CA3AF] focus:border-[#C43A28] focus:outline-none"
          >
            {VOICE_PROFILES.map((voice) => (
              <option key={voice.id} value={voice.id}>
                {voice.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor={`host-style-preset-${host.role}`}
            className="mb-1 block text-[11px] font-medium text-[#4A515A]"
          >
            Style preset
          </label>
          <select
            id={`host-style-preset-${host.role}`}
            value={host.stylePresetId}
            onChange={(e) => handlePresetChange(e.target.value)}
            className="w-full rounded-lg border border-[#D4D9DF] bg-white px-2.5 py-1.5 text-[13px] text-[#111315] transition-colors hover:border-[#9CA3AF] focus:border-[#C43A28] focus:outline-none"
          >
            {VOICE_STYLE_PRESETS.filter((p) => p.bestFor !== 'narrator').map(
              (preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              )
            )}
          </select>
        </div>
      </div>

      <div>
        <label
          htmlFor={`host-style-prompt-${host.role}`}
          className="mb-1 block text-[11px] font-medium text-[#4A515A]"
        >
          Delivery direction
        </label>
        <textarea
          id={`host-style-prompt-${host.role}`}
          rows={2}
          maxLength={260}
          value={host.stylePrompt}
          onChange={(e) =>
            onChange({
              ...host,
              stylePresetId: 'custom',
              stylePrompt: e.target.value,
            })
          }
          placeholder="Describe pacing, warmth, and character tone..."
          className="w-full resize-none rounded-lg border border-[#D4D9DF] bg-white px-2.5 py-1.5 text-[12.5px] leading-snug text-[#111315] placeholder:text-[#8A929B] transition-colors hover:border-[#9CA3AF] focus:border-[#C43A28] focus:outline-none"
        />
      </div>
      <DeliveryFields host value={host} change={onChange}/>
    </section>
  );
}
