import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
<<<<<<< HEAD
  AudioLines,
  MessagesSquare,
=======
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
  Bookmark,
  BookOpen,
  Check,
  Clock,
  FileUp,
  History,
  Layers,
  Loader2,
  Mic,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  Trash2,
  Undo2,
  Upload,
  Wand2,
} from 'lucide-react';
import type {
  ActiveAudioState,
  AudioTakeRecord,
  AutosaveDraft,
  CastProfile,
  ChapterItem,
  DialogueTurn,
  GeminiVoice,
  HostConfig,
  NarratorConfig,
  NarratorEngine,
  NarratorPreset,
  PodcastSubTab,
  PronunciationRule,
  SampleTemplate,
  ScriptLength,
  ScriptTone,
  StudioMode,
} from '../types/studio';
import {
  LANGUAGE_OPTIONS,
  SAMPLE_TEMPLATES,
  SCRIPT_LENGTH_OPTIONS,
  SCRIPT_TONE_OPTIONS,
  STUDIO_COVER_URL,
  VOCAL_CUES,
  VOICE_PROFILES,
  VOICE_STYLE_PRESETS,
} from '../data/voices';
import {
  cleanArticleText,
  computeTurnTimings,
  countWords,
  createTurnId,
  estimateDurationSeconds,
  findActiveTurnId,
  formatTimecode,
  formatTurnsToRawScript,
  getDialogueWordCount,
  insertCueIntoText,
  parseRawScript,
  splitArticleIntoParagraphs,
} from '../utils/scriptUtils';
import { HostCard } from './HostCard';
import { AutoTextarea } from './AutoTextarea';
import { TranscribeModal } from './TranscribeModal';
import { PausePickerButton } from './PausePickerButton';
import { PronunciationDrawer } from './PronunciationDrawer';
import { TakeHistoryPanel } from './TakeHistoryPanel';
import { ImportModal } from './ImportModal';
import { ChaptersDrawer } from './ChaptersDrawer';
import { PresetBar } from './PresetBar';
import {
  applyPronunciationRules,
  formatPauseSeconds,
  sumPauseSeconds,
  tokenizeForReadingProof,
} from '../utils/pronunciationUtils';
import { formatDraftAge } from '../utils/historyUtils';
import { handleTabListKeyDown } from '../utils/tabKeyboard';

interface StudioWorkspaceProps {
  mode: StudioMode;
  onModeChange: (mode: StudioMode) => void;
  title: string;
  onTitleChange: (title: string) => void;
  sourceText: string;
  onSourceTextChange: (text: string) => void;
  turns: DialogueTurn[];
  onTurnsChange: (turns: DialogueTurn[]) => void;
  hosts: [HostConfig, HostConfig];
  onHostsChange: (hosts: [HostConfig, HostConfig]) => void;
  narrator: NarratorConfig;
  onNarratorChange: (narrator: NarratorConfig) => void;
  scriptTone: ScriptTone;
  onScriptToneChange: (tone: ScriptTone) => void;
  scriptLength: ScriptLength;
  onScriptLengthChange: (length: ScriptLength) => void;
  includeCues: boolean;
  onIncludeCuesChange: (include: boolean) => void;
  onApplyTemplate: (template: SampleTemplate, onApplied?: () => void) => void;
  onConvertScript: () => Promise<boolean>;
  isConverting: boolean;
  onGenerateAudio: () => Promise<void>;
  isGenerating: boolean;
  onPreviewVoice: (
    voice: GeminiVoice,
    sampleLine: string,
    style: string,
    language?: string
  ) => Promise<void>;
  isPreviewingVoice: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  onSaveDraft: () => void;
  savedFlash: boolean;
  activeAudio: ActiveAudioState | null;
  currentTime: number;
  onSeekToTime: (time: number) => void;
  pronunciationRules: PronunciationRule[];
  onPronunciationRulesChange: (rules: PronunciationRule[]) => void;
  episodeTakes: AudioTakeRecord[];
  onSelectTake: (take: AudioTakeRecord, keepPosition?: boolean) => void;
  onSetMasterTake: (takeId: string) => void;
  onDeleteTake: (takeId: string) => void;
  // Undo / Redo & Autosave recovery
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  recoverableDraft: AutosaveDraft | null;
  onRestoreDraft: () => void;
  onDiscardDraft: () => void;
  // Custom presets & cast profiles
  narratorPresets: NarratorPreset[];
  onSaveNarratorPreset: (name: string) => void;
  onApplyNarratorPreset: (id: string) => void;
  onDeleteNarratorPreset: (id: string) => void;
  castProfiles: CastProfile[];
  onSaveCastProfile: (name: string) => void;
  onApplyCastProfile: (id: string) => void;
  onDeleteCastProfile: (id: string) => void;
  // Patch editing (per-turn / per-section regeneration)
  patchingKey: string | null;
  onRegenerateTurn: (turnId: string) => void;
  onRegenerateSection: (sectionIndex: number) => void;
  // Chapters & batch queue
  chapters: ChapterItem[];
  onChaptersChange: (chapters: ChapterItem[]) => void;
  onAutoSplitChapters: () => void;
  chapterGapSeconds: number;
  onChapterGapSecondsChange: (gap: number) => void;
  isChapterQueueRunning: boolean;
  onStartChapterQueue: () => void;
  onStopChapterQueue: () => void;
  onRetryChapter: (chapterId: string) => void;
  chapterAudioReadyIds: Set<string>;
  onDownloadChapter: (chapter: ChapterItem) => void;
  onDownloadCombinedChapters: () => void;
  onApplyImportedDocument: (doc: { title: string; text: string }) => void;
}

export function StudioWorkspace({
  mode,
  onModeChange,
  title,
  onTitleChange,
  sourceText,
  onSourceTextChange,
  turns,
  onTurnsChange,
  hosts,
  onHostsChange,
  narrator,
  onNarratorChange,
  scriptTone,
  onScriptToneChange,
  scriptLength,
  onScriptLengthChange,
  includeCues,
  onIncludeCuesChange,
  onApplyTemplate,
  onConvertScript,
  isConverting,
  onGenerateAudio,
  isGenerating,
  onPreviewVoice,
  isPreviewingVoice,
  errorMessage,
  onClearError,
  onSaveDraft,
  savedFlash,
  activeAudio,
  currentTime,
  onSeekToTime,
  pronunciationRules,
  onPronunciationRulesChange,
  episodeTakes,
  onSelectTake,
  onSetMasterTake,
  onDeleteTake,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  recoverableDraft,
  onRestoreDraft,
  onDiscardDraft,
  narratorPresets,
  onSaveNarratorPreset,
  onApplyNarratorPreset,
  onDeleteNarratorPreset,
  castProfiles,
  onSaveCastProfile,
  onApplyCastProfile,
  onDeleteCastProfile,
  patchingKey,
  onRegenerateTurn,
  onRegenerateSection,
  chapters,
  onChaptersChange,
  onAutoSplitChapters,
  chapterGapSeconds,
  onChapterGapSecondsChange,
  isChapterQueueRunning,
  onStartChapterQueue,
  onStopChapterQueue,
  onRetryChapter,
  chapterAudioReadyIds,
  onDownloadChapter,
  onDownloadCombinedChapters,
  onApplyImportedDocument,
}: StudioWorkspaceProps) {
  const [subTab, setSubTab] = useState<PodcastSubTab>('dialogue');
  const [rawDraft, setRawDraft] = useState('');
  const [showParagraphPreview, setShowParagraphPreview] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const [rawNotice, setRawNotice] = useState<string | null>(null);
  const [transcribeOpen, setTranscribeOpen] = useState(false);
  const [dictionaryOpen, setDictionaryOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [proofShowSpoken, setProofShowSpoken] = useState(true);

  const activeTurnIdRef = useRef<string | null>(null);
  const cursorRef = useRef<number | null>(null);
  const ttsTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const ttsCursorRef = useRef<number | null>(null);

  useEffect(() => {
    if (subTab === 'raw') {
      setRawDraft(formatTurnsToRawScript(turns, hosts));
      setRawNotice(null);
    }
  }, [subTab]);

  const podcastWordCount = getDialogueWordCount(turns);
  const narratorWordCount = countWords(sourceText);
  const activeWordCount = mode === 'podcast' ? podcastWordCount : narratorWordCount;
  const activeScriptText =
    mode === 'podcast' ? turns.map((t) => t.text).join('\n') : sourceText;
  const totalPauseSeconds = sumPauseSeconds(activeScriptText);
  const estSeconds = estimateDurationSeconds(activeWordCount) + Math.round(totalPauseSeconds);
  const appliedPronunciations = applyPronunciationRules(activeScriptText, pronunciationRules);
  const activeRuleCount = pronunciationRules.filter((r) => r.enabled).length;

  const canFollowAlong =
    mode === 'podcast' &&
    activeAudio !== null &&
    activeAudio.mode === 'podcast' &&
    activeAudio.durationSeconds > 0 &&
    activeAudio.turnsSnapshot?.length === turns.length;

  const turnTimings = canFollowAlong
    ? computeTurnTimings(turns, activeAudio.durationSeconds)
    : [];
  const playingTurnId = canFollowAlong
    ? findActiveTurnId(turnTimings, currentTime)
    : null;

  const paragraphs = splitArticleIntoParagraphs(sourceText);

  const handleTurnTextChange = (id: string, text: string) => {
    onTurnsChange(turns.map((t) => (t.id === id ? { ...t, text } : t)));
  };

  const handleToggleSpeaker = (id: string) => {
    onTurnsChange(
      turns.map((t) =>
        t.id === id ? { ...t, speaker: t.speaker === 'A' ? 'B' : 'A' } : t
      )
    );
  };

  const handleMoveTurn = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= turns.length) return;
    const next = [...turns];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onTurnsChange(next);
  };

  const handleDeleteTurn = (id: string) => {
    if (turns.length <= 1) {
      onTurnsChange([{ ...turns[0], text: '' }]);
      return;
    }
    onTurnsChange(turns.filter((t) => t.id !== id));
  };

  const handleAddTurn = () => {
    const nextSpeaker =
      turns.length > 0 && turns[turns.length - 1].speaker === 'A' ? 'B' : 'A';
    const nextTurn: DialogueTurn = {
      id: createTurnId(),
      speaker: nextSpeaker,
      text: '',
    };
    onTurnsChange([...turns, nextTurn]);
    activeTurnIdRef.current = nextTurn.id;
    cursorRef.current = 0;
  };

  const handleInsertCue = (token: string) => {
    if (turns.length === 0) return;
    const targetId =
      turns.find((t) => t.id === activeTurnIdRef.current)?.id ??
      turns[turns.length - 1].id;
    const updated = turns.map((turn) => {
      if (turn.id !== targetId) return turn;
      const result = insertCueIntoText(
        turn.text,
        token,
        activeTurnIdRef.current === targetId ? cursorRef.current : null
      );
      cursorRef.current = result.nextCursor;
      return { ...turn, text: result.nextText };
    });
    onTurnsChange(updated);
  };

  const handleApplyRaw = () => {
    const parsed = parseRawScript(rawDraft, hosts);
    if (parsed.length === 0) {
      setRawNotice('Paste at least one line like "Maya: Hello there" before applying.');
      return;
    }
    onTurnsChange(parsed);
    setRawNotice(null);
    setSubTab('dialogue');
  };

  const handleConvertClick = async () => {
    const ok = await onConvertScript();
    if (ok) {
      setSubTab('dialogue');
    }
  };

  const handleNarratorPresetChange = (presetId: string) => {
    const preset = VOICE_STYLE_PRESETS.find((p) => p.id === presetId);
    onNarratorChange({
      ...narrator,
      stylePresetId: presetId,
      stylePrompt:
        preset && presetId !== 'custom' ? preset.prompt : narrator.stylePrompt,
    });
  };

  const handleInsertTtsCue = (token: string) => {
    const result = insertCueIntoText(sourceText, token, ttsCursorRef.current);
    onSourceTextChange(result.nextText);
    ttsCursorRef.current = result.nextCursor;
    if (narrator.engine !== 'expressive') {
      onNarratorChange({ ...narrator, engine: 'expressive' });
    }
    requestAnimationFrame(() => {
      const el = ttsTextareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(result.nextCursor, result.nextCursor);
      }
    });
  };

  const handleInsertTtsPause = (token: string) => {
    const result = insertCueIntoText(sourceText, token, ttsCursorRef.current);
    onSourceTextChange(result.nextText);
    ttsCursorRef.current = result.nextCursor;
    requestAnimationFrame(() => {
      const el = ttsTextareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(result.nextCursor, result.nextCursor);
      }
    });
  };

  const selectedVoiceProfile =
    VOICE_PROFILES.find((v) => v.id === narrator.voice) ?? VOICE_PROFILES[0];
  const ttsCharCount = sourceText.length;
  const TTS_MAX_CHARS = 12000;
  const ttsCharRatio = Math.min(1, ttsCharCount / TTS_MAX_CHARS);
  const ttsCues = VOCAL_CUES.filter((cue) => cue.token.startsWith('<'));

  const hostNameFor = (role: 'A' | 'B') =>
    role === 'A' ? hosts[0].name.trim() || 'Host A' : hosts[1].name.trim() || 'Host B';

  const canPatchAudio = Boolean(activeAudio && activeAudio.wavBlob.size > 44 && !isGenerating && !patchingKey);

  return (
    <main className="mx-auto w-full max-w-[1280px] px-4 pt-5 pb-8 sm:px-6 sm:pt-6 lg:px-8 2xl:max-w-[1440px]">
      {recoverableDraft && (
        <div
          role="status"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFE3E8] bg-white px-4 py-3 text-xs shadow-2xs"
        >
          <div className="flex items-center gap-2 text-[#111315]">
            <History className="h-4 w-4 shrink-0 text-[#C43A28]" />
            <span>
              Unsaved draft recovered from{' '}
              <strong className="font-semibold">
                {formatDraftAge(recoverableDraft.updatedAt)}
              </strong>
              {recoverableDraft.title.trim() ? ` — "${recoverableDraft.title.trim()}"` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDiscardDraft}
<<<<<<< HEAD
              className="rounded-md px-2.5 py-1 font-medium text-ink-secondary hover:text-accent"
=======
              className="rounded-md px-2.5 py-1 font-medium text-[#68707A] hover:text-[#111315]"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
            >
              Discard
            </button>
            <button
              type="button"
              onClick={onRestoreDraft}
              className="rounded-md bg-[#111315] px-3 py-1 font-semibold text-white hover:bg-[#C43A28]"
            >
              Restore draft
            </button>
          </div>
        </div>
      )}

<<<<<<< HEAD
      {/* Mode Switcher & Template Strip */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Studio mode"
          onKeyDown={(e) =>
            handleTabListKeyDown(
              e,
              ['narrator', 'podcast'] as const,
              mode,
              (nextMode) => {
                onModeChange(nextMode);
                onClearError();
              }
            )
          }
          className="grid w-full grid-cols-2 items-center gap-1 rounded-xl border border-line bg-surface-muted p-1 md:flex md:w-auto"
        >
          <button
            id="studio-mode-tab-narrator"
            type="button"
            role="tab"
            aria-selected={mode === 'narrator'}
            aria-controls="studio-mode-panel-narrator"
            tabIndex={mode === 'narrator' ? 0 : -1}
            onClick={() => {
              onModeChange('narrator');
              onClearError();
            }}
            className={`inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-1 text-xs font-semibold transition-colors sm:px-4 sm:text-[13px] ${
              mode === 'narrator'
                ? 'bg-white text-accent shadow-xs ring-1 ring-line'
                : 'text-ink-secondary hover:text-accent'
            }`}
          >
            <Mic aria-hidden="true" className="hidden size-4 min-[360px]:block" />
            Text to Speech
          </button>
          <button
            id="studio-mode-tab-podcast"
            type="button"
            role="tab"
            aria-selected={mode === 'podcast'}
            aria-controls="studio-mode-panel-podcast"
            tabIndex={mode === 'podcast' ? 0 : -1}
            onClick={() => {
              onModeChange('podcast');
              onClearError();
            }}
            className={`inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-1 text-xs font-semibold transition-colors sm:px-4 sm:text-[13px] ${
              mode === 'podcast'
                ? 'bg-white text-accent shadow-xs ring-1 ring-line'
                : 'text-ink-secondary hover:text-accent'
            }`}
          >
            <MessagesSquare aria-hidden="true" className="hidden size-4 min-[360px]:block" />
            Two-Host Dialogue
          </button>
        </div>

        <div className="flex w-full items-center justify-between gap-1 text-xs sm:justify-start sm:gap-2 md:w-auto">
          <span className="mr-1 hidden font-medium text-ink-secondary min-[400px]:inline">Samples</span>
          {SAMPLE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                onApplyTemplate(tpl, () => {
                  if (mode === 'podcast') setSubTab('dialogue');
                  onClearError();
                });
              }}
              className="inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-lg border border-line bg-surface px-2 font-medium text-ink-secondary transition-colors hover:border-accent hover:text-accent sm:min-h-9 sm:px-3"
            >
              {tpl.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6 xl:grid-cols-[minmax(0,1fr)_396px] xl:gap-7 2xl:grid-cols-[minmax(0,1fr)_420px]">
        {/* Main Editorial Writing & Script Sheet */}
        <div className="min-w-0 rounded-2xl border border-line bg-surface p-3 shadow-xs sm:p-5 xl:p-6">
          {/* Title & Metadata */}
          <div>
=======
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-7 xl:grid-cols-[minmax(0,1fr)_396px] xl:gap-10 2xl:grid-cols-[minmax(0,1fr)_420px]">
        {/* Main Editorial Writing & Script Sheet */}
        <div className="min-w-0">
          {/* Mode Switcher & Template Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DFE3E8] pb-5">
            <div
              role="tablist"
              aria-label="Studio mode"
              onKeyDown={(e) =>
                handleTabListKeyDown(
                  e,
                  ['narrator', 'podcast'] as const,
                  mode,
                  (nextMode) => {
                    onModeChange(nextMode);
                    onClearError();
                  }
                )
              }
              className="grid w-full grid-cols-2 items-center gap-1 rounded-lg bg-[#E9ECEF] p-1 sm:flex sm:w-auto"
            >
              <button
                id="studio-mode-tab-narrator"
                type="button"
                role="tab"
                aria-selected={mode === 'narrator'}
                aria-controls="studio-mode-panel-narrator"
                tabIndex={mode === 'narrator' ? 0 : -1}
                onClick={() => {
                  onModeChange('narrator');
                  onClearError();
                }}
                className={`min-h-[40px] whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold transition-all duration-150 sm:text-sm ${
                  mode === 'narrator'
                    ? 'bg-white text-[#111315] shadow-xs'
                    : 'text-[#4A515A] hover:text-[#111315]'
                }`}
              >
                Text to Speech
              </button>
              <button
                id="studio-mode-tab-podcast"
                type="button"
                role="tab"
                aria-selected={mode === 'podcast'}
                aria-controls="studio-mode-panel-podcast"
                tabIndex={mode === 'podcast' ? 0 : -1}
                onClick={() => {
                  onModeChange('podcast');
                  onClearError();
                }}
                className={`min-h-[40px] whitespace-nowrap rounded-md px-3.5 py-2 text-xs font-semibold transition-all duration-150 sm:text-sm ${
                  mode === 'podcast'
                    ? 'bg-white text-[#111315] shadow-xs'
                    : 'text-[#4A515A] hover:text-[#111315]'
                }`}
              >
                Two-Host Dialogue
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:gap-x-3">
              <span className="text-[#68707A]">Samples:</span>
              {SAMPLE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => {
                    onApplyTemplate(tpl, () => {
                      if (mode === 'podcast') setSubTab('dialogue');
                      onClearError();
                    });
                  }}
                  className="inline-flex min-h-[40px] items-center whitespace-nowrap px-1 font-medium text-[#4A515A] underline-offset-4 transition-colors hover:text-[#C43A28] hover:underline sm:min-h-0 sm:px-0"
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Title & Metadata */}
          <div className="mt-6">
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
            <label htmlFor="episode-title" className="sr-only">
              {mode === 'narrator' ? 'Speech title' : 'Episode title'}
            </label>
            <AutoTextarea
              id="episode-title"
              rows={1}
              value={title}
              onChange={(e) => onTitleChange(e.target.value.replace(/\n/g, ' '))}
              placeholder={
                mode === 'narrator'
<<<<<<< HEAD
                  ? 'Untitled speech'
                  : 'Untitled episode'
              }
              className="font-display block w-full resize-none border-0 bg-transparent p-0 text-[clamp(1.65rem,2.5vw,2.125rem)] leading-[1.15] font-semibold tracking-tight text-[#111315] placeholder:text-ink-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/30 rounded-md"
            />

            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-secondary">
              <span className="inline-flex w-full items-center gap-1.5 font-medium min-[500px]:w-auto">
                <AudioLines aria-hidden="true" className="size-4 text-accent" />
=======
                  ? 'Give this speech a title...'
                  : 'Give this episode a title...'
              }
              className="font-display block w-full resize-none border-0 bg-transparent p-0 text-[clamp(1.65rem,3vw,2.35rem)] leading-[1.15] font-semibold tracking-tight text-[#111315] placeholder:text-[#9CA3AF] focus:outline-none sm:leading-[1.12]"
            />

            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#68707A]">
              <span>
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                {mode === 'podcast'
                  ? 'Two-host dialogue'
                  : `${narrator.voice} · ${narrator.engine === 'expressive' ? 'Expressive' : 'Standard Fast'}`}
              </span>
<<<<<<< HEAD
              <span aria-hidden="true" className="hidden min-[500px]:inline">·</span>
=======
              <span aria-hidden="true">·</span>
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
              <span className="font-mono tabular-nums">{activeWordCount} words</span>
              {mode === 'narrator' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-mono tabular-nums ${
                      ttsCharCount > TTS_MAX_CHARS ? 'font-semibold text-[#B91C1C]' : ''
                    }`}
                  >
                    {ttsCharCount.toLocaleString()} chars
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                ~{formatTimecode(estSeconds)} audio
              </span>
              {totalPauseSeconds > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-[#4A515A]">
                    +{formatPauseSeconds(totalPauseSeconds)} pauses
                  </span>
                </>
              )}
              {appliedPronunciations.appliedCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setDictionaryOpen(true)}
                    className="font-medium text-[#C43A28] underline-offset-4 hover:underline"
                  >
                    {appliedPronunciations.appliedCount}{' '}
                    {appliedPronunciations.appliedCount === 1
                      ? 'pronunciation'
                      : 'pronunciations'}
                  </button>
                </>
              )}
              {mode === 'podcast' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {turns.length} {turns.length === 1 ? 'turn' : 'turns'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Two-Host Podcast Editor */}
          {mode === 'podcast' ? (
            <div
              id="studio-mode-panel-podcast"
              role="tabpanel"
              aria-labelledby="studio-mode-tab-podcast"
<<<<<<< HEAD
              className="mt-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-x-3 border-b border-line">
=======
              className="mt-7"
            >
              <div className="flex items-center justify-between gap-4 overflow-x-auto border-b border-[#DFE3E8]">
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                <div
                  role="tablist"
                  aria-label="Script view"
                  onKeyDown={(e) =>
                    handleTabListKeyDown(
                      e,
                      ['dialogue', 'source', 'raw'] as const,
                      subTab,
                      setSubTab
                    )
                  }
<<<<<<< HEAD
                  className="flex w-full items-center justify-between gap-x-3 sm:w-auto sm:gap-x-6"
                >
                  {(
                    [
                      { id: 'dialogue', label: 'Dialogue Script', short: 'Dialogue' },
                      { id: 'source', label: 'Article Source', short: 'Source' },
                      { id: 'raw', label: 'Raw Script', short: 'Raw' },
=======
                  className="flex items-center gap-5 sm:gap-7"
                >
                  {(
                    [
                      { id: 'dialogue', label: 'Dialogue Script' },
                      { id: 'source', label: 'Article Source' },
                      { id: 'raw', label: 'Raw Script' },
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                    ] as const
                  ).map((tab) => {
                    const active = subTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        id={`podcast-tab-${tab.id}`}
                        type="button"
                        role="tab"
                        aria-selected={active}
<<<<<<< HEAD
                        aria-label={tab.label}
                        aria-controls={`podcast-panel-${tab.id}`}
                        tabIndex={active ? 0 : -1}
                        onClick={() => setSubTab(tab.id)}
                        className={`relative inline-flex min-h-[44px] items-center whitespace-nowrap pb-2 text-[13px] font-medium transition-colors sm:min-h-0 sm:pb-3 ${
                          active
                            ? 'font-semibold text-accent'
                            : 'text-ink-secondary hover:text-accent'
                        }`}
                      >
                        <span className="min-[420px]:hidden">{tab.short}</span>
                        <span className="hidden min-[420px]:inline">{tab.label}</span>
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-accent"
=======
                        aria-controls={`podcast-panel-${tab.id}`}
                        tabIndex={active ? 0 : -1}
                        onClick={() => setSubTab(tab.id)}
                        className={`relative inline-flex min-h-[44px] items-center whitespace-nowrap pb-2 text-sm font-medium transition-colors sm:min-h-0 sm:pb-3 ${
                          active
                            ? 'text-[#111315]'
                            : 'text-[#68707A] hover:text-[#111315]'
                        }`}
                      >
                        {tab.label}
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#111315]"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <div className="inline-flex items-center gap-0.5 sm:pb-3">
                    <button
                      type="button"
                      disabled={!canUndo}
                      onClick={onUndo}
                      title="Undo (Ctrl/Cmd+Z)"
                      aria-label="Undo edit"
                      className="flex h-8 w-8 items-center justify-center rounded-md text-[#4A515A] hover:bg-[#EAECEF] hover:text-[#111315] disabled:opacity-30 sm:h-7 sm:w-7"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!canRedo}
                      onClick={onRedo}
                      title="Redo (Ctrl/Cmd+Shift+Z)"
                      aria-label="Redo edit"
                      className="flex h-8 w-8 items-center justify-center rounded-md text-[#4A515A] hover:bg-[#EAECEF] hover:text-[#111315] disabled:opacity-30 sm:h-7 sm:w-7"
                    >
                      <Redo2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDictionaryOpen(true)}
<<<<<<< HEAD
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-ink-secondary underline-offset-4 transition-colors hover:text-[#C43A28] hover:underline sm:min-h-0 sm:pb-3"
=======
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#4A515A] underline-offset-4 transition-colors hover:text-[#C43A28] hover:underline sm:min-h-0 sm:pb-3"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Dictionary{activeRuleCount > 0 ? ` (${activeRuleCount})` : ''}
                  </button>
                </div>
              </div>

              {subTab === 'dialogue' && (
                <div
                  id="podcast-panel-dialogue"
                  role="tabpanel"
                  aria-labelledby="podcast-tab-dialogue"
                  className="mt-2"
                >
                  <div className="divide-y divide-[#E6E9ED]">
                    {turns.map((turn, index) => {
                      const isA = turn.speaker === 'A';
                      const isSpeaking = playingTurnId === turn.id;
                      const timing = turnTimings[index];

                      return (
                        <div
                          key={turn.id}
                          className={`group rounded-lg py-5 transition-colors ${
                            isSpeaking ? 'bg-[#FDF4F2] px-3 -mx-3' : ''
                          }`}
                        >
                          <div className="mb-2 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => handleToggleSpeaker(turn.id)}
                                title="Click to switch speaker"
                                className={`inline-flex min-h-[40px] items-center text-xs font-semibold transition-opacity hover:opacity-75 sm:min-h-0 ${
                                  isA ? 'text-[#C43A28]' : 'text-[#244F7A]'
                                }`}
                              >
                                {hostNameFor(turn.speaker)}
                              </button>
                              <span aria-hidden="true" className="text-xs text-[#C0C6CE]">
                                ·
                              </span>
                              <span className="text-xs text-[#68707A]">
                                {isA ? hosts[0].voice : hosts[1].voice}
                              </span>
                              {timing && (
                                <>
                                  <span aria-hidden="true" className="text-xs text-[#C0C6CE]">
                                    ·
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onSeekToTime(timing.startSec)}
                                    className="font-mono tabular-nums inline-flex min-h-[40px] items-center text-xs text-[#68707A] transition-colors hover:text-[#C43A28] sm:min-h-0"
                                  >
                                    {formatTimecode(timing.startSec)}
                                  </button>
                                </>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5 opacity-80 transition-opacity group-hover:opacity-100 sm:gap-1 sm:opacity-70">
                              {activeAudio && activeAudio.mode === 'podcast' && turn.text.trim() && (
                                <button
                                  type="button"
                                  disabled={!canPatchAudio}
                                  title="Re-render only this line and splice into audio"
                                  aria-label={`Re-render turn ${index + 1}`}
                                  onClick={() => onRegenerateTurn(turn.id)}
                                  className="inline-flex h-10 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-[#4A515A] hover:bg-[#FDF2F0] hover:text-[#C43A28] disabled:opacity-40 sm:h-8"
                                >
                                  {patchingKey === `turn:${turn.id}` ? (
                                    <Loader2 className="h-3 w-3 animate-spin text-[#C43A28]" />
                                  ) : (
                                    <RefreshCw className="h-3 w-3" />
                                  )}
                                  <span className="hidden md:inline">Patch</span>
                                </button>
                              )}
                              <button
                                type="button"
                                aria-label={`Move turn ${index + 1} up`}
                                disabled={index === 0}
                                onClick={() => handleMoveTurn(index, -1)}
                                className="flex h-10 w-10 items-center justify-center rounded-md text-[#68707A] hover:bg-[#EAECEF] hover:text-[#111315] disabled:opacity-30 sm:h-8 sm:w-8"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Move turn ${index + 1} down`}
                                disabled={index === turns.length - 1}
                                onClick={() => handleMoveTurn(index, 1)}
                                className="flex h-10 w-10 items-center justify-center rounded-md text-[#68707A] hover:bg-[#EAECEF] hover:text-[#111315] disabled:opacity-30 sm:h-8 sm:w-8"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete turn ${index + 1}`}
                                onClick={() => handleDeleteTurn(turn.id)}
                                className="flex h-10 w-10 items-center justify-center rounded-md text-[#68707A] hover:bg-[#FEE2E2] hover:text-[#B91C1C] sm:h-8 sm:w-8"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <label htmlFor={`turn-text-${turn.id}`} className="sr-only">
                            Dialogue line {index + 1} for {hostNameFor(turn.speaker)}
                          </label>
                          <AutoTextarea
                            id={`turn-text-${turn.id}`}
                            rows={1}
                            value={turn.text}
                            onFocus={(e) => {
                              activeTurnIdRef.current = turn.id;
                              cursorRef.current = e.currentTarget.selectionStart;
                            }}
                            onClick={(e) => {
                              activeTurnIdRef.current = turn.id;
                              cursorRef.current = e.currentTarget.selectionStart;
                            }}
                            onKeyUp={(e) => {
                              cursorRef.current = e.currentTarget.selectionStart;
                            }}
                            onChange={(e) => {
                              activeTurnIdRef.current = turn.id;
                              cursorRef.current = e.currentTarget.selectionStart;
                              handleTurnTextChange(turn.id, e.target.value);
                            }}
                            placeholder="Write spoken dialogue line..."
<<<<<<< HEAD
                            className="-mx-1 block w-full resize-none rounded-md border border-transparent bg-transparent px-1 py-1 text-[15px] leading-[1.65] text-[#111315] placeholder:text-ink-muted transition-colors hover:border-[#E2E6EB] focus:border-[#CFD5DC] focus:bg-white focus:outline-none"
=======
                            className="-mx-1 block w-full resize-none rounded-md border border-transparent bg-transparent px-1 py-1 text-[15px] leading-[1.65] text-[#111315] placeholder:text-[#9CA3AF] transition-colors hover:border-[#E2E6EB] focus:border-[#CFD5DC] focus:bg-white focus:outline-none"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                          />
                        </div>
                      );
                    })}
                  </div>

                  {/* Add turn & vocal cue bar */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#DFE3E8] pt-5">
                    <button
                      type="button"
                      onClick={handleAddTurn}
                      className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#CFD5DC] bg-white px-3.5 py-2 text-xs font-semibold text-[#111315] transition-colors hover:border-[#111315]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add turn
                    </button>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-xs text-[#68707A]">Insert cue:</span>
                      {VOCAL_CUES.map((cue) => (
                        <button
                          key={cue.token}
                          type="button"
                          title={cue.note}
                          onClick={() => handleInsertCue(cue.token)}
                          className="font-mono min-h-[40px] whitespace-nowrap rounded-md border border-[#DFE3E8] bg-white px-3 py-1 text-xs text-[#4A515A] transition-colors hover:border-[#C43A28] hover:text-[#C43A28] sm:min-h-0 sm:px-2.5"
                        >
                          {cue.token}
                        </button>
                      ))}
                      <PausePickerButton
                        onInsertPause={handleInsertCue}
                        title="Insert a spoken pause cue into the active dialogue line"
                      />
                    </div>
                  </div>
                </div>
              )}

              {subTab === 'source' && (
                <div
                  id="podcast-panel-source"
                  role="tabpanel"
                  aria-labelledby="podcast-tab-source"
                  className="mt-6 space-y-5"
                >
                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                      <label
                        htmlFor="podcast-source-text"
                        className="text-sm font-medium text-[#111315]"
                      >
                        Paste article, essay, or notes
                      </label>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <button
                          type="button"
                          onClick={() => setTranscribeOpen(true)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#C43A28] underline-offset-4 hover:underline sm:min-h-0"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          Transcribe audio
                        </button>
                        <button
                          type="button"
                          onClick={() => onSourceTextChange(cleanArticleText(sourceText))}
<<<<<<< HEAD
                          className="inline-flex min-h-[40px] items-center whitespace-nowrap text-xs font-semibold text-ink-secondary underline-offset-4 hover:text-[#111315] hover:underline sm:min-h-0"
=======
                          className="inline-flex min-h-[40px] items-center whitespace-nowrap text-xs font-medium text-[#4A515A] underline-offset-4 hover:text-[#111315] hover:underline sm:min-h-0"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                        >
                          Clean spacing
                        </button>
                      </div>
                    </div>
                    <textarea
                      id="podcast-source-text"
                      rows={11}
                      value={sourceText}
                      onChange={(e) => onSourceTextChange(e.target.value)}
                      placeholder="Paste any article, newsletter, or rough notes here to adapt into a two-host conversation..."
<<<<<<< HEAD
                      className="w-full resize-y rounded-xl border border-[#D4D9DF] bg-white p-4 text-[15px] leading-[1.7] text-[#111315] placeholder:text-ink-muted focus:border-[#C43A28] focus:outline-none"
=======
                      className="w-full resize-y rounded-xl border border-[#D4D9DF] bg-white p-4 text-[15px] leading-[1.7] text-[#111315] placeholder:text-[#9CA3AF] focus:border-[#C43A28] focus:outline-none"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                    />
                  </div>

                  <div className="grid gap-4 rounded-xl border border-[#DFE3E8] bg-white p-5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="script-tone"
<<<<<<< HEAD
                        className="mb-1.5 block text-xs font-semibold text-ink-secondary"
=======
                        className="mb-1.5 block text-xs font-medium text-[#4A515A]"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                      >
                        Conversation tone
                      </label>
                      <select
                        id="script-tone"
                        value={scriptTone}
                        onChange={(e) => onScriptToneChange(e.target.value as ScriptTone)}
                        className="w-full rounded-lg border border-[#D4D9DF] bg-white px-3 py-2 text-sm text-[#111315] focus:border-[#C43A28] focus:outline-none"
                      >
                        {SCRIPT_TONE_OPTIONS.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-xs text-[#68707A]">
                        {SCRIPT_TONE_OPTIONS.find((t) => t.id === scriptTone)?.description}
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="script-length"
<<<<<<< HEAD
                        className="mb-1.5 block text-xs font-semibold text-ink-secondary"
=======
                        className="mb-1.5 block text-xs font-medium text-[#4A515A]"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                      >
                        Target episode length
                      </label>
                      <select
                        id="script-length"
                        value={scriptLength}
                        onChange={(e) => onScriptLengthChange(e.target.value as ScriptLength)}
                        className="w-full rounded-lg border border-[#D4D9DF] bg-white px-3 py-2 text-sm text-[#111315] focus:border-[#C43A28] focus:outline-none"
                      >
                        {SCRIPT_LENGTH_OPTIONS.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.label} ({l.turnsHint})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-2">
                      <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#4A515A]">
                        <input
                          type="checkbox"
                          checked={includeCues}
                          onChange={(e) => onIncludeCuesChange(e.target.checked)}
                          className="h-4 w-4 rounded border-[#CFD5DC] accent-[#C43A28]"
                        />
                        <span>Include natural laughs, breaths, and backchannels</span>
                      </label>

                      <button
                        type="button"
                        disabled={isConverting}
                        onClick={handleConvertClick}
                        className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-[#111315] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2A2F36] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isConverting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Adapting script...
                          </>
                        ) : (
                          <>
                            <Wand2 className="h-4 w-4" />
                            Convert Article to Dialogue
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {subTab === 'raw' && (
                <div
                  id="podcast-panel-raw"
                  role="tabpanel"
                  aria-labelledby="podcast-tab-raw"
                  className="mt-6 space-y-4"
                >
                  <p className="text-xs leading-relaxed text-[#68707A]">
                    Format lines as <span className="font-mono text-[#111315]">{hostNameFor('A')}: ...</span> and{' '}
                    <span className="font-mono text-[#111315]">{hostNameFor('B')}: ...</span> to paste or edit a full screenplay at once.
                  </p>
                  <label htmlFor="raw-script-editor" className="sr-only">
                    Raw dialogue script
                  </label>
                  <textarea
                    id="raw-script-editor"
                    rows={12}
                    value={rawDraft}
                    onChange={(e) => setRawDraft(e.target.value)}
                    className="font-mono w-full resize-y rounded-xl border border-[#D4D9DF] bg-white p-4 text-[13px] leading-[1.7] text-[#111315] focus:border-[#C43A28] focus:outline-none"
                  />
                  {rawNotice && (
                    <p role="alert" className="text-xs font-medium text-[#8F2416]">
                      {rawNotice}
                    </p>
                  )}
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleApplyRaw}
                      className="rounded-lg bg-[#111315] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2A2F36]"
                    >
                      Apply to Dialogue
                    </button>
                    <button
                      type="button"
                      onClick={() => setRawDraft(formatTurnsToRawScript(turns, hosts))}
                      className="rounded-lg border border-[#D4D9DF] bg-white px-4 py-2.5 text-sm font-medium text-[#4A515A] transition-colors hover:border-[#111315] hover:text-[#111315]"
                    >
                      Reset from Script
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Text to Speech Editor */
            <div
              id="studio-mode-panel-narrator"
              role="tabpanel"
              aria-labelledby="studio-mode-tab-narrator"
<<<<<<< HEAD
              className="mt-3 space-y-3 sm:mt-5 sm:space-y-4"
            >
              <div className="flex flex-col border-b border-line sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:pb-0">
=======
              className="mt-7 space-y-4"
            >
              <div className="flex flex-col gap-2 border-b border-[#DFE3E8] pb-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:pb-0">
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                <div
                  role="tablist"
                  aria-label="Speech editor view"
                  onKeyDown={(e) =>
                    handleTabListKeyDown(
                      e,
                      ['write', 'proof'] as const,
                      showParagraphPreview ? 'proof' : 'write',
                      (tab) => setShowParagraphPreview(tab === 'proof')
                    )
                  }
                  className="flex items-center gap-5"
                >
                  <button
                    id="narrator-tab-write"
                    type="button"
                    role="tab"
                    aria-selected={!showParagraphPreview}
                    aria-controls="narrator-panel-write"
                    tabIndex={!showParagraphPreview ? 0 : -1}
                    onClick={() => setShowParagraphPreview(false)}
<<<<<<< HEAD
                    className={`relative inline-flex min-h-[44px] items-center whitespace-nowrap pb-2 text-[13px] font-medium transition-colors sm:min-h-0 sm:pb-3 ${
                      !showParagraphPreview
                        ? 'font-semibold text-accent'
                        : 'text-ink-secondary hover:text-accent'
=======
                    className={`relative inline-flex min-h-[44px] items-center whitespace-nowrap pb-2 text-sm font-medium transition-colors sm:min-h-0 sm:pb-3 ${
                      !showParagraphPreview
                        ? 'text-[#111315]'
                        : 'text-[#68707A] hover:text-[#111315]'
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                    }`}
                  >
                    Write &amp; Paste
                    {!showParagraphPreview && (
                      <span
                        aria-hidden="true"
<<<<<<< HEAD
                        className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-accent"
=======
                        className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#111315]"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                      />
                    )}
                  </button>
                  <button
                    id="narrator-tab-proof"
                    type="button"
                    role="tab"
                    aria-selected={showParagraphPreview}
                    aria-controls="narrator-panel-proof"
                    tabIndex={showParagraphPreview ? 0 : -1}
                    onClick={() => setShowParagraphPreview(true)}
<<<<<<< HEAD
                    className={`relative inline-flex min-h-[44px] items-center whitespace-nowrap pb-2 text-[13px] font-medium transition-colors sm:min-h-0 sm:pb-3 ${
                      showParagraphPreview
                        ? 'font-semibold text-accent'
                        : 'text-ink-secondary hover:text-accent'
=======
                    className={`relative inline-flex min-h-[44px] items-center whitespace-nowrap pb-2 text-sm font-medium transition-colors sm:min-h-0 sm:pb-3 ${
                      showParagraphPreview
                        ? 'text-[#111315]'
                        : 'text-[#68707A] hover:text-[#111315]'
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                    }`}
                  >
                    Reading Proof ({paragraphs.length})
                    {showParagraphPreview && (
                      <span
                        aria-hidden="true"
<<<<<<< HEAD
                        className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-accent"
=======
                        className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#111315]"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                      />
                    )}
                  </button>
                </div>

<<<<<<< HEAD
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 sm:gap-x-4 border-t border-line sm:border-t-0 sm:pt-0 sm:pb-3">
                  <button
                    type="button"
                    onClick={() => setImportOpen(true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-ink-secondary underline-offset-4 transition-colors hover:text-[#111315] hover:underline sm:min-h-0"
=======
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#EAEDF0] pt-1.5 sm:border-t-0 sm:pt-0 sm:pb-3">
                  <button
                    type="button"
                    onClick={() => setImportOpen(true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#4A515A] underline-offset-4 transition-colors hover:text-[#111315] hover:underline sm:min-h-0"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                  >
                    <FileUp className="h-3.5 w-3.5" />
                    Import
                  </button>
                  <button
                    type="button"
                    onClick={() => setChaptersOpen(true)}
<<<<<<< HEAD
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-ink-secondary underline-offset-4 transition-colors hover:text-[#111315] hover:underline sm:min-h-0"
=======
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#4A515A] underline-offset-4 transition-colors hover:text-[#111315] hover:underline sm:min-h-0"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Chapters{chapters.length > 0 ? ` (${chapters.length})` : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDictionaryOpen(true)}
<<<<<<< HEAD
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-ink-secondary underline-offset-4 transition-colors hover:text-[#C43A28] hover:underline sm:min-h-0"
=======
                    className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#4A515A] underline-offset-4 transition-colors hover:text-[#C43A28] hover:underline sm:min-h-0"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Dictionary{activeRuleCount > 0 ? ` (${activeRuleCount})` : ''}
                  </button>
                </div>
              </div>

              {!showParagraphPreview ? (
                <div
                  id="narrator-panel-write"
                  role="tabpanel"
                  aria-labelledby="narrator-tab-write"
<<<<<<< HEAD
                  className="overflow-hidden rounded-xl border border-line bg-surface transition-colors focus-within:border-accent"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1 border-b border-line bg-canvas px-1 py-1.5 min-[380px]:px-3">
=======
                  className="overflow-hidden rounded-xl border border-[#D4D9DF] bg-white transition-colors focus-within:border-[#C43A28]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAEDF0] bg-[#FAFBFD] px-3 py-1.5">
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                    <div className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={!canUndo}
                        onClick={onUndo}
                        title="Undo (Ctrl/Cmd+Z)"
                        aria-label="Undo edit"
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[#4A515A] hover:bg-[#EAECEF] hover:text-[#111315] disabled:opacity-30 sm:h-7 sm:w-7"
                      >
                        <Undo2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={!canRedo}
                        onClick={onRedo}
                        title="Redo (Ctrl/Cmd+Shift+Z)"
                        aria-label="Redo edit"
                        className="flex h-8 w-8 items-center justify-center rounded-md text-[#4A515A] hover:bg-[#EAECEF] hover:text-[#111315] disabled:opacity-30 sm:h-7 sm:w-7"
                      >
                        <Redo2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
<<<<<<< HEAD
                    <div className="flex items-center gap-x-2 min-[380px]:gap-x-4">
                      <button
                        type="button"
                        aria-label="Transcribe audio"
=======
                    <div className="flex items-center gap-x-4">
                      <button
                        type="button"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                        onClick={() => setTranscribeOpen(true)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#C43A28] underline-offset-4 hover:underline sm:min-h-0"
                      >
                        <Upload className="h-3.5 w-3.5" />
<<<<<<< HEAD
                        <span>Transcribe<span className="hidden min-[380px]:inline"> audio</span></span>
=======
                        Transcribe audio
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                      </button>
                      <button
                        type="button"
                        onClick={() => onSourceTextChange(cleanArticleText(sourceText))}
<<<<<<< HEAD
                        className="inline-flex min-h-[34px] items-center whitespace-nowrap text-xs font-semibold text-ink-secondary underline-offset-4 hover:text-[#111315] hover:underline sm:min-h-0"
=======
                        className="inline-flex min-h-[34px] items-center whitespace-nowrap text-xs font-medium text-[#4A515A] underline-offset-4 hover:text-[#111315] hover:underline sm:min-h-0"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                      >
                        Clean spacing
                      </button>
                    </div>
                  </div>
                  <label htmlFor="narrator-article-text" className="sr-only">
                    Text to convert to speech
                  </label>
                  <textarea
                    ref={ttsTextareaRef}
                    id="narrator-article-text"
                    rows={12}
                    value={sourceText}
                    onFocus={(e) => {
                      ttsCursorRef.current = e.currentTarget.selectionStart;
                    }}
                    onClick={(e) => {
                      ttsCursorRef.current = e.currentTarget.selectionStart;
                    }}
                    onKeyUp={(e) => {
                      ttsCursorRef.current = e.currentTarget.selectionStart;
                    }}
                    onChange={(e) => {
                      ttsCursorRef.current = e.currentTarget.selectionStart;
                      onSourceTextChange(e.target.value);
                    }}
<<<<<<< HEAD
                    placeholder="Type or paste your script here, or choose a sample above."
                    className="block w-full h-[clamp(15rem,36dvh,26rem)] resize-y border-0 bg-transparent p-3 text-base leading-[1.75] text-ink placeholder:text-ink-muted sm:p-5 focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAEDF0] bg-canvas px-4 py-2.5">
=======
                    placeholder="Type or paste any script, article, voiceover line, or essay here to generate natural speech..."
                    className="block w-full resize-y border-0 bg-transparent p-5 text-[16px] leading-[1.75] text-[#111315] placeholder:text-[#9CA3AF] focus:outline-none"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAEDF0] bg-[#FAFBFD] px-4 py-2.5">
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-[11px] font-medium text-[#68707A]">
                        Insert cue:
                      </span>
                      {ttsCues.map((cue) => (
                        <button
                          key={cue.token}
                          type="button"
                          title={`${cue.note} (switches to Expressive)`}
                          onClick={() => handleInsertTtsCue(cue.token)}
                          className="font-mono min-h-[36px] whitespace-nowrap rounded-md border border-[#DFE3E8] bg-white px-2.5 py-1 text-[11px] text-[#4A515A] transition-colors hover:border-[#C43A28] hover:text-[#C43A28] sm:min-h-0"
                        >
                          {cue.token}
                        </button>
                      ))}
                      <PausePickerButton
                        compact
                        onInsertPause={handleInsertTtsPause}
                      />
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div
                        aria-hidden="true"
                        className="h-1.5 w-16 overflow-hidden rounded-full bg-[#E5E8EC]"
                      >
                        <div
                          className={`h-full transition-all duration-150 ${
                            ttsCharRatio > 0.9 ? 'bg-[#C43A28]' : 'bg-[#68707A]'
                          }`}
                          style={{ width: `${Math.round(ttsCharRatio * 100)}%` }}
                        />
                      </div>
                      <span
                        className={`font-mono tabular-nums text-[11px] ${
                          ttsCharCount > TTS_MAX_CHARS
                            ? 'font-semibold text-[#B91C1C]'
                            : 'text-[#68707A]'
                        }`}
                      >
                        {ttsCharCount.toLocaleString()} / {TTS_MAX_CHARS.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                <article
                  id="narrator-panel-proof"
                  role="tabpanel"
                  aria-labelledby="narrator-tab-proof"
                  className="space-y-5 rounded-xl border border-[#DFE3E8] bg-white p-6 sm:p-8"
                >
                  {paragraphs.length === 0 ? (
                    <p className="text-sm text-[#68707A]">
                      Type or paste text in Write &amp; Paste to preview paragraph flow, pauses, and pronunciation overrides.
                    </p>
                  ) : (
                    <>
                      {(appliedPronunciations.appliedCount > 0 || totalPauseSeconds > 0) && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAEDF0] pb-3 text-xs text-[#68707A]">
                          <span>
                            {appliedPronunciations.appliedCount > 0 && (
                              <>
                                <strong className="font-semibold text-[#111315]">
                                  {appliedPronunciations.appliedCount}
                                </strong>{' '}
                                pronunciation{' '}
                                {appliedPronunciations.appliedCount === 1
                                  ? 'override'
                                  : 'overrides'}
                              </>
                            )}
                            {appliedPronunciations.appliedCount > 0 && totalPauseSeconds > 0 && ' · '}
                            {totalPauseSeconds > 0 && (
                              <span className="font-mono tabular-nums">
                                +{formatPauseSeconds(totalPauseSeconds)} silence
                              </span>
                            )}
                          </span>
                          {appliedPronunciations.appliedCount > 0 && (
                            <button
                              type="button"
                              onClick={() => setProofShowSpoken((prev) => !prev)}
                              className="font-medium text-[#C43A28] underline-offset-4 hover:underline"
                            >
                              {proofShowSpoken ? 'Show original spelling' : 'Show spoken preview'}
                            </button>
                          )}
                        </div>
                      )}

                      {paragraphs.map((paragraph, idx) => {
                        const tokens = tokenizeForReadingProof(paragraph, pronunciationRules);
                        const isPatchingThis = patchingKey === `section:${idx}`;
                        return (
                          <div key={idx} className="group relative">
                            <p className="font-display text-[19px] leading-[1.72] text-[#1C2025]">
                              {tokens.map((token, tIdx) => {
                                if (token.type === 'text') {
                                  return <span key={tIdx}>{token.value}</span>;
                                }
                                if (token.type === 'pause') {
                                  return (
                                    <span
                                      key={tIdx}
                                      title={`Timed silence: ${formatPauseSeconds(token.seconds)}`}
                                      className="font-mono mx-1.5 inline-flex items-center gap-1 rounded border border-[#DFE3E8] bg-[#F4F6F8] px-1.5 py-0.5 align-middle text-[11px] font-medium text-[#4A515A]"
                                    >
                                      <Clock className="h-3 w-3 text-[#68707A]" />
                                      {formatPauseSeconds(token.seconds)}
                                    </span>
                                  );
                                }
                                if (token.type === 'cue') {
                                  return (
                                    <span
                                      key={tIdx}
                                      className="font-mono mx-1 inline-block rounded bg-[#F8F9FB] px-1.5 py-0.5 align-middle text-[12px] text-[#68707A]"
                                    >
                                      {token.value}
                                    </span>
                                  );
                                }
                                return (
                                  <span
                                    key={tIdx}
                                    title={`${token.original} → spoken as "${token.spokenAs}"`}
                                    onClick={() => setDictionaryOpen(true)}
                                    className="cursor-pointer border-b-2 border-dotted border-[#C43A28] pb-0.5 text-[#111315] transition-colors hover:bg-[#FDF2F0]"
                                  >
                                    {proofShowSpoken ? token.spokenAs : token.original}
                                  </span>
                                );
                              })}
                            </p>
                            {activeAudio && activeAudio.mode === 'narrator' && (
                              <button
                                type="button"
                                disabled={!canPatchAudio}
                                onClick={() => onRegenerateSection(idx)}
                                aria-label={`Re-render paragraph ${idx + 1}`}
<<<<<<< HEAD
                                className="mt-1 inline-flex items-center gap-1 rounded-md border border-[#DFE3E8] bg-canvas px-2 py-0.5 text-[11px] font-medium text-[#4A515A] transition-colors hover:border-[#C43A28] hover:text-[#C43A28] disabled:opacity-40"
=======
                                className="mt-1 inline-flex items-center gap-1 rounded-md border border-[#DFE3E8] bg-[#FAFBFD] px-2 py-0.5 text-[11px] font-medium text-[#4A515A] transition-colors hover:border-[#C43A28] hover:text-[#C43A28] disabled:opacity-40"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                              >
                                {isPatchingThis ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <RefreshCw className="h-3 w-3" />
                                )}
                                Re-render section
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </>
                  )}
                </article>
              )}
            </div>
          )}
        </div>

        {/* Right Casting & Generation Rail */}
<<<<<<< HEAD
        <aside className="min-w-0 space-y-4 lg:sticky lg:top-24">
          <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
            {/* Editorial studio header photo */}
            <div className="relative flex h-20 w-full items-center overflow-hidden bg-ink">
              {!coverFailed && (
                <img
                  src={STUDIO_COVER_URL}
                  alt=""
                  referrerPolicy="no-referrer"
                  onError={() => setCoverFailed(true)}
                  className="absolute inset-0 size-full object-cover object-center"
                />
              )}
              <h2 className="relative flex size-full items-center bg-linear-to-r from-ink/90 via-ink/65 to-transparent px-5 font-display text-[22px] font-semibold tracking-tight text-white">
                {mode === 'podcast' ? 'Host settings' : 'Voice settings'}
              </h2>
=======
        <aside className="space-y-4 lg:sticky lg:top-20">
          <div className="overflow-hidden rounded-2xl border border-[#DFE3E8] bg-white">
            {/* Editorial studio header photo */}
            <div className="relative aspect-[21/5] w-full overflow-hidden bg-[#EAECEF]">
              {!coverFailed ? (
                <img
                  src={STUDIO_COVER_URL}
                  alt="Broadcast microphone beside printed articles on a studio desk"
                  referrerPolicy="no-referrer"
                  onError={() => setCoverFailed(true)}
                  className="h-full w-full object-cover object-center"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#1F242A] text-white/70">
                  <Mic className="h-8 w-8" />
                </div>
              )}
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
            </div>

            <div className="p-4">
              {mode === 'podcast' ? (
                <div className="space-y-3">
                  <div className="divide-y divide-[#E6E9ED]">
                    <HostCard
                      host={hosts[0]}
                      label="Host A"
                      onChange={(updated) => onHostsChange([updated, hosts[1]])}
                    />
                    <HostCard
                      host={hosts[1]}
                      label="Host B"
                      onChange={(updated) => onHostsChange([hosts[0], updated])}
                    />
                  </div>
                  <PresetBar
                    label="Saved cast profiles"
                    placeholder="e.g. Morning Brief"
                    presets={castProfiles.map((p) => ({
                      id: p.id,
                      name: p.name,
                      meta: `${p.hosts[0].name} (${p.hosts[0].voice}) & ${p.hosts[1].name} (${p.hosts[1].voice})`,
                    }))}
                    onApply={onApplyCastProfile}
                    onSave={onSaveCastProfile}
                    onDelete={onDeleteCastProfile}
                  />
                </div>
              ) : (
                <div className="space-y-3.5">
                  {/* Voice quick-picker + inline preview */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
<<<<<<< HEAD
                      <span className="text-xs font-semibold text-ink-secondary">
=======
                      <span className="text-xs font-medium text-[#4A515A]">
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                        Voice
                      </span>
                      <button
                        type="button"
                        disabled={isGenerating}
                        onClick={() =>
                          onPreviewVoice(
                            selectedVoiceProfile.id,
                            selectedVoiceProfile.sampleLine,
                            narrator.stylePrompt.trim() ||
                              selectedVoiceProfile.recommendedStyle,
                            narrator.language
                          )
                        }
                        className="inline-flex min-h-[36px] items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-medium text-[#C43A28] transition-colors hover:bg-[#FDF2F0] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0 sm:py-1"
                      >
                        {isPreviewingVoice ? (
                          <>
                            <Loader2 className="h-3 w-3 animate-spin" />
                            Previewing...
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3 fill-current" />
                            Preview {selectedVoiceProfile.name}
                          </>
                        )}
                      </button>
                    </div>

                    <div
                      role="group"
                      aria-label="Select voice"
<<<<<<< HEAD
                      className="grid grid-cols-3 gap-1 rounded-lg bg-surface-muted p-1 min-[420px]:grid-cols-5"
=======
                      className="grid grid-cols-3 gap-1 rounded-lg bg-[#EAECEF] p-1 min-[420px]:grid-cols-5"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                    >
                      {VOICE_PROFILES.map((voice) => {
                        const active = narrator.voice === voice.id;
                        return (
                          <button
                            key={voice.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              onNarratorChange({ ...narrator, voice: voice.id })
                            }
                            className={`min-h-[38px] whitespace-nowrap rounded-md px-1 py-1.5 text-[11px] font-semibold transition-colors sm:text-xs ${
                              active
<<<<<<< HEAD
                                ? 'bg-white text-accent shadow-xs ring-1 ring-line'
                                : 'text-ink-secondary hover:text-accent'
=======
                                ? 'bg-white text-[#111315] shadow-xs'
                                : 'text-[#4A515A] hover:text-[#111315]'
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                            }`}
                          >
                            {voice.name}
                          </button>
                        );
                      })}
                    </div>

                    <p className="mt-1.5 text-[11px] leading-snug text-[#68707A]">
                      {selectedVoiceProfile.temperament} · {selectedVoiceProfile.register}
                    </p>
                  </div>

                  {/* Speech engine */}
                  <div>
<<<<<<< HEAD
                    <span className="mb-1.5 block text-xs font-semibold text-ink-secondary">
=======
                    <span className="mb-1.5 block text-xs font-medium text-[#4A515A]">
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                      Model
                    </span>
                    <div
                      role="group"
                      aria-label="Speech model"
<<<<<<< HEAD
                      className="grid grid-cols-2 gap-1 rounded-lg bg-surface-muted p-1"
=======
                      className="grid grid-cols-2 gap-1 rounded-lg bg-[#EAECEF] p-1"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                    >
                      {(
                        [
                          { id: 'lite', label: 'Standard Fast' },
                          { id: 'expressive', label: 'Expressive' },
                        ] as Array<{ id: NarratorEngine; label: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={narrator.engine === opt.id}
                          onClick={() =>
                            onNarratorChange({ ...narrator, engine: opt.id })
                          }
                          className={`min-h-[38px] whitespace-nowrap rounded-md px-2.5 py-2 text-xs font-semibold transition-colors ${
                            narrator.engine === opt.id
<<<<<<< HEAD
                              ? 'bg-white text-accent shadow-xs ring-1 ring-line'
                              : 'text-ink-secondary hover:text-accent'
=======
                              ? 'bg-white text-[#111315] shadow-xs'
                              : 'text-[#4A515A] hover:text-[#111315]'
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-[minmax(0,0.84fr)_minmax(0,1.16fr)]">
                    <div className="min-w-0">
                      <label
                        htmlFor="narrator-language"
<<<<<<< HEAD
                        className="mb-1.5 block text-xs font-semibold text-ink-secondary"
=======
                        className="mb-1.5 block text-xs font-medium text-[#4A515A]"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                      >
                        Language
                      </label>
                      <select
                        id="narrator-language"
                        value={narrator.language}
                        onChange={(e) =>
                          onNarratorChange({
                            ...narrator,
                            language: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-[#D4D9DF] bg-white px-2 py-2 text-[12.5px] text-[#111315] focus:border-[#C43A28] focus:outline-none sm:px-2.5 sm:text-[13px] lg:px-2 lg:text-[12.5px] xl:px-2.5 xl:text-[13px]"
                      >
                        {LANGUAGE_OPTIONS.map((lang) => (
                          <option key={lang.code} value={lang.code}>
                            {lang.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="min-w-0">
                      <label
                        htmlFor="narrator-style-preset"
<<<<<<< HEAD
                        className="mb-1.5 block text-xs font-semibold text-ink-secondary"
=======
                        className="mb-1.5 block text-xs font-medium text-[#4A515A]"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                      >
                        Style preset
                      </label>
                      <select
                        id="narrator-style-preset"
                        value={narrator.stylePresetId}
                        onChange={(e) => handleNarratorPresetChange(e.target.value)}
                        className="w-full rounded-lg border border-[#D4D9DF] bg-white px-2 py-2 text-[12.5px] text-[#111315] focus:border-[#C43A28] focus:outline-none sm:px-2.5 sm:text-[13px] lg:px-2 lg:text-[12.5px] xl:px-2.5 xl:text-[13px]"
                      >
                        {VOICE_STYLE_PRESETS.filter(
                          (p) => p.bestFor !== 'podcast'
                        ).map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="narrator-style-prompt"
<<<<<<< HEAD
                      className="mb-1.5 block text-xs font-semibold text-ink-secondary"
=======
                      className="mb-1.5 block text-xs font-medium text-[#4A515A]"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                    >
                      Delivery direction
                    </label>
                    <textarea
                      id="narrator-style-prompt"
                      rows={2}
                      maxLength={260}
                      value={narrator.stylePrompt}
                      onChange={(e) =>
                        onNarratorChange({
                          ...narrator,
                          stylePresetId: 'custom',
                          stylePrompt: e.target.value,
                        })
                      }
                      placeholder="Describe tone, pacing, warmth, and emphasis..."
                      className="w-full resize-none rounded-lg border border-[#D4D9DF] bg-white px-3 py-2 text-[13px] leading-relaxed text-[#111315] placeholder:text-[#8A929B] focus:border-[#C43A28] focus:outline-none"
                    />
                  </div>

                  <PresetBar
                    label="Saved voice presets"
                    placeholder="e.g. Late-Night Read"
                    presets={narratorPresets.map((p) => ({
                      id: p.id,
                      name: p.name,
                      meta: `${p.voice} · ${p.language} · ${p.stylePrompt}`,
                    }))}
                    onApply={onApplyNarratorPreset}
                    onSave={onSaveNarratorPreset}
                    onDelete={onDeleteNarratorPreset}
                  />
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-4 rounded-lg border border-[#F2C6C0] bg-[#FDF2F0] px-3.5 py-2.5 text-xs leading-relaxed text-[#8F2416]"
                >
                  {errorMessage}
                </div>
              )}

              <div className="mt-4 space-y-2 border-t border-[#E6E9ED] pt-4">
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={onGenerateAudio}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#C43A28] px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#A82E1E] disabled:cursor-not-allowed disabled:opacity-60"
                >
<<<<<<< HEAD
                  {!isGenerating && <AudioLines aria-hidden="true" className="size-4" />}
=======
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
                  {isGenerating && !isPreviewingVoice ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {mode === 'podcast'
                        ? 'Generating dialogue...'
                        : 'Generating speech...'}
                    </>
                  ) : mode === 'podcast' ? (
                    'Generate Dialogue Audio'
                  ) : (
                    'Generate Speech'
                  )}
                </button>

                <button
                  type="button"
                  onClick={onSaveDraft}
                  className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#D4D9DF] bg-white px-4 py-2 text-sm font-medium text-[#111315] transition-colors hover:border-[#111315] hover:bg-[#F6F7F8]"
                >
                  {savedFlash ? (
                    <>
                      <Check className="h-4 w-4 text-[#16794B]" />
                      Saved to Library
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-4 w-4" />
                      Save Draft
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          <TakeHistoryPanel
            takes={episodeTakes}
            activeTakeId={activeAudio?.takeId ?? null}
            onSelectTake={onSelectTake}
            onSetMasterTake={onSetMasterTake}
            onDeleteTake={onDeleteTake}
          />
        </aside>
      </div>

      <TranscribeModal
        isOpen={transcribeOpen}
        onClose={() => setTranscribeOpen(false)}
        targetLabel={mode === 'podcast' ? 'Article Source' : 'Text to Speech'}
        onApplyTranscript={(text, action) => {
          if (action === 'replace') {
            onSourceTextChange(text);
          } else {
            const existing = sourceText.trim();
            onSourceTextChange(existing ? `${existing}\n\n${text}` : text);
          }
          if (mode === 'podcast') {
            setSubTab('source');
          } else {
            setShowParagraphPreview(false);
          }
        }}
      />
      <PronunciationDrawer
        isOpen={dictionaryOpen}
        onClose={() => setDictionaryOpen(false)}
        rules={pronunciationRules}
        onRulesChange={onPronunciationRulesChange}
        activeScriptText={activeScriptText}
        previewVoice={mode === 'podcast' ? hosts[0].voice : narrator.voice}
        previewLanguage={mode === 'podcast' ? 'en-US' : narrator.language}
        previewStyle={mode === 'podcast' ? hosts[0].stylePrompt : narrator.stylePrompt}
        onPreviewPronunciation={onPreviewVoice}
        isPreviewing={isPreviewingVoice}
      />
      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onApply={(doc) => {
          onApplyImportedDocument(doc);
          setShowParagraphPreview(false);
        }}
      />
      <ChaptersDrawer
        open={chaptersOpen}
        onClose={() => setChaptersOpen(false)}
        chapters={chapters}
        onChaptersChange={onChaptersChange}
        onAutoSplitFromScript={onAutoSplitChapters}
        hasSourceScript={sourceText.trim().length > 0}
        gapSeconds={chapterGapSeconds}
        onGapSecondsChange={onChapterGapSecondsChange}
        isQueueRunning={isChapterQueueRunning}
        onStartQueue={onStartChapterQueue}
        onStopQueue={onStopChapterQueue}
        onRetryChapter={onRetryChapter}
        chapterAudioReadyIds={chapterAudioReadyIds}
        onDownloadChapter={onDownloadChapter}
        onDownloadCombined={onDownloadCombinedChapters}
      />
    </main>
  );
}
