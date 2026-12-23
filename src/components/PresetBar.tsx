import { useState } from 'react';
import { BookmarkPlus, Check, Trash2 } from 'lucide-react';

interface PresetOption {
  id: string;
  name: string;
  meta: string;
}

interface PresetBarProps {
  label: string;
  placeholder: string;
  presets: PresetOption[];
  onApply: (id: string) => void;
  onSave: (name: string) => void;
  onDelete: (id: string) => void;
}

export function PresetBar({
  label,
  placeholder,
  presets,
  onApply,
  onSave,
  onDelete,
}: PresetBarProps) {
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [flashId, setFlashId] = useState<string | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave(trimmed);
    setName('');
    setSaving(false);
  };

  return (
    <div className="space-y-2 border-t border-[#EAEDF0] pt-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-[#4A515A]">
          {label}
        </span>
        {!saving && (
          <button
            type="button"
            onClick={() => setSaving(true)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C43A28] hover:underline"
          >
            <BookmarkPlus className="h-3 w-3" />
            Save current
          </button>
        )}
      </div>

      {saving && (
        <form onSubmit={handleSave} className="flex gap-1.5">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={placeholder}
            aria-label={`Name for ${label.toLowerCase()}`}
            autoFocus
            className="min-w-0 flex-1 rounded-md border border-[#D4D9DF] bg-white px-2.5 py-1 text-xs text-[#111315] placeholder:text-[#8A929B] focus:border-[#C43A28] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!name.trim()}
            className="shrink-0 rounded-md bg-[#111315] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#C43A28] disabled:opacity-40"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => {
              setSaving(false);
              setName('');
            }}
            className="shrink-0 rounded-md border border-[#DFE3E8] px-2 py-1 text-xs text-[#68707A] hover:text-[#111315]"
          >
            Cancel
          </button>
        </form>
      )}

      {presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <div
              key={p.id}
              className="group inline-flex max-w-full items-center rounded-md border border-[#DFE3E8] bg-[#FAFBFD] text-[11px] transition-colors hover:border-[#111315]"
            >
              <button
                type="button"
                title={p.meta}
                onClick={() => {
                  onApply(p.id);
                  setFlashId(p.id);
                  window.setTimeout(() => setFlashId(null), 900);
                }}
                className="inline-flex min-w-0 items-center gap-1 px-2 py-1 font-medium text-[#111315]"
              >
                {flashId === p.id && <Check className="h-3 w-3 text-[#16794B]" />}
                <span className="truncate">{p.name}</span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(p.id)}
                aria-label={`Delete preset ${p.name}`}
                className="border-l border-[#EAEDF0] px-1.5 py-1 text-[#8A929B] hover:text-[#B91C1C]"
              >
                <Trash2 className="h-2.5 w-2.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
