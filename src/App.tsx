import { useEffect, useRef, useState } from 'react';
import type {
  ActiveAudioState,
  AppView,
  DialogueTurn,
  EpisodeRecord,
  GeminiVoice,
  HostConfig,
  NarratorConfig,
  SampleTemplate,
  ScriptLength,
  ScriptTone,
  StudioMode,
} from './types/studio';
import {
  DEFAULT_HOSTS,
  DEFAULT_NARRATOR,
  SAMPLE_TEMPLATES,
  VOICE_STYLE_PRESETS,
} from './data/voices';
import {
  countWords,
  createDraftSnapshot,
  createTurnId,
  getDialogueWordCount,
  sanitizeFilename,
} from './utils/scriptUtils';
import { base64ToWavBlob, triggerWavDownload } from './utils/audioUtils';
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
import { TopBar } from './components/TopBar';
import { StudioWorkspace } from './components/StudioWorkspace';
import { AudioDock } from './components/AudioDock';
import { SavedLibrary } from './components/SavedLibrary';
import { VoiceGuide } from './components/VoiceGuide';
import { SitemapView } from './components/SitemapView';
import { ConfirmDialog } from './components/ConfirmDialog';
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

export default function App() {
  const initialTemplate = SAMPLE_TEMPLATES[0];

  const initialRoute =
    typeof window !== 'undefined'
      ? resolveRouteFromPath(window.location.pathname)
      : resolveRouteFromPath('/');

  const [activeView, setActiveView] = useState<AppView>(initialRoute.view);
  const [mode, setMode] = useState<StudioMode>(initialRoute.mode ?? 'narrator');
  const [currentEpisodeId, setCurrentEpisodeId] = useState<string | null>(null);
  const [title, setTitle] = useState(initialTemplate.title);
  const [sourceText, setSourceText] = useState(initialTemplate.articleText);
  const [turns, setTurns] = useState<DialogueTurn[]>(() =>
    makeInitialTurns(initialTemplate)
  );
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
      title: initialTemplate.title,
      sourceText: initialTemplate.articleText,
      turns: initialTemplate.turns.map((turn) => ({
        id: 'init',
        speaker: turn.speaker,
        text: turn.text,
      })),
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

  const handleNavigate = (nextView: AppView, nextMode?: StudioMode) => {
    setActiveView(nextView);
    if (nextMode) {
      setMode(nextMode);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
        const result = await synthesizePodcastAudio({
          turns: nonEmptyTurns,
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
        replaceActiveAudio({
          episodeId: record.id,
          title: record.title,
          mode: 'podcast',
          subtitle: `${hosts[0].name || 'Host A'} & ${hosts[1].name || 'Host B'}`,
          audioUrl,
          wavBlob,
          durationSeconds: 0,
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
        const result = await synthesizeNarrationAudio({
          text: sourceText,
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
        replaceActiveAudio({
          episodeId: record.id,
          title: record.title,
          mode: 'narrator',
          subtitle: `${narrator.voice} · ${narrator.language}`,
          audioUrl,
          wavBlob,
          durationSeconds: 0,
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
      const blob = await loadEpisodeAudio(episode.id);
      if (blob) {
        const audioUrl = URL.createObjectURL(blob);
        replaceActiveAudio({
          episodeId: episode.id,
          title: episode.title,
          mode: episode.mode,
          subtitle:
            episode.mode === 'podcast'
              ? `${episode.hosts[0].name} & ${episode.hosts[1].name}`
              : `${episode.narrator.voice} · ${episode.narrator.language}`,
          audioUrl,
          wavBlob: blob,
          durationSeconds: episode.durationSeconds ?? 0,
          turnsSnapshot: episode.turns,
          hostsSnapshot: episode.hosts,
          sourceSnapshot: episode.sourceText,
        });
      }
    }
  };

  const handlePlayEpisode = async (episode: EpisodeRecord) => {
    const blob = await loadEpisodeAudio(episode.id);
    if (!blob) {
      setActiveView('studio');
      setErrorMessage('Saved audio file is unavailable in this browser session. Generate it again.');
      return;
    }
    const audioUrl = URL.createObjectURL(blob);
    replaceActiveAudio({
      episodeId: episode.id,
      title: episode.title,
      mode: episode.mode,
      subtitle:
        episode.mode === 'podcast'
          ? `${episode.hosts[0].name} & ${episode.hosts[1].name}`
          : `${episode.narrator.voice} · ${episode.narrator.language}`,
      audioUrl,
      wavBlob: blob,
      durationSeconds: episode.durationSeconds ?? 0,
      turnsSnapshot: episode.turns,
      hostsSnapshot: episode.hosts,
      sourceSnapshot: episode.sourceText,
    });
    setSeekRequest((prev) => ({ time: 0, seq: (prev?.seq ?? 0) + 1 }));
  };

  const handleDownloadEpisode = async (episode: EpisodeRecord) => {
    const blob = await loadEpisodeAudio(episode.id);
    if (blob) {
      triggerWavDownload(blob, sanitizeFilename(episode.title));
    }
  };

  const handleDeleteEpisode = async (id: string) => {
    setEpisodes((prev) => prev.filter((e) => e.id !== id));
    if (currentEpisodeId === id) {
      setCurrentEpisodeId(null);
    }
    await deleteEpisodeAudio(id);
  };

  const handleDurationResolved = (duration: number) => {
    if (!activeAudio?.episodeId || !Number.isFinite(duration) || duration <= 0) return;
    const epId = activeAudio.episodeId;
    setActiveAudio((prev) =>
      prev && prev.episodeId === epId ? { ...prev, durationSeconds: duration } : prev
    );
    setEpisodes((prev) =>
      prev.map((ep) =>
        ep.id === epId ? { ...ep, durationSeconds: duration } : ep
      )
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
        />
      )}

      {activeView === 'library' && (
        <SavedLibrary
          episodes={episodes}
          onOpenEpisode={handleOpenEpisode}
          onPlayEpisode={handlePlayEpisode}
          onDownloadEpisode={handleDownloadEpisode}
          onDeleteEpisode={handleDeleteEpisode}
          onGoToStudio={() => setActiveView('studio')}
        />
      )}

      {activeView === 'voices' && (
        <VoiceGuide
          onPreviewVoice={handlePreviewVoice}
          onAssignVoice={handleAssignVoice}
          previewError={voicePreviewError}
        />
      )}

      {activeView === 'sitemap' && (
        <SitemapView onNavigate={handleNavigate} />
      )}
      </div>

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
          </div>
        </div>
      </nav>

      <AudioDock
        activeAudio={activeAudio}
        isGenerating={isGenerating}
        generatingLabel={generatingLabel}
        currentTime={currentTime}
        onTimeUpdate={setCurrentTime}
        onDurationResolved={handleDurationResolved}
        seekRequest={seekRequest}
      />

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
