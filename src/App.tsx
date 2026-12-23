<<<<<<< HEAD
import { Wordmark } from './components/Wordmark';
=======
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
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
import {
  DEFAULT_HOSTS,
  DEFAULT_NARRATOR,
  VOICE_STYLE_PRESETS,
} from './data/voices';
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
  buildDialogueCaptions,
  buildNarrationCaptions,
  formatCaptionsAsSrt,
  formatCaptionsAsVtt,
} from './utils/captionUtils';
import { encodeWavBlobToMp3 } from './utils/mp3Encoder';
import { sumPauseSeconds } from './utils/pronunciationUtils';
import {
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
import {
  loadPronunciationRules,
  savePronunciationRules,
} from './utils/pronunciationStore';
import { applyPronunciationRules } from './utils/pronunciationUtils';
import {
  deleteTakeAudio,
  loadTakeAudio,
  loadTakes,
  saveTakeAudio,
  saveTakes,
} from './utils/takeStore';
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
import {
  autoSplitIntoChapters,
  concatChapterWavs,
} from './utils/chapterUtils';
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
import {
  getPathForView,
  resolveRouteFromPath,
} from './utils/sitemapUtils';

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
  const [title, setTitle] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [turns, setTurns] = useState<DialogueTurn[]>(makeEmptyTurns);
  const [hosts, setHosts] = useState<[HostConfig, HostConfig]>([
    { ...DEFAULT_HOSTS[0] },
    { ...DEFAULT_HOSTS[1] },
  ]);
  const [narrator, setNarrator] = useState<NarratorConfig>({
    ...DEFAULT_NARRATOR,
  });

  const [scriptTone, setScriptTone] = useState<ScriptTone>('conversational');
  const [scriptLength, setScriptLength] = useState<ScriptLength>('short');
  const [includeCues, setIncludeCues] = useState(true);

  const [episodes, setEpisodes] = useState<EpisodeRecord[]>(() => loadEpisodes());
  const [takes, setTakes] = useState<AudioTakeRecord[]>(() => loadTakes());
  const [pronunciationRules, setPronunciationRules] = useState<PronunciationRule[]>(() =>
    loadPronunciationRules()
  );
  const [narratorPresets, setNarratorPresets] = useState<NarratorPreset[]>(() =>
    loadNarratorPresets()
  );
  const [castProfiles, setCastProfiles] = useState<CastProfile[]>(() =>
    loadCastProfiles()
  );
  const [recoverableDraft, setRecoverableDraft] = useState<AutosaveDraft | null>(() => {
    const saved = loadAutosaveDraft();
    return saved && isDraftContentNonEmpty(saved) ? saved : null;
  });
  const [history, setHistory] = useState(() =>
    createHistoryState<{
      title: string;
      sourceText: string;
      turns: DialogueTurn[];
    }>({ title: '', sourceText: '', turns: [] })
  );
  const skipHistoryPushRef = useRef(false);
  const [patchingKey, setPatchingKey] = useState<string | null>(null);
  const [chapters, setChapters] = useState<ChapterItem[]>([]);
  const [chapterGapSeconds, setChapterGapSeconds] = useState(1.0);
  const [isChapterQueueRunning, setIsChapterQueueRunning] = useState(false);
  const [chapterAudioReadyIds, setChapterAudioReadyIds] = useState<Set<string>>(
    () => new Set()
  );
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
  const [seekRequest, setSeekRequest] = useState<{ time: number; seq: number } | null>(
    null
  );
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
    })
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
    saveEpisodes(episodes);
  }, [episodes]);

  useEffect(() => {
    saveTakes(takes);
  }, [takes]);

  useEffect(() => {
    savePronunciationRules(pronunciationRules);
  }, [pronunciationRules]);

  useEffect(() => {
    saveNarratorPresets(narratorPresets);
  }, [narratorPresets]);

  useEffect(() => {
    saveCastProfiles(castProfiles);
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
            a.turns.every((t, i) => t.speaker === b.turns[i].speaker && t.text === b.turns[i].text)
        )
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

  // Global Undo/Redo keyboard shortcuts outside raw text inputs
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeView !== 'studio') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (e.key.toLowerCase() === 'z' && e.shiftKey) ||
        e.key.toLowerCase() === 'y'
      ) {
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

<<<<<<< HEAD
  const handleNavigate = (nextView: AppView, nextMode?: StudioMode, hash?: string) => {
    if (hash) {
      window.history.pushState(null, '', getPathForView(nextView, nextMode ?? mode) + hash);
    }
=======
  const handleNavigate = (nextView: AppView, nextMode?: StudioMode) => {
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
    setActiveView(nextView);
    if (nextMode) {
      setMode(nextMode);
    }
<<<<<<< HEAD
    if (!hash) window.scrollTo({ top: 0, behavior: 'smooth' });
=======
    window.scrollTo({ top: 0, behavior: 'smooth' });
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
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
    const defaultHosts: [HostConfig, HostConfig] = [
      { ...DEFAULT_HOSTS[0] },
      { ...DEFAULT_HOSTS[1] },
    ];
    const preset = VOICE_STYLE_PRESETS.find(
      (p) => p.id === template.narratorStylePresetId
    );
    const nextNarrator: NarratorConfig = preset
      ? {
          ...narrator,
          stylePresetId: preset.id,
          stylePrompt: preset.prompt,
        }
      : narrator;

    setCurrentEpisodeId(null);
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
      })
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
    const wordCount =
      mode === 'podcast' ? getDialogueWordCount(turns) : countWords(sourceText);

    const record: EpisodeRecord = {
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
      })
    );
    return record;
  };

  const handleSaveDraft = (): boolean => {
    if (!title.trim() && !sourceText.trim() && getDialogueWordCount(turns) === 0) {
      setErrorMessage('Add a title, article text, or dialogue before saving a draft.');
      return false;
    }
    setErrorMessage(null);
    upsertEpisodeRecord({
      hasAudio: false,
      durationSeconds: null,
      engineUsed:
        mode === 'podcast'
          ? 'gemini-3.8-flash-tts'
          : narrator.engine === 'expressive'
          ? 'gemini-3.8-flash-tts'
          : 'gemini-3.8-flash-lite-tts',
    });
    clearAutosaveDraft();
    setRecoverableDraft(null);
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
        }))
      );
      return true;
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to convert article right now.'
      );
      return false;
    } finally {
      setIsConverting(false);
    }
  };

  const handleGenerateAudio = async () => {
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
          hosts,
        });
        const wavBlob = base64ToWavBlob(result.audioBase64, result.mimeType);
        const audioUrl = URL.createObjectURL(wavBlob);
        const record = upsertEpisodeRecord({
          hasAudio: true,
          durationSeconds: null,
          engineUsed: result.model,
        });
        await saveEpisodeAudio(record.id, wavBlob);
        const takeDuration = await getWavDurationSeconds(wavBlob);
        const newTake = createAudioTakeRecord({
          episodeId: record.id,
          existingTakes: takes,
          mode: 'podcast',
          voiceSummary: `${hosts[0].name || 'Host A'} (${hosts[0].voice}) & ${hosts[1].name || 'Host B'} (${hosts[1].voice})`,
          styleSummary: `${hosts[0].stylePrompt} / ${hosts[1].stylePrompt}`,
          language: 'en-US',
          engineUsed: result.model,
          durationSeconds: takeDuration,
          turnsSnapshot: turns.map((t) => ({ ...t })),
          hostsSnapshot: [{ ...hosts[0] }, { ...hosts[1] }],
          isMaster: true,
        });
        const { nextTakes, prunedIds } = addTakeAndPrune(takes, newTake);
        setTakes(nextTakes);
        await saveTakeAudio(newTake.id, wavBlob);
        await Promise.all(prunedIds.map((pid) => deleteTakeAudio(pid)));

        replaceActiveAudio({
          episodeId: record.id,
          takeId: newTake.id,
          title: record.title,
          mode: 'podcast',
          subtitle: `Take ${newTake.takeNumber} · ${hosts[0].name || 'Host A'} & ${hosts[1].name || 'Host B'}`,
          audioUrl,
          wavBlob,
          durationSeconds: takeDuration,
          turnsSnapshot: turns.map((t) => ({ ...t })),
          hostsSnapshot: [{ ...hosts[0] }, { ...hosts[1] }],
        });
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Failed to generate dialogue audio.'
        );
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
        const spokenText = applyPronunciationRules(
          sourceText,
          pronunciationRules
        ).output;
        const result = await synthesizeNarrationAudio({
          text: spokenText,
          voice: narrator.voice,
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
        await saveEpisodeAudio(record.id, wavBlob);
        const takeDuration = await getWavDurationSeconds(wavBlob);
        const modelLabel =
          narrator.engine === 'expressive' ? 'Expressive' : 'Standard Fast';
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
        setTakes(nextTakes);
        await saveTakeAudio(newTake.id, wavBlob);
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
        setErrorMessage(
          err instanceof Error ? err.message : 'Failed to generate speech.'
        );
      } finally {
        setIsGenerating(false);
        setGeneratingLabel('');
      }
    }
  };

  const handlePreviewVoice = async (
    voice: GeminiVoice,
    sampleLine: string,
    style: string,
    language = 'en-US'
  ) => {
    setVoicePreviewError(null);
    setErrorMessage(null);
    setIsPreviewingVoice(true);
    setIsGenerating(true);
    setGeneratingLabel(`Previewing ${voice}...`);
    try {
      const result = await synthesizeNarrationAudio({
        text: sampleLine,
        voice,
        language,
        stylePrompt: style,
        engine: 'lite',
      });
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
      const message =
        err instanceof Error ? err.message : 'Could not generate voice preview.';
      setVoicePreviewError(message);
      setErrorMessage(message);
    } finally {
      setIsPreviewingVoice(false);
      setIsGenerating(false);
      setGeneratingLabel('');
    }
  };

  const handleAssignVoice = (
    target: 'A' | 'B' | 'narrator',
    voice: GeminiVoice,
    style: string
  ) => {
    if (target === 'A') {
      setHosts([{ ...hosts[0], voice, stylePresetId: 'custom', stylePrompt: style }, hosts[1]]);
      setMode('podcast');
    } else if (target === 'B') {
      setHosts([hosts[0], { ...hosts[1], voice, stylePresetId: 'custom', stylePrompt: style }]);
      setMode('podcast');
    } else {
      setNarrator({ ...narrator, voice, stylePresetId: 'custom', stylePrompt: style });
      setMode('narrator');
    }
    setActiveView('studio');
  };

  const handleOpenEpisode = async (episode: EpisodeRecord) => {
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
      })
    );

    if (episode.hasAudio) {
      const epTakes = getEpisodeTakes(takes, episode.id);
      const masterTake = epTakes.find((t) => t.isMaster) ?? epTakes[0] ?? null;
      const blob =
        (masterTake ? await loadTakeAudio(masterTake.id) : null) ??
        (await loadEpisodeAudio(episode.id));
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
            ? `${episode.hosts[0].name} & ${episode.hosts[1].name}`
            : `${episode.narrator.voice} · ${episode.narrator.language}`,
          audioUrl,
          wavBlob: blob,
          durationSeconds: masterTake?.durationSeconds || episode.durationSeconds || 0,
          turnsSnapshot: episode.turns,
          hostsSnapshot: episode.hosts,
          sourceSnapshot: episode.sourceText,
        });
      }
    }
  };

  const handlePlayEpisode = async (episode: EpisodeRecord) => {
    const epTakes = getEpisodeTakes(takes, episode.id);
    const masterTake = epTakes.find((t) => t.isMaster) ?? epTakes[0] ?? null;
    const blob =
      (masterTake ? await loadTakeAudio(masterTake.id) : null) ??
      (await loadEpisodeAudio(episode.id));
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
        ? `${episode.hosts[0].name} & ${episode.hosts[1].name}`
        : `${episode.narrator.voice} · ${episode.narrator.language}`,
      audioUrl,
      wavBlob: blob,
      durationSeconds: masterTake?.durationSeconds || episode.durationSeconds || 0,
      turnsSnapshot: episode.turns,
      hostsSnapshot: episode.hosts,
      sourceSnapshot: episode.sourceText,
    });
    setSeekRequest((prev) => ({ time: 0, seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleExportEpisode = async (
    episode: EpisodeRecord,
    format: ExportFormat
  ) => {
    if (format === 'wav' || format === 'mp3') {
      const blob = await loadEpisodeAudio(episode.id);
      if (!blob) {
        throw new Error('Saved audio file is unavailable in this browser. Regenerate it in Studio.');
      }
      if (format === 'wav') {
        triggerWavDownload(blob, sanitizeExportFilename(episode.title, 'wav'));
        return;
      }
      const mp3Blob = await encodeWavBlobToMp3(blob, 128);
      triggerFileDownload(mp3Blob, sanitizeExportFilename(episode.title, 'mp3'));
      return;
    }

    let durationSec = episode.durationSeconds ?? 0;
    if (durationSec <= 0 && episode.hasAudio) {
      const blob = await loadEpisodeAudio(episode.id);
      if (blob) {
        durationSec = await getWavDurationSeconds(blob);
      }
    }
    if (durationSec <= 0) {
      const rawText =
        episode.mode === 'podcast'
          ? episode.turns.map((t) => t.text).join('\n')
          : episode.sourceText;
      durationSec =
        estimateDurationSeconds(episode.wordCount) + sumPauseSeconds(rawText);
    }

    const cues =
      episode.mode === 'podcast'
        ? buildDialogueCaptions(episode.turns, episode.hosts, durationSec)
        : buildNarrationCaptions(episode.sourceText, durationSec);
    if (cues.length === 0) {
      throw new Error('No script text is saved for this recording.');
    }

    const content =
      format === 'srt' ? formatCaptionsAsSrt(cues) : formatCaptionsAsVtt(cues);
    const mime =
      format === 'srt' ? 'application/x-subrip;charset=utf-8' : 'text/vtt;charset=utf-8';
    triggerFileDownload(
      new Blob([content], { type: mime }),
      sanitizeExportFilename(episode.title, format)
    );
  };

  const handleSelectTake = async (
    take: AudioTakeRecord,
    keepPosition = false
  ) => {
    const blob = await loadTakeAudio(take.id);
    if (!blob) {
      setErrorMessage('Audio for this take is no longer stored in this browser.');
      return;
    }
    const previousTime = currentTime;
    const epTitle =
      episodes.find((e) => e.id === take.episodeId)?.title ||
      title.trim() ||
      'Untitled Episode';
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
          : ep
      )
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
            : ep
        )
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
    await Promise.all(removedIds.map((tid) => deleteTakeAudio(tid)));
  };

  const handleDurationResolved = (duration: number) => {
    if (!activeAudio?.episodeId || !Number.isFinite(duration) || duration <= 0) return;
    const epId = activeAudio.episodeId;
    const resolvedTakeId = activeAudio.takeId;
    setActiveAudio((prev) =>
      prev && prev.episodeId === epId ? { ...prev, durationSeconds: duration } : prev
    );
    setEpisodes((prev) =>
      prev.map((ep) =>
        ep.id === epId ? { ...ep, durationSeconds: duration } : ep
      )
    );
    if (resolvedTakeId) {
      setTakes((prev) =>
        prev.map((t) =>
          t.id === resolvedTakeId ? { ...t, durationSeconds: duration } : t
        )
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
    setHosts([{ ...found.hosts[0] }, { ...found.hosts[1] }]);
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
    modeForTake: StudioMode
  ) => {
    const record = upsertEpisodeRecord({
      hasAudio: true,
      durationSeconds: null,
      engineUsed: 'patched-wav',
    });
    await saveEpisodeAudio(record.id, newWavBlob);
    const takeDuration = await getWavDurationSeconds(newWavBlob);
    const newTake = createAudioTakeRecord({
      episodeId: record.id,
      existingTakes: takes,
      mode: modeForTake,
      voiceSummary: label,
      styleSummary: modeForTake === 'podcast' ? 'Patched turn' : 'Patched section',
      language: modeForTake === 'podcast' ? 'en-US' : narrator.language,
      engineUsed: 'gemini-3.8-flash-tts',
      durationSeconds: takeDuration,
      sourceSnapshot: modeForTake === 'narrator' ? sourceText : undefined,
      turnsSnapshot: modeForTake === 'podcast' ? turns.map((t) => ({ ...t })) : undefined,
      hostsSnapshot: modeForTake === 'podcast' ? [{ ...hosts[0] }, { ...hosts[1] }] : undefined,
      isMaster: true,
    });
    const { nextTakes, prunedIds } = addTakeAndPrune(takes, newTake);
    setTakes(nextTakes);
    await saveTakeAudio(newTake.id, newWavBlob);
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
      sourceSnapshot: modeForTake === 'narrator' ? sourceText : undefined,
      turnsSnapshot: modeForTake === 'podcast' ? turns.map((t) => ({ ...t })) : undefined,
      hostsSnapshot: modeForTake === 'podcast' ? [{ ...hosts[0] }, { ...hosts[1] }] : undefined,
    });
  };

  const handleRegenerateTurn = async (turnId: string) => {
    if (!activeAudio || activeAudio.mode !== 'podcast') return;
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
    const host = turn.speaker === 'A' ? hosts[0] : hosts[1];
    setPatchingKey(`turn:${turnId}`);
    setErrorMessage(null);
    try {
      const spokenText = applyPronunciationRules(turn.text, pronunciationRules).output;
      const result = await synthesizeNarrationAudio({
        text: spokenText,
        voice: host.voice,
        language: 'en-US',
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
        10
      );
      if (!spliced) {
        throw new Error('Could not splice this line into the existing audio format. Regenerate the full dialogue.');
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
    if (!activeAudio || activeAudio.mode !== 'narrator') return;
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
        voice: narrator.voice,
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
        10
      );
      if (!spliced) {
        throw new Error('Could not splice this section into the existing audio format. Regenerate the full narration.');
      }
      const patchedBlob = new Blob([spliced.slice().buffer as ArrayBuffer], { type: 'audio/wav' });
      await savePatchedTake(patchedBlob, `${narrator.voice} (Patched §${sectionIndex + 1})`, 'narrator');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to re-render section.');
    } finally {
      setPatchingKey(null);
    }
  };

  const handleAutoSplitChapters = () => {
    const split = autoSplitIntoChapters(sourceText);
    chapterBlobsRef.current.clear();
    setChapterAudioReadyIds(new Set());
    setChapters(split);
  };

  const renderSingleChapter = async (chapter: ChapterItem): Promise<boolean> => {
    setChapters((prev) =>
      prev.map((c) =>
        c.id === chapter.id ? { ...c, status: 'generating', error: undefined } : c
      )
    );
    try {
      const spoken = applyPronunciationRules(chapter.text, pronunciationRules).output;
      const result = await synthesizeNarrationAudio({
        text: spoken,
        voice: narrator.voice,
        language: narrator.language,
        stylePrompt: narrator.stylePrompt,
        engine: narrator.engine,
      });
      const blob = base64ToWavBlob(result.audioBase64, result.mimeType);
      const dur = await getWavDurationSeconds(blob);
      chapterBlobsRef.current.set(chapter.id, blob);
      setChapterAudioReadyIds(new Set(chapterBlobsRef.current.keys()));
      setChapters((prev) =>
        prev.map((c) =>
          c.id === chapter.id ? { ...c, status: 'done', durationSeconds: dur } : c
        )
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
            : c
        )
      );
      return false;
    }
  };

  const handleStartChapterQueue = async () => {
    const pending = chapters.filter((c) => c.text.trim().length > 0);
    if (pending.length === 0) return;
    cancelChapterQueueRef.current = false;
    setIsChapterQueueRunning(true);
    setChapters((prev) =>
      prev.map((c) =>
        c.text.trim().length > 0 && !chapterBlobsRef.current.has(c.id)
          ? { ...c, status: 'queued', error: undefined }
          : c
      )
    );
    for (const ch of pending) {
      if (cancelChapterQueueRef.current) break;
      if (chapterBlobsRef.current.has(ch.id)) continue;
      await renderSingleChapter(ch);
    }
    setIsChapterQueueRunning(false);
  };

  const handleStopChapterQueue = () => {
    cancelChapterQueueRef.current = true;
    setIsChapterQueueRunning(false);
  };

  const handleRetryChapter = async (chapterId: string) => {
    const target = chapters.find((c) => c.id === chapterId);
    if (!target) return;
    setIsChapterQueueRunning(true);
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
      sanitizeExportFilename(`${title.trim() || 'Voicepress'} Combined`, 'wav')
    );
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[#F6F7F8] text-[#111315]">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        savedCount={episodes.length}
      />

      <div className="flex-1">
      {activeView === 'studio' && (
        <StudioWorkspace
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
          onSeekToTime={(time) =>
            setSeekRequest((prev) => ({ time, seq: (prev?.seq ?? 0) + 1 }))
          }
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
          onChaptersChange={setChapters}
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
          onOpenEpisode={handleOpenEpisode}
          onPlayEpisode={handlePlayEpisode}
          onExportEpisode={handleExportEpisode}
          onDeleteEpisode={handleDeleteEpisode}
          onGoToStudio={() => setActiveView('studio')}
        />
      )}

      {activeView === 'voices' && (
        <VoiceGuide
<<<<<<< HEAD
          assignedVoices={{ narrator: narrator.voice, A: hosts[0].voice, B: hosts[1].voice }}
=======
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
          onPreviewVoice={handlePreviewVoice}
          onAssignVoice={handleAssignVoice}
          previewError={voicePreviewError}
        />
      )}

      {activeView === 'sitemap' && (
        <SitemapView onNavigate={handleNavigate} />
      )}
      </div>

<<<<<<< HEAD
=======
      <nav
        aria-label="Site directory"
        className={`mx-auto w-full border-t border-[#DFE3E8] px-4 pt-5 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:px-6 sm:pb-[calc(6.25rem+env(safe-area-inset-bottom,0px))] lg:px-8 ${
          activeView === 'studio'
            ? 'max-w-[1280px] 2xl:max-w-[1440px]'
            : 'max-w-[1040px] 2xl:max-w-[1200px]'
        }`}
      >
        <div className="flex flex-col gap-3 text-xs text-[#68707A] sm:flex-row sm:items-center sm:justify-between">
          <p className="font-medium text-[#4A515A]">
            Voicepress — Text to Speech &amp; Dialogue Studio
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <a
              href="/"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                handleNavigate('studio', 'narrator');
              }}
              className="inline-flex min-h-[36px] items-center transition-colors hover:text-[#111315] sm:min-h-0"
            >
              Text to Speech
            </a>
            <a
              href="/dialogue"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                handleNavigate('studio', 'podcast');
              }}
              className="inline-flex min-h-[36px] items-center transition-colors hover:text-[#111315] sm:min-h-0"
            >
              Two-Host Dialogue
            </a>
            <a
              href="/voices"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                handleNavigate('voices');
              }}
              className="inline-flex min-h-[36px] items-center transition-colors hover:text-[#111315] sm:min-h-0"
            >
              Voice Guide
            </a>
            <a
              href="/saved"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                handleNavigate('library');
              }}
              className="inline-flex min-h-[36px] items-center transition-colors hover:text-[#111315] sm:min-h-0"
            >
              Saved Audio
            </a>
            <a
              href="/sitemap"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                handleNavigate('sitemap');
              }}
              className={`inline-flex min-h-[36px] items-center transition-colors hover:text-[#111315] sm:min-h-0 ${
                activeView === 'sitemap' ? 'font-semibold text-[#C43A28]' : ''
              }`}
            >
              Sitemap
            </a>
            <a
              href="/sitemap.xml"
              className="font-mono inline-flex min-h-[36px] items-center text-[11px] transition-colors hover:text-[#111315] sm:min-h-0"
            >
              XML
            </a>
            <PWAInstallButton variant="footer" />
          </div>
        </div>
      </nav>

      <OfflineIndicator />

>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
      <AudioDock
        activeAudio={activeAudio}
        isGenerating={isGenerating}
        generatingLabel={generatingLabel}
        currentTime={currentTime}
        onTimeUpdate={setCurrentTime}
        onDurationResolved={handleDurationResolved}
        seekRequest={seekRequest}
      />

<<<<<<< HEAD
      <nav
        aria-label="Site directory"
        className="border-t border-line bg-surface px-4 pb-[env(safe-area-inset-bottom,0px)] sm:px-6 lg:px-8"
      >
        <div className="mx-auto flex max-w-[1216px] flex-col gap-3 py-5 text-[13px] font-medium text-ink-secondary lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:py-6 2xl:max-w-[1376px]">
          <Wordmark />
          <div className="grid grid-cols-2 items-center gap-x-2 sm:flex sm:gap-6">
            {([
              ['Text to Speech', '/', 'studio', 'narrator'],
              ['Two-Host Dialogue', '/dialogue', 'studio', 'podcast'],
              ['Voice Guide', '/voices', 'voices', undefined],
              ['Saved Audio', '/saved', 'library', undefined],
            ] as const).map(([label, href, view, studioMode]) => (
              <a
                key={href}
                href={href}
                aria-current={activeView === view && (!studioMode || studioMode === mode) ? 'page' : undefined}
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

=======
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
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
