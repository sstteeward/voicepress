import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Loader2,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { GeminiVoice, PronunciationRule } from '../types/studio';
import {
  PRONUNCIATION_SUGGESTIONS,
  countRuleMatches,
  createPronunciationRuleId,
} from '../utils/pronunciationUtils';

interface PronunciationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  rules: PronunciationRule[];
  onRulesChange: (rules: PronunciationRule[]) => void;
  activeScriptText: string;
  previewVoice: GeminiVoice;
  previewLanguage: string;
  previewStyle: string;
  onPreviewPronunciation: (
    voice: GeminiVoice,
    sampleLine: string,
    style: string,
    language?: string
  ) => Promise<void>;
  isPreviewing: boolean;
}

export function PronunciationDrawer({
  isOpen,
  onClose,
  rules,
  onRulesChange,
  activeScriptText,
  previewVoice,
  previewLanguage,
  previewStyle,
  onPreviewPronunciation,
  isPreviewing,
}: PronunciationDrawerProps) {
  const [term, setTerm] = useState('');
  const [pronunciation, setPronunciation] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [wholeWord, setWholeWord] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [testingRuleId, setTestingRuleId] = useState<string | null>(null);

  const termInputRef = useRef<HTMLInputElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    const frameId = window.requestAnimationFrame(() => {
      if (drawerRef.current && !drawerRef.current.contains(document.activeElement)) {
        termInputRef.current?.focus();
      }
    });

    return () => {
      window.cancelAnimationFrame(frameId);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const matchCounts = useMemo(
    () => countRuleMatches(activeScriptText, rules),
    [activeScriptText, rules]
  );

  const filteredRules = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rules;
    return rules.filter(
      (r) =>
        r.term.toLowerCase().includes(q) ||
        r.pronunciation.toLowerCase().includes(q)
    );
  }, [rules, searchQuery]);

  if (!isOpen) return null;

  const resetForm = () => {
    setTerm('');
    setPronunciation('');
    setMatchCase(false);
    setWholeWord(true);
    setEditingId(null);
    setFormError(null);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanTerm = term.trim();
    const cleanPronunciation = pronunciation.trim();

    if (!cleanTerm) {
      setFormError('Enter the word or phrase you want to override.');
      return;
    }
    if (!cleanPronunciation) {
      setFormError('Enter how it should be spoken (for example, "sequel" or "A P I").');
      return;
    }

    const duplicate = rules.find(
      (r) =>
        r.id !== editingId &&
        r.term.trim().toLowerCase() === cleanTerm.toLowerCase() &&
        r.matchCase === matchCase
    );
    if (duplicate) {
      setFormError(`A rule for "${cleanTerm}" already exists.`);
      return;
    }

    if (editingId) {
      onRulesChange(
        rules.map((r) =>
          r.id === editingId
            ? {
                ...r,
                term: cleanTerm,
                pronunciation: cleanPronunciation,
                matchCase,
                wholeWord,
              }
            : r
        )
      );
    } else {
      const next: PronunciationRule = {
        id: createPronunciationRuleId(),
        term: cleanTerm,
        pronunciation: cleanPronunciation,
        matchCase,
        wholeWord,
        enabled: true,
      };
      onRulesChange([next, ...rules]);
    }
    resetForm();
  };

  const handleEdit = (rule: PronunciationRule) => {
    setEditingId(rule.id);
    setTerm(rule.term);
    setPronunciation(rule.pronunciation);
    setMatchCase(rule.matchCase);
    setWholeWord(rule.wholeWord);
    setFormError(null);
    termInputRef.current?.focus();
  };

  const handleToggleEnabled = (id: string) => {
    onRulesChange(
      rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  };

  const handleDelete = (id: string) => {
    onRulesChange(rules.filter((r) => r.id !== id));
    if (editingId === id) {
      resetForm();
    }
  };

  const handleAddSuggestion = (suggestion: { term: string; pronunciation: string }) => {
    const exists = rules.some(
      (r) => r.term.trim().toLowerCase() === suggestion.term.toLowerCase()
    );
    if (exists) return;
    onRulesChange([
      {
        id: createPronunciationRuleId(),
        term: suggestion.term,
        pronunciation: suggestion.pronunciation,
        matchCase: true,
        wholeWord: true,
        enabled: true,
      },
      ...rules,
    ]);
  };

  const handleTest = async (rule: PronunciationRule) => {
    setTestingRuleId(rule.id);
    try {
      await onPreviewPronunciation(
        previewVoice,
        rule.pronunciation,
        previewStyle || 'Clear, natural pronunciation at a steady pace',
        previewLanguage
      );
    } finally {
      setTestingRuleId(null);
    }
  };

  const enabledCount = rules.filter((r) => r.enabled).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pronunciation-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-[#111315]/40 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={drawerRef}
        className="flex h-full w-full max-w-[440px] flex-col bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E9ED] px-5 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#C43A28]" />
              <h2
                id="pronunciation-drawer-title"
                className="font-display text-xl font-semibold tracking-tight text-[#111315]"
              >
                Pronunciation Dictionary
              </h2>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#68707A]">
              Override how brand names, acronyms, and tricky terms are spoken across Text to Speech and Two-Host Dialogue.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close pronunciation dictionary"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#68707A] transition-colors hover:bg-[#F2F4F7] hover:text-[#111315]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Add / Edit Form */}
        <form
          onSubmit={handleSubmit}
          className="border-b border-[#E6E9ED] bg-[#FAFBFD] px-5 py-4 sm:px-6"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="pron-term"
                className="mb-1 block text-xs font-medium text-[#4A515A]"
              >
                Word or phrase
              </label>
              <input
                ref={termInputRef}
                id="pron-term"
                type="text"
                value={term}
                onChange={(e) => {
                  setTerm(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="e.g. Supabase"
                className="w-full rounded-lg border border-[#D4D9DF] bg-white px-3 py-2 text-sm text-[#111315] placeholder:text-[#9CA3AF] focus:border-[#C43A28] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="pron-spoken"
                className="mb-1 block text-xs font-medium text-[#4A515A]"
              >
                Spoken as
              </label>
              <input
                id="pron-spoken"
                type="text"
                value={pronunciation}
                onChange={(e) => {
                  setPronunciation(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="e.g. Soo-puh-base"
                className="w-full rounded-lg border border-[#D4D9DF] bg-white px-3 py-2 text-sm text-[#111315] placeholder:text-[#9CA3AF] focus:border-[#C43A28] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-xs text-[#4A515A]">
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={wholeWord}
                  onChange={(e) => setWholeWord(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#CFD5DC] accent-[#C43A28]"
                />
                Whole word
              </label>
              <label className="flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={matchCase}
                  onChange={(e) => setMatchCase(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#CFD5DC] accent-[#C43A28]"
                />
                Match case
              </label>
            </div>

            <div className="flex items-center gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="min-h-[36px] rounded-lg border border-[#D4D9DF] bg-white px-3 py-1.5 text-xs font-medium text-[#4A515A] hover:border-[#111315] hover:text-[#111315]"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#C43A28] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#A82E1E]"
              >
                <Plus className="h-3.5 w-3.5" />
                {editingId ? 'Save Rule' : 'Add Rule'}
              </button>
            </div>
          </div>

          {formError && (
            <p role="alert" className="mt-2.5 text-xs font-medium text-[#8F2416]">
              {formError}
            </p>
          )}
        </form>

        {/* Rule List */}
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
          {rules.length >= 4 && (
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#68707A]" />
              <label htmlFor="pron-search" className="sr-only">
                Search pronunciation rules
              </label>
              <input
                id="pron-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter saved rules..."
                className="w-full rounded-lg border border-[#DFE3E8] bg-[#F8F9FB] py-2 pr-3 pl-9 text-xs text-[#111315] placeholder:text-[#8A929B] focus:border-[#C43A28] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          {rules.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-sm font-medium text-[#111315]">
                No pronunciation rules yet
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#68707A]">
                Add any term above, or start with a quick example:
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {PRONUNCIATION_SUGGESTIONS.map((item) => (
                  <button
                    key={item.term}
                    type="button"
                    onClick={() => handleAddSuggestion(item)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#DFE3E8] bg-[#F8F9FB] px-3 py-1 text-xs text-[#4A515A] transition-colors hover:border-[#C43A28] hover:bg-[#FDF2F0] hover:text-[#C43A28]"
                  >
                    <span className="font-semibold text-[#111315]">{item.term}</span>
                    <ArrowRight className="h-3 w-3 opacity-60" />
                    <span className="font-mono text-[11px]">{item.pronunciation}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : filteredRules.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#68707A]">
              No rules match &ldquo;{searchQuery}&rdquo;.
            </p>
          ) : (
            <ul className="divide-y divide-[#EAEDF0]">
              {filteredRules.map((rule) => {
                const count = matchCounts[rule.id] ?? 0;
                const isEditing = editingId === rule.id;
                const isThisTesting = isPreviewing && testingRuleId === rule.id;

                return (
                  <li
                    key={rule.id}
                    className={`flex items-start gap-3 py-3.5 transition-opacity ${
                      rule.enabled ? '' : 'opacity-55'
                    } ${isEditing ? 'bg-[#FDF4F2] -mx-2 rounded-lg px-2' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      aria-label={`Enable rule for ${rule.term}`}
                      onChange={() => handleToggleEnabled(rule.id)}
                      className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-[#CFD5DC] accent-[#C43A28]"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm">
                        <span className="font-semibold text-[#111315]">
                          {rule.term}
                        </span>
                        <ArrowRight
                          aria-hidden="true"
                          className="h-3 w-3 shrink-0 text-[#9CA3AF]"
                        />
                        <span className="font-mono text-[13px] text-[#C43A28]">
                          {rule.pronunciation}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#68707A]">
                        <span>
                          {rule.wholeWord ? 'Whole word' : 'Any match'}
                          {rule.matchCase ? ' · Case-sensitive' : ''}
                        </span>
                        {rule.enabled && count > 0 && (
                          <span className="font-medium text-[#16794B]">
                            · {count} in script
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        disabled={isPreviewing}
                        title={`Hear "${rule.pronunciation}" with ${previewVoice}`}
                        aria-label={`Preview pronunciation for ${rule.term}`}
                        onClick={() => handleTest(rule)}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[#68707A] transition-colors hover:bg-[#FDF2F0] hover:text-[#C43A28] disabled:opacity-40"
                      >
                        {isThisTesting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        title={`Edit ${rule.term}`}
                        aria-label={`Edit rule for ${rule.term}`}
                        onClick={() => handleEdit(rule)}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[#68707A] transition-colors hover:bg-[#F2F4F7] hover:text-[#111315]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title={`Delete ${rule.term}`}
                        aria-label={`Delete rule for ${rule.term}`}
                        onClick={() => handleDelete(rule.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[#68707A] transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E6E9ED] bg-[#FAFBFD] px-5 py-3 text-[11px] text-[#68707A] sm:px-6">
          <span>
            {enabledCount} active {enabledCount === 1 ? 'rule' : 'rules'} · Applied automatically on generate
          </span>
          <span className="shrink-0">Saved locally</span>
        </div>
      </div>
    </div>
  );
}
