import { Writer } from './components/Writer';
import { formatTurnsToRawScript, parseRawScript } from './utils/scriptUtils';
import { Sheet } from './components/Sheet';
import { lazy, Suspense } from 'react';
import {
  mixCuts,
  notify,
  report,
  put,
  saveData,
  revision,
  loadData,
  type Clip,
} from './utils/production';
import { SlidersHorizontal, History, PanelRight, Maximize2, WandSparkles } from 'lucide-react';
import { Wordmark } from './components/Wordmark';
import { useEffect, useRef, useState } from 'react';
import type {
  ActiveAudioState,
  AppView,
  AudioTakeRecord,
  AutosaveDraft,
  CastProfile,
  ChapterItem,
  DialogueTurn,
  EpisodeRecord,
  GeminiVoice,
  HostConfig,
  NarratorConfig,
  NarratorPreset,
  PronunciationRule,
  SampleTemplate,
  ScriptLength,
  ScriptTone,
  StudioMode,
} from './types/studio';
import { DEFAULT_HOSTS, DEFAULT_NARRATOR, VOICE_STYLE_PRESETS } from './data/voices';
import {
  computeTurnTimings,
  countWords,
  createDraftSnapshot,
  createTurnId,
  estimateDurationSeconds,
  getDialogueWordCount,
  sanitizeExportFilename,
} from './utils/scriptUtils';
import {
  base64ToWavBlob,
  getWavDurationSeconds,
  triggerFileDownload,
  triggerWavDownload,
} from './utils/audioUtils';
import {
  clipCaptions,
  buildDialogueCaptions,
  buildNarrationCaptions,
  formatCaptionsAsSrt,
  formatCaptionsAsVtt,
} from './utils/captionUtils';
import { sumPauseSeconds } from './utils/pronunciationUtils';
import {
  assetKeys,
  deleteEpisodeAudio,
  loadEpisodeAudio,
  loadEpisodes,
  saveEpisodeAudio,
  saveEpisodes,
} from './utils/episodeStore';
import {
  convertArticleToScript,
  synthesizeNarrationAudio,
  synthesizePodcastAudio,
} from './utils/geminiClient';
import { loadPronunciationRules, savePronunciationRules } from './utils/pronunciationStore';
import { applyPronunciationRules } from './utils/pronunciationUtils';
import { deleteTakeAudio, loadTakeAudio, loadTakes, saveTakes } from './utils/takeStore';
import {
  addTakeAndPrune,
  createAudioTakeRecord,
  getEpisodeTakes,
  promoteTakeAsMaster,
  removeTake,
  removeTakesForEpisode,
} from './utils/takeUtils';
import {
  canRedo,
  canUndo,
  createHistoryState,
  isDraftContentNonEmpty,
  pushHistory,
  redoHistory,
  undoHistory,
} from './utils/historyUtils';
import {
  clearAutosaveDraft,
  loadAutosaveDraft,
  loadCastProfiles,
  loadNarratorPresets,
  saveAutosaveDraft,
  saveCastProfiles,
  saveNarratorPresets,
} from './utils/presetStore';
import {
  createCastProfile,
  createNarratorPreset,
  removeCastProfile,
  removeNarratorPreset,
  upsertCastProfile,
  upsertNarratorPreset,
} from './utils/presetUtils';
import {
  computeNarrationSectionTimings,
  spliceSegmentIntoWav,
  splitNarrationParagraphs,
} from './utils/patchUtils';
import { autoSplitIntoChapters, concatChapterWavs } from './utils/chapterUtils';
import { TopBar } from './components/TopBar';
import { StudioWorkspace } from './components/StudioWorkspace';
import { AudioDock } from './components/AudioDock';
import { SavedLibrary } from './components/SavedLibrary';
import type { ExportFormat } from './components/ExportMenu';
import { VoiceGuide } from './components/VoiceGuide';
import { SitemapView } from './components/SitemapView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { getPathForView, resolveRouteFromPath } from './utils/sitemapUtils';

const Timeline = lazy(async () => ({ default: (await import('./components/Timeline')).Timeline }));

function makeInitialTurns(template: SampleTemplate): DialogueTurn[] {
  return template.turns.map((turn) => ({
    id: createTurnId(),
    speaker: turn.speaker,
    text: turn.text,
  }));
}

function makeEmptyTurns(): DialogueTurn[] {
  return [
    { id: createTurnId(), speaker: 'A', text: '' },
    { id: createTurnId(), speaker: 'B', text: '' },
  ];
}

export default function App() {
  const initialRoute =
    typeof window !== 'undefined'
      ? resolveRouteFromPath(window.location.pathname)
      : resolveRouteFromPath('/');

  const [activeView, setActiveView] = useState<AppView>(initialRoute.view);
  const [mode, setMode] = useState<StudioMode>(initialRoute.mode ?? 'narrator');
  const [currentEpisodeId, setCurrentEpisodeId] = useState<string | null>(null);
  const [versions, listVersions] = useState<AutosaveDraft[]>([]);
  const [collapsed, collapse] = useState(false),
    [focus, focusMode] = useState(false);
  const [selection, selectText] = useState<[number, number] | null>(null);
  const [panel, show] = useState('');
  const [segmented, segments] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const batch = useRef<AbortController | null>(null);
  const [title, setTitle] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [turns, setTurns] = useState<DialogueTurn[]>(makeEmptyTurns);
  const [hosts, setHosts] = useState<HostConfig[]>([{ ...DEFAULT_HOSTS[0] }, { ...DEFAULT_HOSTS[1] }]);
  const [narrator, setNarrator] = useState<NarratorConfig>({
    ...DEFAULT_NARRATOR,
  });

  const [scriptTone, setScriptTone] = useState<ScriptTone>('conversational');
  const [scriptLength, setScriptLength] = useState<ScriptLength>('short');
  const [includeCues, setIncludeCues] = useState(true);

  const initialSave = useRef(new Set<string>());
  function skipInitial(key: string) {
    if (initialSave.current.has(key)) return false;
    initialSave.current.add(key);
    return true;
  }
  const [episodes, setEpisodes] = useState<EpisodeRecord[]>(() => loadEpisodes());
  const [takes, setTakes] = useState<AudioTakeRecord[]>(() => loadTakes());
  const [pronunciationRules, setPronunciationRules] = useState<PronunciationRule[]>(() =>
    loadPronunciationRules(),
  );
  const [narratorPresets, setNarratorPresets] = useState<NarratorPreset[]>(() => loadNarratorPresets());
  const [castProfiles, setCastProfiles] = useState<CastProfile[]>(() => loadCastProfiles());
  const [recoverableDraft, setRecoverableDraft] = useState<AutosaveDraft | null>(() => {
    const saved = loadAutosaveDraft();
    return saved && isDraftContentNonEmpty(saved) ? saved : null;
  });
  const [history, setHistory] = useState(() =>
    createHistoryState<{
      title: string;
      sourceText: string;
      turns: DialogueTurn[];
    }>({ title: '', sourceText: '', turns: [] }),
  );
  const skipHistoryPushRef = useRef(false);
  const [patchingKey, setPatchingKey] = useState<string | null>(null);
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [chapterGapSeconds, setChapterGapSeconds] = useState(1.0);
  const [isChapterQueueRunning, setIsChapterQueueRunning] = useState(false);
  const [chapterAudioReadyIds, setChapterAudioReadyIds] = useState<Set<string>>(() => new Set());
  const chapterBlobsRef = useRef<Map<string, Blob>>(new Map());
  const cancelChapterQueueRef = useRef(false);
  const [isConverting, setIsConverting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPreviewingVoice, setIsPreviewingVoice] = useState(false);
  const [generatingLabel, setGeneratingLabel] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [voicePreviewError, setVoicePreviewError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  const [activeAudio, setActiveAudio] = useState<ActiveAudioState | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [seekRequest, setSeekRequest] = useState<{ time: number; seq: number } | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() =>
    createDraftSnapshot({
      title: '',
      sourceText: '',
      turns: [
        { id: 'init-a', speaker: 'A', text: '' },
        { id: 'init-b', speaker: 'B', text: '' },
      ],
      hosts: [{ ...DEFAULT_HOSTS[0] }, { ...DEFAULT_HOSTS[1] }],
      narrator: { ...DEFAULT_NARRATOR },
    }),
  );
  const [pendingAction, setPendingAction] = useState<{
    type: 'template';
    template: SampleTemplate;
    onApplied?: () => void;
  } | null>(null);

  const previousObjectUrlRef = useRef<string | null>(null);

  const currentSnapshot = createDraftSnapshot({
    title,
    sourceText,
    turns,
    hosts,
    narrator,
  });
  const isDraftDirty = currentSnapshot !== savedSnapshot;

  useEffect(() => {
    if (!skipInitial('Episodes')) saveEpisodes(episodes);
  }, [episodes]);

  useEffect(() => {
    if (!skipInitial('Takes')) saveTakes(takes);
  }, [takes]);

  useEffect(() => {
    if (!skipInitial('PronunciationRules')) savePronunciationRules(pronunciationRules);
  }, [pronunciationRules]);

  useEffect(() => {
    if (!skipInitial('NarratorPresets')) saveNarratorPresets(narratorPresets);
  }, [narratorPresets]);

  useEffect(() => {
    if (!skipInitial('CastProfiles')) saveCastProfiles(castProfiles);
  }, [castProfiles]);

  // Record bounded undo/redo snapshots with debounce so typing groups smoothly
  useEffect(() => {
    if (skipHistoryPushRef.current) {
      skipHistoryPushRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      setHistory((prev) =>
        pushHistory(
          prev,
          { title, sourceText, turns: turns.map((t) => ({ ...t })) },
          (a, b) =>
            a.title === b.title &&
            a.sourceText === b.sourceText &&
            a.turns.length === b.turns.length &&
            a.turns.every((t, i) => t.speaker === b.turns[i].speaker && t.text === b.turns[i].text),
        ),
      );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [title, sourceText, turns]);

  // Debounced autosave draft persistence
  useEffect(() => {
    const draftPayload: AutosaveDraft = {
      mode,
      title,
      sourceText,
      turns,
      hosts,
      narrator,
      updatedAt: new Date().toISOString(),
    };
    if (!isDraftContentNonEmpty(draftPayload)) return;
    // User started typing fresh — dismiss stale recovery prompt
    setRecoverableDraft(null);
    const timer = window.setTimeout(() => {
      saveAutosaveDraft(draftPayload);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [mode, title, sourceText, turns, hosts, narrator]);

  const historyRef = useRef(history);
  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  const handleUndo = () => {
    const prev = historyRef.current;
    if (!canUndo(prev)) return;
    const next = undoHistory(prev);
    historyRef.current = next;
    skipHistoryPushRef.current = true;
    setHistory(next);
    setTitle(next.present.title);
    setSourceText(next.present.sourceText);
    if (next.present.turns.length > 0) {
      setTurns(next.present.turns);
    }
  };

  const handleRedo = () => {
    const prev = historyRef.current;
    if (!canRedo(prev)) return;
    const next = redoHistory(prev);
    historyRef.current = next;
    skipHistoryPushRef.current = true;
    setHistory(next);
    setTitle(next.present.title);
    setSourceText(next.present.sourceText);
    if (next.present.turns.length > 0) {
      setTurns(next.present.turns);
    }
  };

  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        activeView !== 'studio' ||
        document.querySelector('dialog[open],[aria-modal=true]') ||
        e.defaultPrevented
      )
        return;
      if (e.key === 'Escape' && focus) {
        focusMode(false);
        if (document.fullscreenElement) void document.exitFullscreen();
      }
      if (e.ctrlKey || e.metaKey) {
        if (e.key.toLowerCase() === 's') {
          e.preventDefault();
          handleSaveDraft();
        }
        if (e.key === 'Enter' && !isGenerating) {
          e.preventDefault();
          if (confirm('Generate audio using Gemini quota?')) void handleGenerateAudio();
        }
      } else if (e.code === 'Space' && e.target === document.body && activeAudio) {
        e.preventDefault();
        document
          .querySelector<HTMLButtonElement>('[aria-label="Play audio"],[aria-label="Pause audio"]')
          ?.click();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  });
  useEffect(() => {
    const exit = () => {
      if (!document.fullscreenElement) focusMode(false);
    };
    document.addEventListener('fullscreenchange', exit);
    return () => document.removeEventListener('fullscreenchange', exit);
  }, []);
  // Global Undo/Redo keyboard shortcuts outside raw text inputs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeView !== 'studio' || document.querySelector('dialog[open],[aria-modal=true]')) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeView]);

  useEffect(() => {
    return () => {
      if (previousObjectUrlRef.current) {
        URL.revokeObjectURL(previousObjectUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const next = resolveRouteFromPath(window.location.pathname);
      setActiveView(next.view);
      if (next.mode) {
        setMode(next.mode);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const targetPath = getPathForView(activeView, mode);
    const route = resolveRouteFromPath(targetPath);

    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }

    document.title = route.pageTitle;
    const canonicalUrl = `${window.location.origin}${route.path}`;

    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector<HTMLMetaElement>(selector);
      if (el) el.setAttribute('content', content);
    };

    setMeta('meta[name="description"]', route.description);
    setMeta('meta[property="og:title"]', route.pageTitle);
    setMeta('meta[property="og:description"]', route.description);
    setMeta('meta[property="og:url"]', canonicalUrl);
    setMeta('meta[name="twitter:title"]', route.pageTitle);
    setMeta('meta[name="twitter:description"]', route.description);

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);
  }, [activeView, mode]);

  const handleNavigate = (nextView: AppView, nextMode?: StudioMode, hash?: string) => {
    if (hash) {
      window.history.pushState(null, '', getPathForView(nextView, nextMode ?? mode) + hash);
    }
    setActiveView(nextView);
    if (nextMode) {
      setMode(nextMode);
    }
    if (!hash) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const replaceActiveAudio = (next: ActiveAudioState) => {
    if (previousObjectUrlRef.current && previousObjectUrlRef.current !== next.audioUrl) {
      URL.revokeObjectURL(previousObjectUrlRef.current);
    }
    previousObjectUrlRef.current = next.audioUrl;
    setActiveAudio(next);
  };

  const applyTemplateNow = (template: SampleTemplate, onApplied?: () => void) => {
    const nextTurns = makeInitialTurns(template);
    const defaultHosts: HostConfig[] = [{ ...DEFAULT_HOSTS[0] }, { ...DEFAULT_HOSTS[1] }];
    const preset = VOICE_STYLE_PRESETS.find((p) => p.id === template.narratorStylePresetId);
    const nextNarrator: NarratorConfig = preset
      ? {
          ...narrator,
          stylePresetId: preset.id,
          stylePrompt: preset.prompt,
        }
      : narrator;

    setCurrentEpisodeId(null);
    resetQueue();
    setTitle(template.title);
    setSourceText(template.articleText);
    setTurns(nextTurns);
    setHosts(defaultHosts);
    setNarrator(nextNarrator);
    setSavedSnapshot(
      createDraftSnapshot({
        title: template.title,
        sourceText: template.articleText,
        turns: nextTurns,
        hosts: defaultHosts,
        narrator: nextNarrator,
      }),
    );
    onApplied?.();
  };

  const handleApplyTemplate = (template: SampleTemplate, onApplied?: () => void) => {
    if (isDraftDirty) {
      setPendingAction({ type: 'template', template, onApplied });
      return;
    }
    applyTemplateNow(template, onApplied);
  };

  const executePendingAction = () => {
    const action = pendingAction;
    setPendingAction(null);
    if (!action) return;
    applyTemplateNow(action.template, action.onApplied);
  };

  const upsertEpisodeRecord = (options: {
    id?: string;
    hasAudio: boolean;
    durationSeconds: number | null;
    engineUsed: string;
  }): EpisodeRecord => {
    const now = new Date().toISOString();
    const id = options.id ?? currentEpisodeId ?? `ep-${Date.now().toString(36)}`;
    const existing = episodes.find((e) => e.id === id);
    const wordCount = mode === 'podcast' ? getDialogueWordCount(turns) : countWords(sourceText);

    const record: EpisodeRecord = {
      ...existing,
      id,
      title: title.trim() || 'Untitled Episode',
      mode,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      sourceText,
      turns,
      hosts,
      narrator,
      wordCount,
      durationSeconds: options.durationSeconds ?? existing?.durationSeconds ?? null,
      hasAudio: options.hasAudio || Boolean(existing?.hasAudio),
      engineUsed: options.engineUsed,
    };

    if (existing) void revision(id, existing);
    void revision(id, record);
    setCurrentEpisodeId(id);
    setEpisodes((prev) => {
      const rest = prev.filter((e) => e.id !== id);
      return [record, ...rest];
    });
    setSavedSnapshot(
      createDraftSnapshot({
        title,
        sourceText,
        turns,
        hosts,
        narrator,
      }),
    );
    return record;
  };

  const handleSaveDraft = (): boolean => {
    if (!title.trim() && !sourceText.trim() && getDialogueWordCount(turns) === 0) {
      setErrorMessage('Add a title, article text, or dialogue before saving a draft.');
      return false;
    }
    setErrorMessage(null);
    const draft = upsertEpisodeRecord({
      hasAudio: false,
      durationSeconds: null,
      engineUsed:
        mode === 'podcast'
          ? 'gemini-3.8-flash-tts'
          : narrator.engine === 'expressive'
            ? 'gemini-3.8-flash-tts'
            : 'gemini-3.8-flash-lite-tts',
    });
    if (!saveEpisodes([draft, ...episodes.filter((p) => p.id !== draft.id)])) return false;
    clearAutosaveDraft();
    setRecoverableDraft(null);
    notify('Draft saved');
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1800);
    return true;
  };

  const handleConvertScript = async (): Promise<boolean> => {
    if (!sourceText.trim()) {
      setErrorMessage('Paste an article or notes in Article Source first.');
      return false;
    }
    setErrorMessage(null);
    setIsConverting(true);
    try {
      const result = await convertArticleToScript({
        articleText: sourceText,
        hosts,
        tone: scriptTone,
        length: scriptLength,
        includeCues,
      });
      if (!title.trim()) {
        setTitle(result.title);
      }
      setTurns(
        result.turns.map((turn) => ({
          id: createTurnId(),
          speaker: turn.speaker,
          text: turn.text,
        })),
      );
      return true;
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to convert article right now.');
      return false;
    } finally {
      setIsConverting(false);
    }
  };

  const handleGenerateAudio = async () => {
    if (isGenerating) return;
    controller.current = new AbortController();
    const signal = controller.current.signal;
    const progress = (i: number, n: number) =>
      setGeneratingLabel('Rendering clip ' + (i + 1) + ' of ' + n);
    setErrorMessage(null);

    if (mode === 'podcast') {
      const nonEmptyTurns = turns.filter((t) => t.text.trim().length > 0);
      if (nonEmptyTurns.length === 0) {
        setErrorMessage('Write at least one dialogue turn before generating audio.');
        return;
      }

      setIsGenerating(true);
      setGeneratingLabel('Generating dialogue...');
      try {
        const preparedTurns = nonEmptyTurns.map((turn) => ({
          ...turn,
          text: applyPronunciationRules(turn.text, pronunciationRules).output,
        }));
        const result = await synthesizePodcastAudio({
          turns: preparedTurns,
          progress,
          segmented,
          signal,
          hosts,
        });
        const wavBlob = base64ToWavBlob(result.audioBase64, result.mimeType);
        const audioUrl = URL.createObjectURL(wavBlob);
        const record = upsertEpisodeRecord({
          hasAudio: true,
          durationSeconds: null,
          engineUsed: result.model,
        });
        await put(record.id, wavBlob);
        const takeDuration = await getWavDurationSeconds(wavBlob);
        const newTake = createAudioTakeRecord({
          episodeId: record.id,
          existingTakes: takes,
          mode: 'podcast',
          voiceSummary: hosts.map((h) => (h.name || h.role) + ' (' + h.voice + ')').join(' & '),
          styleSummary: hosts.map((h) => h.stylePrompt).join(' / '),
          language: hosts.map((h) => h.language || 'auto').join(', '),
          engineUsed: result.model,
          durationSeconds: takeDuration,
          turnsSnapshot: turns.map((t) => ({ ...t })),
          hostsSnapshot: hosts.map((h) => ({ ...h })),
          isMaster: true,
        });
        const { nextTakes, prunedIds } = addTakeAndPrune(takes, newTake);
        await put('take:' + newTake.id, wavBlob);
        setTakes(nextTakes);
        if (result.cuts) await saveData('edit:' + record.id + ':' + newTake.id + ':cuts', result.cuts);
        notify('Recording ready');
        await Promise.all(prunedIds.map((pid) => deleteTakeAudio(pid)));

        replaceActiveAudio({
          episodeId: record.id,
          takeId: newTake.id,
          title: record.title,
          mode: 'podcast',
          subtitle: `Take ${newTake.takeNumber} · ${hosts.map((h) => h.name).join(' & ')}`,
          audioUrl,
          wavBlob,
          durationSeconds: takeDuration,
          turnsSnapshot: turns.map((t) => ({ ...t })),
          hostsSnapshot: hosts.map((h) => ({ ...h })),
        });
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to generate dialogue audio.');
      } finally {
        setIsGenerating(false);
        setGeneratingLabel('');
      }
    } else {
      if (!sourceText.trim()) {
        setErrorMessage('Type or paste text before generating speech.');
        return;
      }

      setIsGenerating(true);
      setGeneratingLabel('Generating speech...');
      try {
        const spokenText = applyPronunciationRules(sourceText, pronunciationRules).output;
        const result = segmented
          ? await synthesizePodcastAudio({
              hosts: [{ ...narrator, name: 'Narrator', role: 'A', avatarUrl: '' }],
              turns: Array.from(
                new Intl.Segmenter(undefined, { granularity: 'sentence' }).segment(spokenText),
                ({ segment }) => ({ id: createTurnId(), speaker: 'A', text: segment.trim() }),
              ).filter((t) => t.text),
              segmented,
              engine: narrator.engine,
              signal,
              progress,
            })
          : await synthesizeNarrationAudio({
              signal,
              text: spokenText,
              ...narrator,
              language: narrator.language,
              stylePrompt: narrator.stylePrompt,
              engine: narrator.engine,
            });
        const wavBlob = base64ToWavBlob(result.audioBase64, result.mimeType);
        const audioUrl = URL.createObjectURL(wavBlob);
        const record = upsertEpisodeRecord({
          hasAudio: true,
          durationSeconds: null,
          engineUsed: result.model,
        });
        await put(record.id, wavBlob);
        const takeDuration = await getWavDurationSeconds(wavBlob);
        const modelLabel = narrator.engine === 'expressive' ? 'Expressive' : 'Standard Fast';
        const newTake = createAudioTakeRecord({
          episodeId: record.id,
          existingTakes: takes,
          mode: 'narrator',
          voiceSummary: `${narrator.voice} · ${modelLabel}`,
          styleSummary: narrator.stylePrompt,
          language: narrator.language,
          engineUsed: result.model,
          durationSeconds: takeDuration,
          sourceSnapshot: sourceText,
          isMaster: true,
        });
        const { nextTakes, prunedIds } = addTakeAndPrune(takes, newTake);
        await put('take:' + newTake.id, wavBlob);
        setTakes(nextTakes);
        if (result.cuts) await saveData('edit:' + record.id + ':' + newTake.id + ':cuts', result.cuts);
        notify('Recording ready');
        await Promise.all(prunedIds.map((pid) => deleteTakeAudio(pid)));

        replaceActiveAudio({
          episodeId: record.id,
          takeId: newTake.id,
          title: record.title,
          mode: 'narrator',
          subtitle: `Take ${newTake.takeNumber} · ${narrator.voice} · ${narrator.language}`,
          audioUrl,
          wavBlob,
          durationSeconds: takeDuration,
          sourceSnapshot: sourceText,
        });
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to generate speech.');
      } finally {
        setIsGenerating(false);
        setGeneratingLabel('');
      }
    }
  };

  const previewCache = useRef(new Map<string, import('./utils/geminiClient').AudioTtsResponse>());
  const handlePreviewVoice = async (
    voice: GeminiVoice,
    sampleLine: string,
    style: string,
    language = 'en-US',
    delivery: import('./types/studio').Delivery = {},
  ) => {
    setVoicePreviewError(null);
    setErrorMessage(null);
    setIsPreviewingVoice(true);
    setIsGenerating(true);
    setGeneratingLabel(`Previewing ${voice}...`);
    try {
      const key = JSON.stringify([voice, sampleLine, style, language, delivery]);
      const result =
        previewCache.current.get(key) ??
        (await synthesizeNarrationAudio({
          ...delivery,
          text: sampleLine,
          voice,
          language,
          stylePrompt: style,
          engine: 'lite',
        }));
      if (previewCache.current.size >= 12) previewCache.current.clear();
      previewCache.current.set(key, result);
      const wavBlob = base64ToWavBlob(result.audioBase64, result.mimeType);
      const audioUrl = URL.createObjectURL(wavBlob);
      replaceActiveAudio({
        episodeId: null,
        title: `${voice} Voice Preview`,
        mode: 'narrator',
        subtitle: style,
        audioUrl,
        wavBlob,
        durationSeconds: 0,
      });
      setSeekRequest((prev) => ({ time: 0, seq: (prev?.seq ?? 0) + 1 }));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not generate voice preview.';
      setVoicePreviewError(message);
      setErrorMessage(message);
    } finally {
      setIsPreviewingVoice(false);
      setIsGenerating(false);
      setGeneratingLabel('');
    }
  };

  const handleAssignVoice = (target: string, voice: GeminiVoice, style: string) => {
    if (target !== 'narrator') {
      setHosts(
        hosts.map((h) =>
          h.role === target ? { ...h, voice, stylePresetId: 'custom', stylePrompt: style } : h,
        ),
      );
      setMode('podcast');
    } else {
      setNarrator({ ...narrator, voice, stylePresetId: 'custom', stylePrompt: style });
      setMode('narrator');
    }
    setActiveView('studio');
  };

  const handleOpenEpisode = async (episode: EpisodeRecord) => {
    setEpisodes((prev) => prev.map((p) => (p.id === episode.id ? { ...p, opened: Date.now() } : p)));
    resetQueue(episode.id);
    setCurrentEpisodeId(episode.id);
    setMode(episode.mode);
    setTitle(episode.title);
    setSourceText(episode.sourceText);
    setTurns(episode.turns);
    setHosts(episode.hosts);
    setNarrator(episode.narrator);
    setErrorMessage(null);
    setActiveView('studio');
    setSavedSnapshot(
      createDraftSnapshot({
        title: episode.title,
        sourceText: episode.sourceText,
        turns: episode.turns,
        hosts: episode.hosts,
        narrator: episode.narrator,
      }),
    );

    if (episode.hasAudio) {
      const epTakes = getEpisodeTakes(takes, episode.id);
      const masterTake = epTakes.find((t) => t.isMaster) ?? epTakes[0] ?? null;
      const blob =
        (masterTake ? await loadTakeAudio(masterTake.id) : null) ?? (await loadEpisodeAudio(episode.id));
      if (blob) {
        const audioUrl = URL.createObjectURL(blob);
        replaceActiveAudio({
          episodeId: episode.id,
          takeId: masterTake?.id ?? null,
          title: episode.title,
          mode: episode.mode,
          subtitle: masterTake
            ? `Take ${masterTake.takeNumber} · ${masterTake.voiceSummary}`
            : episode.mode === 'podcast'
              ? `${episode.hosts.map((h) => h.name).join(' & ')}`
              : `${episode.narrator.voice} · ${episode.narrator.language}`,
          audioUrl,
          wavBlob: blob,
          durationSeconds: masterTake?.durationSeconds || episode.durationSeconds || 0,
          turnsSnapshot: masterTake?.turnsSnapshot ?? episode.turns,
          hostsSnapshot: masterTake?.hostsSnapshot ?? episode.hosts,
          sourceSnapshot: masterTake?.sourceSnapshot ?? episode.sourceText,
        });
      }
    }
  };

  const handlePlayEpisode = async (episode: EpisodeRecord) => {
    const epTakes = getEpisodeTakes(takes, episode.id);
    const masterTake = epTakes.find((t) => t.isMaster) ?? epTakes[0] ?? null;
    const blob =
      (masterTake ? await loadTakeAudio(masterTake.id) : null) ?? (await loadEpisodeAudio(episode.id));
    if (!blob) {
      setActiveView('studio');
      setErrorMessage('Saved audio file is unavailable in this browser session. Generate it again.');
      return;
    }
    const audioUrl = URL.createObjectURL(blob);
    replaceActiveAudio({
      episodeId: episode.id,
      takeId: masterTake?.id ?? null,
      title: episode.title,
      mode: episode.mode,
      subtitle: masterTake
        ? `Take ${masterTake.takeNumber} · ${masterTake.voiceSummary}`
        : episode.mode === 'podcast'
          ? `${episode.hosts.map((h) => h.name).join(' & ')}`
          : `${episode.narrator.voice} · ${episode.narrator.language}`,
      audioUrl,
      wavBlob: blob,
      durationSeconds: masterTake?.durationSeconds || episode.durationSeconds || 0,
      turnsSnapshot: masterTake?.turnsSnapshot ?? episode.turns,
      hostsSnapshot: masterTake?.hostsSnapshot ?? episode.hosts,
      sourceSnapshot: masterTake?.sourceSnapshot ?? episode.sourceText,
    });
    setSeekRequest((prev) => ({ time: 0, seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleExportEpisode = async (episode: EpisodeRecord, format: ExportFormat) => {
    if (format === 'wav' || format === 'mp3') {
      const blob = await loadEpisodeAudio(episode.id);
      if (!blob) {
        throw new Error('Saved audio file is unavailable in this browser. Regenerate it in Studio.');
      }
      if (format === 'wav') {
        triggerWavDownload(blob, sanitizeExportFilename(episode.title, 'wav'));
        return;
      }
      const mp3Blob = await (await import('./utils/mp3Encoder')).encodeWavBlobToMp3(blob, 128);
      triggerFileDownload(mp3Blob, sanitizeExportFilename(episode.title, 'mp3'));
      return;
    }

    const master = takes.find((t) => t.episodeId === episode.id && t.isMaster);
    if (master)
      episode = {
        ...episode,
        mode: master.mode,
        sourceText: master.sourceSnapshot ?? episode.sourceText,
        turns: master.turnsSnapshot ?? episode.turns,
        hosts: master.hostsSnapshot ?? episode.hosts,
      };
    let durationSec = master?.durationSeconds || episode.durationSeconds || 0;
    if (durationSec <= 0 && episode.hasAudio) {
      const blob = await loadEpisodeAudio(episode.id);
      if (blob) {
        durationSec = await getWavDurationSeconds(blob);
      }
    }
    if (durationSec <= 0) {
      const rawText =
        episode.mode === 'podcast' ? episode.turns.map((t) => t.text).join('\n') : episode.sourceText;
      durationSec = estimateDurationSeconds(episode.wordCount) + sumPauseSeconds(rawText);
    }

    const cuts = master
      ? await loadData<Clip[]>('edit:' + episode.id + ':' + master.id + ':cuts', [])
      : [];
    const cues = cuts.length
      ? clipCaptions(cuts, episode.mode === 'podcast' ? episode.hosts : undefined)
      : episode.mode === 'podcast'
        ? buildDialogueCaptions(episode.turns, episode.hosts, durationSec)
        : buildNarrationCaptions(episode.sourceText, durationSec);
    if (cues.length === 0) {
      throw new Error('No script text is saved for this recording.');
    }

    const content = format === 'srt' ? formatCaptionsAsSrt(cues) : formatCaptionsAsVtt(cues);
    const mime = format === 'srt' ? 'application/x-subrip;charset=utf-8' : 'text/vtt;charset=utf-8';
    triggerFileDownload(
      new Blob([content], { type: mime }),
      sanitizeExportFilename(episode.title, format),
    );
  };

  const handleSelectTake = async (take: AudioTakeRecord, keepPosition = false) => {
    const blob = await loadTakeAudio(take.id);
    if (!blob) {
      setErrorMessage('Audio for this take is no longer stored in this browser.');
      return;
    }
    const previousTime = currentTime;
    const epTitle =
      episodes.find((e) => e.id === take.episodeId)?.title || title.trim() || 'Untitled Episode';
    const audioUrl = URL.createObjectURL(blob);
    replaceActiveAudio({
      episodeId: take.episodeId,
      takeId: take.id,
      title: epTitle,
      mode: take.mode,
      subtitle: `Take ${take.takeNumber} · ${take.voiceSummary}`,
      audioUrl,
      wavBlob: blob,
      durationSeconds: take.durationSeconds,
      sourceSnapshot: take.sourceSnapshot ?? sourceText,
      turnsSnapshot: take.turnsSnapshot ?? turns,
      hostsSnapshot: take.hostsSnapshot ?? hosts,
    });
    const nextTime = keepPosition && previousTime > 0 ? previousTime : 0;
    setSeekRequest((prev) => ({ time: nextTime, seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleSetMasterTake = async (takeId: string) => {
    const target = takes.find((t) => t.id === takeId);
    if (!target) return;
    const blob = await loadTakeAudio(target.id);
    if (blob) {
      await saveEpisodeAudio(target.episodeId, blob);
    }
    setTakes((prev) => promoteTakeAsMaster(prev, target.episodeId, target.id));
    setEpisodes((prev) =>
      prev.map((ep) =>
        ep.id === target.episodeId
          ? {
              ...ep,
              hasAudio: true,
              durationSeconds: target.durationSeconds || ep.durationSeconds,
              engineUsed: target.engineUsed,
              updatedAt: new Date().toISOString(),
            }
          : ep,
      ),
    );
  };

  const handleDeleteTake = async (takeId: string) => {
    const { nextTakes, promotedMaster } = removeTake(takes, takeId);
    setTakes(nextTakes);
    await deleteTakeAudio(takeId);
    if (promotedMaster) {
      const masterBlob = await loadTakeAudio(promotedMaster.id);
      if (masterBlob) {
        await saveEpisodeAudio(promotedMaster.episodeId, masterBlob);
      }
      setEpisodes((prev) =>
        prev.map((ep) =>
          ep.id === promotedMaster.episodeId
            ? {
                ...ep,
                durationSeconds: promotedMaster.durationSeconds || ep.durationSeconds,
                engineUsed: promotedMaster.engineUsed,
              }
            : ep,
        ),
      );
    }
    if (activeAudio?.takeId === takeId) {
      setActiveAudio((prev) => (prev ? { ...prev, takeId: null } : null));
    }
  };

  const handleDeleteEpisode = async (id: string) => {
    const { nextTakes, removedIds } = removeTakesForEpisode(takes, id);
    setTakes(nextTakes);
    setEpisodes((prev) => prev.filter((e) => e.id !== id));
    if (currentEpisodeId === id) {
      setCurrentEpisodeId(null);
    }
    await deleteEpisodeAudio(id);

    for (const key of await assetKeys())
      if (key.startsWith('edit:' + id + ':') || key === 'history:' + id) await deleteEpisodeAudio(key);
    await Promise.all(removedIds.map((tid) => deleteTakeAudio(tid)));
  };

  const handleDurationResolved = (duration: number) => {
    if (!activeAudio?.episodeId || !Number.isFinite(duration) || duration <= 0) return;
    if (
      Math.abs(activeAudio.durationSeconds - duration) < 0.001 &&
      episodes.find((ep) => ep.id === activeAudio.episodeId)?.durationSeconds === duration
    )
      return;
    const epId = activeAudio.episodeId;
    const resolvedTakeId = activeAudio.takeId;
    setActiveAudio((prev) =>
      prev && prev.episodeId === epId && prev.durationSeconds !== duration
        ? { ...prev, durationSeconds: duration }
        : prev,
    );
    setEpisodes((prev) =>
      prev.map((ep) => (ep.id === epId ? { ...ep, durationSeconds: duration } : ep)),
    );
    if (resolvedTakeId) {
      setTakes((prev) =>
        prev.map((t) => (t.id === resolvedTakeId ? { ...t, durationSeconds: duration } : t)),
      );
    }
  };

  const handleRestoreDraft = () => {
    if (!recoverableDraft) return;
    setMode(recoverableDraft.mode);
    setTitle(recoverableDraft.title);
    setSourceText(recoverableDraft.sourceText);
    if (recoverableDraft.turns.length > 0) setTurns(recoverableDraft.turns);
    setHosts(recoverableDraft.hosts);
    setNarrator(recoverableDraft.narrator);
    setRecoverableDraft(null);
    setErrorMessage(null);
  };

  const handleDiscardDraft = () => {
    clearAutosaveDraft();
    setRecoverableDraft(null);
  };

  const handleSaveNarratorPreset = (name: string) => {
    const preset = createNarratorPreset(name, narrator);
    setNarratorPresets((prev) => upsertNarratorPreset(prev, preset));
  };

  const handleApplyNarratorPreset = (id: string) => {
    const found = narratorPresets.find((p) => p.id === id);
    if (!found) return;
    setNarrator({
      emotion: found.emotion,
      speed: found.speed,
      pitch: found.pitch,
      voice: found.voice,
      engine: found.engine,
      language: found.language,
      stylePresetId: found.stylePresetId,
      stylePrompt: found.stylePrompt,
    });
  };

  const handleDeleteNarratorPreset = (id: string) => {
    setNarratorPresets((prev) => removeNarratorPreset(prev, id));
  };

  const handleSaveCastProfile = (name: string) => {
    const profile = createCastProfile(name, hosts, scriptTone, scriptLength, includeCues);
    setCastProfiles((prev) => upsertCastProfile(prev, profile));
  };

  const handleApplyCastProfile = (id: string) => {
    const found = castProfiles.find((p) => p.id === id);
    if (!found) return;
    setHosts([
      ...found.hosts,
      ...hosts.filter(
        (h) => !found.hosts.some((f) => f.role === h.role) && turns.some((t) => t.speaker === h.role),
      ),
    ]);
    setScriptTone(found.scriptTone);
    setScriptLength(found.scriptLength);
    setIncludeCues(found.includeCues);
  };

  const handleDeleteCastProfile = (id: string) => {
    setCastProfiles((prev) => removeCastProfile(prev, id));
  };

  const handleApplyImportedDocument = (doc: { title: string; text: string }) => {
    if (doc.title) setTitle(doc.title);
    setSourceText(doc.text);
    setMode('narrator');
    setErrorMessage(null);
  };

  const savePatchedTake = async (
    newWavBlob: Blob,
    label: string,
    modeForTake: StudioMode,
    edited?: Clip[],
    cross = 0,
  ) => {
    const record = upsertEpisodeRecord({
      hasAudio: true,
      durationSeconds: null,
      engineUsed: edited ? 'timeline-mix' : 'patched-wav',
    });
    const script = edited
      ? edited
          .filter((x) => !x.gap)
          .map((c) => c.text)
          .join(' ')
      : sourceText;
    const dialogue = edited
      ? edited
          .filter((x) => !x.gap)
          .map((c) => ({ id: createTurnId(), text: c.text, speaker: c.role || 'A' }))
      : turns;
    await put(record.id, newWavBlob);
    const takeDuration = await getWavDurationSeconds(newWavBlob);
    const newTake = createAudioTakeRecord({
      episodeId: record.id,
      existingTakes: takes,
      mode: modeForTake,
      voiceSummary: label,
      styleSummary: modeForTake === 'podcast' ? 'Patched turn' : 'Patched section',
      language:
        modeForTake === 'podcast'
          ? hosts.map((h) => h.language || 'auto').join(', ')
          : narrator.language,
      engineUsed: 'gemini-3.8-flash-tts',
      durationSeconds: takeDuration,
      sourceSnapshot: modeForTake === 'narrator' ? script : undefined,
      turnsSnapshot: modeForTake === 'podcast' ? dialogue.map((t) => ({ ...t })) : undefined,
      hostsSnapshot: modeForTake === 'podcast' ? hosts.map((h) => ({ ...h })) : undefined,
      isMaster: true,
    });
    const { nextTakes, prunedIds } = addTakeAndPrune(takes, newTake);
    await put('take:' + newTake.id, newWavBlob);
    if (edited) await saveData('edit:' + record.id + ':' + newTake.id + ':cuts', mixCuts(edited, cross));
    setTakes(nextTakes);
    await Promise.all(prunedIds.map((pid) => deleteTakeAudio(pid)));

    const audioUrl = URL.createObjectURL(newWavBlob);
    replaceActiveAudio({
      episodeId: record.id,
      takeId: newTake.id,
      title: record.title,
      mode: modeForTake,
      subtitle: `Take ${newTake.takeNumber} · ${label}`,
      audioUrl,
      wavBlob: newWavBlob,
      durationSeconds: takeDuration,
      sourceSnapshot: modeForTake === 'narrator' ? script : undefined,
      turnsSnapshot: modeForTake === 'podcast' ? dialogue.map((t) => ({ ...t })) : undefined,
      hostsSnapshot: modeForTake === 'podcast' ? hosts.map((h) => ({ ...h })) : undefined,
    });
  };

  const handleRegenerateTurn = async (turnId: string) => {
    if (!activeAudio || activeAudio.episodeId !== currentEpisodeId || activeAudio.mode !== 'podcast')
      return;
    const idx = turns.findIndex((t) => t.id === turnId);
    if (idx < 0 || !turns[idx].text.trim()) return;

    const totalDur =
      activeAudio.durationSeconds > 0
        ? activeAudio.durationSeconds
        : await getWavDurationSeconds(activeAudio.wavBlob);
    const timings = computeTurnTimings(turns, Math.max(0.5, totalDur));
    const timing = timings[idx];
    if (!timing) return;

    const turn = turns[idx];
    const host = hosts.find((h) => h.role === turn.speaker)!;
    setPatchingKey(`turn:${turnId}`);
    setErrorMessage(null);
    try {
      const spokenText = applyPronunciationRules(turn.text, pronunciationRules).output;
      const result = await synthesizeNarrationAudio({
        text: spokenText,
        ...host,
        language: host.language ?? 'auto',
        stylePrompt: host.stylePrompt,
        engine: 'expressive',
      });
      const replBlob = base64ToWavBlob(result.audioBase64, result.mimeType);
      const [origBuf, replBuf] = await Promise.all([
        activeAudio.wavBlob.arrayBuffer(),
        replBlob.arrayBuffer(),
      ]);
      const spliced = spliceSegmentIntoWav(
        new Uint8Array(origBuf),
        new Uint8Array(replBuf),
        timing.startSec,
        timing.endSec,
        10,
      );
      if (!spliced) {
        throw new Error(
          'Could not splice this line into the existing audio format. Regenerate the full dialogue.',
        );
      }
      const patchedBlob = new Blob([spliced.slice().buffer as ArrayBuffer], { type: 'audio/wav' });
      await savePatchedTake(patchedBlob, `${host.name || host.voice} (Patched)`, 'podcast');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to re-render dialogue turn.');
    } finally {
      setPatchingKey(null);
    }
  };

  const handleRegenerateSection = async (sectionIndex: number) => {
    if (!activeAudio || activeAudio.episodeId !== currentEpisodeId || activeAudio.mode !== 'narrator')
      return;
    const paragraphs = splitNarrationParagraphs(sourceText);
    const targetText = paragraphs[sectionIndex];
    if (!targetText) return;

    const totalDur =
      activeAudio.durationSeconds > 0
        ? activeAudio.durationSeconds
        : await getWavDurationSeconds(activeAudio.wavBlob);
    const timings = computeNarrationSectionTimings(paragraphs, Math.max(0.5, totalDur));
    const timing = timings[sectionIndex];
    if (!timing) return;

    setPatchingKey(`section:${sectionIndex}`);
    setErrorMessage(null);
    try {
      const spokenText = applyPronunciationRules(targetText, pronunciationRules).output;
      const result = await synthesizeNarrationAudio({
        text: spokenText,
        ...narrator,
        language: narrator.language,
        stylePrompt: narrator.stylePrompt,
        engine: narrator.engine,
      });
      const replBlob = base64ToWavBlob(result.audioBase64, result.mimeType);
      const [origBuf, replBuf] = await Promise.all([
        activeAudio.wavBlob.arrayBuffer(),
        replBlob.arrayBuffer(),
      ]);
      const spliced = spliceSegmentIntoWav(
        new Uint8Array(origBuf),
        new Uint8Array(replBuf),
        timing.startSec,
        timing.endSec,
        10,
      );
      if (!spliced) {
        throw new Error(
          'Could not splice this section into the existing audio format. Regenerate the full narration.',
        );
      }
      const patchedBlob = new Blob([spliced.slice().buffer as ArrayBuffer], { type: 'audio/wav' });
      await savePatchedTake(patchedBlob, `${narrator.voice} (Patched §${sectionIndex + 1})`, 'narrator');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to re-render section.');
    } finally {
      setPatchingKey(null);
    }
  };

  const queueProject = useRef('');
  const queueEpoch = useRef(0);
  async function resetQueue(id = '') {
    const epoch = ++queueEpoch.current;
    batch.current?.abort();
    cancelChapterQueueRef.current = true;
    queueProject.current = id;
    setChapters([]);
    chapterBlobsRef.current.clear();
    setChapterAudioReadyIds(new Set());
    setChapterGapSeconds(1);
    if (!id) return;
    const prefix = 'edit:' + id + ':batch:';
    const saved = await loadData<{ items: ChapterItem[]; gap: number } | null>(prefix + 'queue', null);
    if (!saved || queueEpoch.current !== epoch) return;
    const blobs = new Map<string, Blob>();
    for (const item of saved.items) {
      const blob = await loadEpisodeAudio(prefix + item.id);
      if (blob) {
        blobs.set(item.id, blob);
        item.status = 'done';
        item.durationSeconds = await getWavDurationSeconds(blob);
      } else item.status = 'idle';
    }
    if (queueEpoch.current !== epoch) return;
    chapterBlobsRef.current = blobs;
    setChapterAudioReadyIds(new Set(blobs.keys()));
    setChapterGapSeconds(saved.gap);
    setChapters(saved.items);
  }
  function editQueue(items: ChapterItem[]) {
    const prefix = 'edit:' + queueProject.current + ':batch:';
    for (const old of chapters) {
      if (!items.some((c) => c.id === old.id && c.text === old.text)) {
        chapterBlobsRef.current.delete(old.id);
        if (queueProject.current) void deleteEpisodeAudio(prefix + old.id);
      }
    }
    setChapterAudioReadyIds(new Set(chapterBlobsRef.current.keys()));
    setChapters(items);
    if (queueProject.current)
      void saveData(prefix + 'queue', { items, gap: chapterGapSeconds }).catch(report);
  }
  const handleAutoSplitChapters = () => {
    const split = autoSplitIntoChapters(sourceText);
    chapterBlobsRef.current.clear();
    setChapterAudioReadyIds(new Set());
    editQueue(split);
  };

  const renderSingleChapter = async (chapter: ChapterItem): Promise<boolean> => {
    setChapters((prev) =>
      prev.map((c) => (c.id === chapter.id ? { ...c, status: 'generating', error: undefined } : c)),
    );
    try {
      const spoken = applyPronunciationRules(chapter.text, pronunciationRules).output;
      const result = await synthesizeNarrationAudio({
        text: spoken,
        signal: batch.current?.signal,
        ...narrator,
        language: narrator.language,
        stylePrompt: narrator.stylePrompt,
        engine: narrator.engine,
      });
      const blob = base64ToWavBlob(result.audioBase64, result.mimeType);
      const dur = await getWavDurationSeconds(blob);
      if (batch.current?.signal.aborted) return false;
      await put('edit:' + queueProject.current + ':batch:' + chapter.id, blob);
      if (batch.current?.signal.aborted) return false;
      chapterBlobsRef.current.set(chapter.id, blob);
      setChapterAudioReadyIds(new Set(chapterBlobsRef.current.keys()));
      setChapters((prev) =>
        prev.map((c) => (c.id === chapter.id ? { ...c, status: 'done', durationSeconds: dur } : c)),
      );
      return true;
    } catch (err) {
      setChapters((prev) =>
        prev.map((c) =>
          c.id === chapter.id
            ? {
                ...c,
                status: 'error',
                error: err instanceof Error ? err.message : 'Render failed',
              }
            : c,
        ),
      );
      return false;
    }
  };

  const handleStartChapterQueue = async () => {
    const pending = chapters.filter((c) => c.text.trim().length > 0);
    if (pending.length === 0) return;
    const record = upsertEpisodeRecord({
      hasAudio: false,
      durationSeconds: null,
      engineUsed: 'chapter-queue',
    });
    queueProject.current = record.id;
    batch.current = new AbortController();
    cancelChapterQueueRef.current = false;
    setIsChapterQueueRunning(true);
    setChapters((prev) =>
      prev.map((c) =>
        c.text.trim().length > 0 && !chapterBlobsRef.current.has(c.id)
          ? { ...c, status: 'queued', error: undefined }
          : c,
      ),
    );
    try {
      await saveData('edit:' + record.id + ':batch:queue', { items: chapters, gap: chapterGapSeconds });
    } catch (e) {
      report(e);
      setIsChapterQueueRunning(false);
      return;
    }
    for (const ch of pending) {
      if (cancelChapterQueueRef.current) break;
      if (chapterBlobsRef.current.has(ch.id)) continue;
      await renderSingleChapter(ch);
    }
    setChapters((prev) =>
      prev.map((c) =>
        c.status === 'queued' || c.status === 'generating' ? { ...c, status: 'idle' } : c,
      ),
    );
    setIsChapterQueueRunning(false);
  };

  const handleStopChapterQueue = () => {
    cancelChapterQueueRef.current = true;
    batch.current?.abort();
  };

  const handleRetryChapter = async (chapterId: string) => {
    const target = chapters.find((c) => c.id === chapterId);
    if (!target) return;
    setIsChapterQueueRunning(true);
    batch.current = new AbortController();
    await renderSingleChapter(target);
    setIsChapterQueueRunning(false);
  };

  const handleDownloadChapter = (chapter: ChapterItem) => {
    const blob = chapterBlobsRef.current.get(chapter.id);
    if (!blob) return;
    triggerWavDownload(blob, sanitizeExportFilename(chapter.title, 'wav'));
  };

  const handleDownloadCombinedChapters = async () => {
    const buffers: Uint8Array[] = [];
    for (const ch of chapters) {
      const blob = chapterBlobsRef.current.get(ch.id);
      if (blob) {
        buffers.push(new Uint8Array(await blob.arrayBuffer()));
      }
    }
    const merged = concatChapterWavs(buffers, chapterGapSeconds);
    if (!merged) {
      setErrorMessage('Could not combine chapter WAV files.');
      return;
    }
    const combinedBlob = new Blob([merged.slice().buffer as ArrayBuffer], { type: 'audio/wav' });
    triggerWavDownload(
      combinedBlob,
      sanitizeExportFilename(`${title.trim() || 'Voicepress'} Combined`, 'wav'),
    );
  };

  return (
    <div
      data-focus={focus}
      data-collapsed={collapsed || focus}
      className="workbench flex min-h-dvh flex-col bg-canvas text-ink"
    >
      <TopBar activeView={activeView} onSelectView={setActiveView} savedCount={episodes.length} />

      <div className="flex-1">
        {activeView === 'studio' && (
          <StudioWorkspace
            tools={
              <div className="vp mb-4 flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    const editor = document.querySelector<HTMLTextAreaElement>('#narrator-article-text');
                    selectText(
                      mode === 'narrator' && editor && editor.selectionEnd > editor.selectionStart
                        ? [editor.selectionStart, editor.selectionEnd]
                        : null,
                    );
                    show('Write');
                  }}
                >
                  <WandSparkles size={15} />
                  AI tools & templates
                </button>
                <button
                  onClick={async () => {
                    listVersions(
                      currentEpisodeId ? await loadData('history:' + currentEpisodeId, []) : [],
                    );
                    show('History');
                  }}
                >
                  <History size={15} />
                  Versions
                </button>
                {activeAudio?.episodeId &&
                  activeAudio.episodeId === currentEpisodeId &&
                  activeAudio.mode === mode && (
                    <button
                      onClick={() => {
                        document
                          .querySelector<HTMLAudioElement>('section[aria-label="Audio player"] audio')
                          ?.pause();
                        show('Timeline');
                      }}
                    >
                      <SlidersHorizontal size={15} />
                      Timeline
                    </button>
                  )}
                <button
                  aria-label={collapsed ? 'Show voice settings' : 'Hide voice settings'}
                  aria-expanded={!collapsed}
                  onClick={() => collapse(!collapsed)}
                >
                  <PanelRight size={15} />
                  {collapsed ? 'Show settings' : 'Settings'}
                </button>
                <button
                  aria-label={focus ? 'Exit focus mode' : 'Focus mode'}
                  onClick={() => {
                    if (focus && document.fullscreenElement) void document.exitFullscreen();
                    if (!focus) void document.documentElement.requestFullscreen?.().catch(() => {});
                    focusMode(!focus);
                  }}
                >
                  <Maximize2 size={15} />
                  {focus ? 'Exit focus' : 'Focus'}
                </button>
                <label
                  className="flex items-center gap-2"
                  title="One request per sentence or turn. Up to 40 clips."
                >
                  <input
                    type="checkbox"
                    checked={segmented}
                    onChange={(e) => segments(e.target.checked)}
                  />
                  Generate separate clips
                </label>
                {isGenerating && !isPreviewingVoice && (
                  <button onClick={() => controller.current?.abort()}>Cancel generation</button>
                )}
              </div>
            }
            mode={mode}
            onModeChange={setMode}
            title={title}
            onTitleChange={setTitle}
            sourceText={sourceText}
            onSourceTextChange={setSourceText}
            turns={turns}
            onTurnsChange={setTurns}
            hosts={hosts}
            onHostsChange={setHosts}
            narrator={narrator}
            onNarratorChange={setNarrator}
            scriptTone={scriptTone}
            onScriptToneChange={setScriptTone}
            scriptLength={scriptLength}
            onScriptLengthChange={setScriptLength}
            includeCues={includeCues}
            onIncludeCuesChange={setIncludeCues}
            onApplyTemplate={handleApplyTemplate}
            onConvertScript={handleConvertScript}
            isConverting={isConverting}
            onGenerateAudio={handleGenerateAudio}
            isGenerating={isGenerating}
            onPreviewVoice={handlePreviewVoice}
            isPreviewingVoice={isPreviewingVoice}
            errorMessage={errorMessage}
            onClearError={() => setErrorMessage(null)}
            onSaveDraft={handleSaveDraft}
            savedFlash={savedFlash}
            activeAudio={activeAudio}
            currentTime={currentTime}
            onSeekToTime={(time) => setSeekRequest((prev) => ({ time, seq: (prev?.seq ?? 0) + 1 }))}
            pronunciationRules={pronunciationRules}
            onPronunciationRulesChange={setPronunciationRules}
            episodeTakes={getEpisodeTakes(takes, currentEpisodeId)}
            onSelectTake={handleSelectTake}
            onSetMasterTake={handleSetMasterTake}
            onDeleteTake={handleDeleteTake}
            canUndo={canUndo(history)}
            canRedo={canRedo(history)}
            onUndo={handleUndo}
            onRedo={handleRedo}
            recoverableDraft={recoverableDraft}
            onRestoreDraft={handleRestoreDraft}
            onDiscardDraft={handleDiscardDraft}
            narratorPresets={narratorPresets}
            onSaveNarratorPreset={handleSaveNarratorPreset}
            onApplyNarratorPreset={handleApplyNarratorPreset}
            onDeleteNarratorPreset={handleDeleteNarratorPreset}
            castProfiles={castProfiles}
            onSaveCastProfile={handleSaveCastProfile}
            onApplyCastProfile={handleApplyCastProfile}
            onDeleteCastProfile={handleDeleteCastProfile}
            patchingKey={patchingKey}
            onRegenerateTurn={handleRegenerateTurn}
            onRegenerateSection={handleRegenerateSection}
            chapters={chapters}
            onChaptersChange={editQueue}
            onAutoSplitChapters={handleAutoSplitChapters}
            chapterGapSeconds={chapterGapSeconds}
            onChapterGapSecondsChange={setChapterGapSeconds}
            isChapterQueueRunning={isChapterQueueRunning}
            onStartChapterQueue={handleStartChapterQueue}
            onStopChapterQueue={handleStopChapterQueue}
            onRetryChapter={handleRetryChapter}
            chapterAudioReadyIds={chapterAudioReadyIds}
            onDownloadChapter={handleDownloadChapter}
            onDownloadCombinedChapters={handleDownloadCombinedChapters}
            onApplyImportedDocument={handleApplyImportedDocument}
          />
        )}

        {activeView === 'library' && (
          <SavedLibrary
            episodes={episodes}
            change={(p) => setEpisodes((prev) => prev.map((x) => (x.id === p.id ? p : x)))}
            backup={async (p) => {
              await (await import('./utils/archive')).backup(p ? [p] : episodes, takes, !p);
              notify('Backup prepared');
            }}
            restore={async (input) => {
              const result = await (await import('./utils/archive')).restore(input, episodes, takes);
              setEpisodes((prev) => [...result.projects, ...prev]);
              setTakes((prev) => [...result.takes, ...prev]);
              setPronunciationRules(loadPronunciationRules());
              setCastProfiles(loadCastProfiles());
              setNarratorPresets(loadNarratorPresets());
              notify(input instanceof File ? 'Backup restored as copies' : 'Project duplicated');
            }}
            onOpenEpisode={handleOpenEpisode}
            onPlayEpisode={handlePlayEpisode}
            onExportEpisode={handleExportEpisode}
            onDeleteEpisode={handleDeleteEpisode}
            onGoToStudio={() => setActiveView('studio')}
          />
        )}

        {activeView === 'voices' && (
          <VoiceGuide
            assignedVoices={{
              narrator: narrator.voice,
              ...Object.fromEntries(hosts.map((h) => [h.role, h.voice])),
            }}
            onPreviewVoice={handlePreviewVoice}
            onAssignVoice={handleAssignVoice}
            previewError={voicePreviewError}
          />
        )}

        {activeView === 'sitemap' && <SitemapView onNavigate={handleNavigate} />}
      </div>

      {panel === 'Write' && (
        <Sheet title={selection ? 'Edit selected text' : 'Writing tools'} close={() => show('')}>
          <Writer
            source={
              mode === 'podcast'
                ? formatTurnsToRawScript(turns, hosts)
                : selection
                  ? sourceText.slice(...selection)
                  : sourceText
            }
            cast={mode === 'podcast' ? hosts.map((h) => h.name) : []}
            apply={(text, emotion, dialogue) => {
              if ((sourceText.trim() || turns.some((t) => t.text.trim())) && !handleSaveDraft()) return;
              if (dialogue) {
                setMode('podcast');
                setTurns(parseRawScript(text, hosts));
                if (emotion) setHosts(hosts.map((h) => ({ ...h, emotion })));
              } else {
                setSourceText(
                  selection
                    ? sourceText.slice(0, selection[0]) + text + sourceText.slice(selection[1])
                    : text,
                );
                if (emotion) setNarrator({ ...narrator, emotion });
              }
              show('');
              notify('Suggestion applied');
            }}
          />
        </Sheet>
      )}
      {panel === 'History' && (
        <Sheet title="Script versions" close={() => show('')}>
          {!versions.length && <p>Save a draft to start version history.</p>}
          {versions.map((d, i) => (
            <div key={i} className="mb-3 rounded-xl border border-line p-3">
              <strong>
                {d.title} · {new Date(d.updatedAt).toLocaleString()}
              </strong>
              <p className="my-2 max-h-32 overflow-auto whitespace-pre-wrap">
                {d.mode === 'podcast' ? formatTurnsToRawScript(d.turns, d.hosts) : d.sourceText}
              </p>
              <button
                onClick={() => {
                  handleSaveDraft();
                  setMode(d.mode);
                  setTitle(d.title);
                  setSourceText(d.sourceText);
                  setTurns(d.turns);
                  setHosts(d.hosts);
                  setNarrator(d.narrator);
                  show('');
                  notify('Version restored to editor');
                }}
              >
                Restore to editor
              </button>
            </div>
          ))}
        </Sheet>
      )}
      {panel === 'Timeline' && activeAudio && (
        <Sheet title="Timeline" close={() => show('')}>
          <Suspense fallback={<p role="status">Opening timeline…</p>}>
          <Timeline
            audio={activeAudio}
            generate={async (text, role) => {
              const config =
                mode === 'podcast' ? (hosts.find((h) => h.role === role) ?? hosts[0]) : narrator;
              const res = await synthesizeNarrationAudio({
                ...config,
                text: applyPronunciationRules(text, pronunciationRules).output,
                language: config.language ?? 'auto',
                engine: mode === 'podcast' ? 'expressive' : narrator.engine,
              });
              return base64ToWavBlob(res.audioBase64, res.mimeType);
            }}
            save={async (blob, clips, cross) => {
              await savePatchedTake(blob, 'Timeline mix', mode, clips, cross);
              show('');
              notify('Mix saved as a new take');
            }}
          />
          </Suspense>
        </Sheet>
      )}
      <AudioDock
        activeAudio={activeAudio}
        isGenerating={isGenerating}
        generatingLabel={generatingLabel}
        currentTime={currentTime}
        onTimeUpdate={setCurrentTime}
        onDurationResolved={handleDurationResolved}
        seekRequest={seekRequest}
      />

      <nav
        aria-label="Site directory"
        className="border-t border-line bg-surface px-4 pb-[env(safe-area-inset-bottom,0px)] sm:px-6 lg:px-8"
      >
        <div className="mx-auto flex max-w-[1216px] flex-col gap-3 py-5 text-[13px] font-medium text-ink-secondary lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:py-6 2xl:max-w-[1376px]">
          <Wordmark />
          <div className="grid grid-cols-2 items-center gap-x-2 sm:flex sm:gap-6">
            {(
              [
                ['Text to Speech', '/', 'studio', 'narrator'],
                ['Dialogue', '/dialogue', 'studio', 'podcast'],
                ['Voice Guide', '/voices', 'voices', undefined],
                ['Saved Audio', '/saved', 'library', undefined],
              ] as const
            ).map(([label, href, view, studioMode]) => (
              <a
                key={href}
                href={href}
                aria-current={
                  activeView === view && (!studioMode || studioMode === mode) ? 'page' : undefined
                }
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  handleNavigate(view, studioMode);
                }}
                className="inline-flex min-h-11 items-center transition-colors hover:text-accent aria-[current=page]:font-semibold aria-[current=page]:text-accent"
              >
                {label}
              </a>
            ))}
          </div>
          <div className="flex empty:hidden">
            <PWAInstallButton variant="footer" />
          </div>
        </div>
      </nav>

      <OfflineIndicator />

      <ConfirmDialog
        isOpen={pendingAction !== null}
        title="Discard unsaved changes?"
        description={
          pendingAction
            ? `Loading "${pendingAction.template.label}" will replace your current edits and reset host names to default.`
            : ''
        }
        confirmLabel="Discard & Load"
        secondaryLabel="Save & Continue"
        onCancel={() => setPendingAction(null)}
        onSecondary={() => {
          const saved = handleSaveDraft();
          if (saved) {
            executePendingAction();
          } else {
            setPendingAction(null);
            setActiveView('studio');
          }
        }}
        onConfirm={executePendingAction}
      />
    </div>
  );
}
