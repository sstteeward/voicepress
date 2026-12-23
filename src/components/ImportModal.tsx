<<<<<<< HEAD
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, AudioLines, FileText, FileUp, Globe, Link2, Loader2, Upload, X,
} from 'lucide-react';
=======
import { useRef, useState } from 'react';
import { FileText, Globe, Loader2, Upload, X } from 'lucide-react';
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
import { importArticleFromUrl } from '../utils/geminiClient';
import {
  MAX_IMPORT_CHARS,
  SUPPORTED_IMPORT_EXTENSIONS,
  parseImportedFileBytes,
  type ImportedDocument,
} from '../utils/importUtils';
import { countWords, estimateDurationSeconds, formatTimecode } from '../utils/scriptUtils';
<<<<<<< HEAD
import { handleTabListKeyDown } from '../utils/tabKeyboard';
=======
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  onApply: (doc: { title: string; text: string }) => void;
}

<<<<<<< HEAD
const sources = ['file', 'url'] as const;
type Source = (typeof sources)[number];
const formats = ['TXT', 'Markdown', 'DOCX', 'HTML', 'SRT', 'VTT'];
const primaryButton = 'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-wait disabled:opacity-60';

function focusPreview(element: HTMLDivElement | null) {
  element?.focus({ preventScroll: true });
}

export function ImportModal({ open, ...props }: ImportModalProps) {
  return open ? <ImportGuide {...props} /> : null;
}

function ImportGuide({ onClose, onApply }: Omit<ImportModalProps, 'open'>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  const [tab, setTab] = useState<Source>('file');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<ImportedDocument | null>(null);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => {
      request.current?.abort();
      element.close();
    };
  }, []);

  const selectSource = (source: Source) => {
    if (source === tab) return;
    request.current?.abort();
    setLoading(false);
    setDragging(false);
    setPreview(null);
    setError('');
    setTab(source);
  };

  const readSource = async (file?: File) => {
    if (loading) return;
    setError('');
    if (file && !SUPPORTED_IMPORT_EXTENSIONS.some(ext => file.name.toLowerCase().endsWith(ext))) {
      setError('Choose a supported document format from the list above.');
      return;
    }
    if (file && file.size > 8 * 1024 * 1024) {
      setError('Choose a file no larger than 8 MB.');
      return;
    }
    if (!file && !/^https?:\/\//i.test(url.trim())) {
      setError('Enter a public article URL starting with https:// or http://.');
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      let doc: ImportedDocument;
      if (file) {
        const bytes = await file.arrayBuffer();
        if (controller.signal.aborted) return;
        doc = parseImportedFileBytes(file.name, new Uint8Array(bytes));
      } else {
        const data = await importArticleFromUrl(url.trim(), controller.signal);
        if (controller.signal.aborted) return;
        doc = { title: data.title, text: data.text, sourceKind: 'url', sourceLabel: data.sourceUrl };
      }
      if (!doc.text.trim()) {
        setError('No readable text was found. Try another source.');
=======
export function ImportModal({ open, onClose, onApply }: ImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [tab, setTab] = useState<'file' | 'url'>('file');
  const [urlValue, setUrlValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportedDocument | null>(null);

  if (!open) return null;

  const resetAndClose = () => {
    setError(null);
    setPreview(null);
    setIsDragging(false);
    onClose();
  };

  const handleFile = async (file: File) => {
    setError(null);
    if (file.size > 8 * 1024 * 1024) {
      setError('File is larger than 8 MB. Choose a smaller document.');
      return;
    }
    setIsLoading(true);
    try {
      const buffer = await file.arrayBuffer();
      const doc = parseImportedFileBytes(file.name, new Uint8Array(buffer));
      if (!doc.text.trim()) {
        setError('No readable text was found in this file.');
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
        return;
      }
      setPreview(doc);
    } catch (err) {
<<<<<<< HEAD
      if (!controller.signal.aborted) {
        setError(err instanceof Error ? err.message : 'Could not read this source.');
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const text = preview?.text.slice(0, MAX_IMPORT_CHARS) ?? '';
  const words = countWords(text);
  const isFile = tab === 'file';

  return (
    <dialog
      ref={dialog}
      aria-labelledby="import-modal-title"
      aria-describedby="import-description"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Tab') return;
        const items = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(
          'button:enabled:not([tabindex="-1"]), input:not([type=file]):enabled, [tabindex="0"]'
        )).filter(item => item.getClientRects().length > 0);
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }}
      className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-ink/45 backdrop:backdrop-blur-[3px]"
    >
      <div className="flex max-h-[calc(100dvh-2rem-2px)] flex-col">
        <div className="flex items-center gap-3 border-b border-line px-4 py-4 sm:px-6 sm:py-5 [@media(max-height:480px)]:py-2">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-canvas text-accent sm:size-12">
            <FileUp className="size-5 sm:size-6" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="import-modal-title" className="font-display text-xl leading-tight font-semibold tracking-tight sm:text-2xl">
              {preview ? 'Import preview' : 'Import text'}
            </h2>
            <p id="import-description" className="mt-1 hidden text-[13px] leading-5 text-ink-secondary min-[380px]:block">
              {preview ? 'Review your script before importing.' : 'Start with a file or web article.'}
            </p>
          </div>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close import dialog"
            className="grid size-10 shrink-0 place-items-center rounded-lg text-ink-secondary transition-colors hover:bg-canvas hover:text-accent">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div key={preview ? 'preview' : 'source'} className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 [@media(max-height:480px)]:py-3">
          <div role="tablist" aria-label="Import source"
            onKeyDown={(e) => handleTabListKeyDown(e, sources, tab, selectSource)}
            className={`grid grid-cols-2 gap-1 rounded-xl border border-line bg-surface-muted p-1 ${preview ? '[@media(max-height:480px)]:hidden' : ''}`}>
            {sources.map((source) => {
              const Icon = source === 'file' ? FileText : Globe;
              return (
                <button key={source} type="button" role="tab" id={`import-${source}`}
                  aria-controls="import-panel" aria-selected={source === tab} tabIndex={source === tab ? 0 : -1}
                  onClick={() => selectSource(source)}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg text-[13px] font-semibold text-ink-secondary transition-colors hover:text-accent aria-selected:bg-surface aria-selected:text-accent aria-selected:shadow-xs aria-selected:ring-1 aria-selected:ring-line">
                  <Icon aria-hidden="true" className="size-4" />
                  {source === 'file' ? 'From File' : 'From URL'}
                </button>
              );
            })}
          </div>

          <div id="import-panel" role="tabpanel" aria-labelledby={`import-${tab}`} aria-busy={loading} className={preview ? 'mt-5 [@media(max-height:480px)]:mt-0' : 'mt-5'}>
            {preview ? (
              <div>
                <h3 className="font-display text-xl font-semibold tracking-tight wrap-anywhere">{preview.title || 'Imported draft'}</h3>
                <p className="mt-1 truncate text-xs text-ink-secondary" title={preview.sourceLabel}>{preview.sourceLabel}</p>
                <p className="mt-3 flex items-center gap-2 text-xs text-ink-secondary">
                  <AudioLines className="hidden size-4 shrink-0 text-accent min-[360px]:block" aria-hidden="true" />
                  <span>{words.toLocaleString()} {words === 1 ? 'word' : 'words'} &middot; {text.length.toLocaleString()} characters &middot; ~{formatTimecode(estimateDurationSeconds(words))}</span>
                </p>
                <div tabIndex={0} role="region" aria-label="Text preview" ref={focusPreview}
                  className="mt-3 rounded-xl border border-line bg-canvas p-4 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap text-ink-secondary [@media(min-height:760px)]:max-h-56 [@media(min-height:760px)]:overflow-y-auto">
                  {text}
                </div>
              </div>
            ) : isFile ? (
              <>
                <button
                  type="button"
                  aria-label="Browse files"
                  disabled={loading}
                  onClick={() => fileInput.current?.click()}
                  onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    const file = e.dataTransfer.files[0];
                    if (file) void readSource(file);
                  }}
                  className={`flex w-full flex-col items-center rounded-xl border border-dashed px-3 py-6 text-center transition-colors hover:border-accent sm:py-8 [&>*]:pointer-events-none ${dragging ? 'border-accent bg-accent/5' : 'border-ink-muted/50 bg-canvas'}`}
                >
                  <span className="grid size-12 place-items-center rounded-xl border border-line bg-surface text-accent shadow-xs">
                    <Upload aria-hidden="true" className="size-6" />
                  </span>
                  <span className="mt-3 font-display text-lg font-semibold tracking-tight">{dragging ? 'Release to preview' : 'Drop a document here'}</span>
                  <span className="mt-1 text-xs text-ink-secondary">or browse your device &middot; Up to 8 MB</span>
                </button>
                <input ref={fileInput} type="file" hidden accept={SUPPORTED_IMPORT_EXTENSIONS.join(',')}
                  aria-label="Choose document to import"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void readSource(file);
                    e.target.value = '';
                  }}
                />
                <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                  {formats.map(format => (
                    <span key={format} className="rounded-md border border-line bg-canvas px-2 py-1 font-mono text-[11px] text-ink-secondary">{format}</span>
                  ))}
                </div>
              </>
            ) : (
              <form id="import-url-form" onSubmit={(e) => { e.preventDefault(); void readSource(); }}>
                <label htmlFor="import-url-input" className="block text-[13px] font-semibold">Web article URL</label>
                <div className="relative mt-2">
                  <Link2 aria-hidden="true" className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
                  <input id="import-url-input" type="url" required readOnly={loading} placeholder="https://example.com/article"
                    value={url} onChange={(e) => { setUrl(e.target.value); setError(''); }}
                    className="min-h-11 w-full rounded-lg border border-line pr-3 pl-10 text-base placeholder:text-ink-muted focus:border-accent focus:outline-none sm:text-sm"
                  />
                </div>
                <p className="mt-3 text-[13px] leading-5 text-ink-secondary">Use a public article link. You can review the extracted text before importing it.</p>
              </form>
            )}
            {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-[13px] wrap-anywhere text-accent-hover">{error}</p>}
          </div>
        </div>

        <div className="border-t border-line px-4 py-4 sm:px-6 [@media(max-height:480px)]:py-2">
          {preview && (
            <p className="mb-3 text-xs leading-5 text-ink-secondary">
              {preview.text.length > MAX_IMPORT_CHARS && (
                <strong role="alert" className="font-semibold text-accent-hover">
                  Trimmed to {MAX_IMPORT_CHARS.toLocaleString()} characters.{' '}
                </strong>
              )}
              Replaces the current text{preview.title.trim() ? ' and title' : ''}.
            </p>
          )}
          <div className="flex gap-2">
            {preview ? (
              <>
                <button type="button" onClick={() => setPreview(null)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 text-[13px] font-semibold hover:border-accent hover:text-accent">
                  <ArrowLeft className="size-4" aria-hidden="true" /> Back
                </button>
                <button type="button" className={primaryButton} onClick={() => {
                  onApply({ title: preview.title.trim(), text });
                  dialog.current?.close();
                }}>
                  <AudioLines aria-hidden="true" className="hidden size-4 min-[380px]:block" />
                  Import into Studio
                </button>
              </>
            ) : (
              <button type={isFile ? 'button' : 'submit'} form={isFile ? undefined : 'import-url-form'}
                disabled={loading} className={primaryButton} onClick={isFile ? () => fileInput.current?.click() : undefined}>
                {loading ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> :
                  isFile ? <FileText aria-hidden="true" className="size-4" /> : <ArrowRight aria-hidden="true" className="size-4" />}
                {isFile ? (loading ? 'Reading file…' : 'Choose document') : (loading ? 'Fetching article…' : 'Preview article')}
              </button>
            )}
          </div>
        </div>
      </div>
    </dialog>
=======
      setError(err instanceof Error ? err.message : 'Could not read that file.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFetchUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPreview(null);
    if (!urlValue.trim()) {
      setError('Paste a web URL starting with https:// or http://.');
      return;
    }
    setIsLoading(true);
    try {
      const data = await importArticleFromUrl(urlValue.trim());
      setPreview({
        title: data.title,
        text: data.text,
        sourceKind: 'url',
        sourceLabel: data.sourceUrl,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not import that URL.');
    } finally {
      setIsLoading(false);
    }
  };

  const applyPreview = () => {
    if (!preview) return;
    onApply({
      title: preview.title.trim(),
      text: preview.text.slice(0, MAX_IMPORT_CHARS),
    });
    resetAndClose();
  };

  const previewWords = preview ? countWords(preview.text) : 0;
  const willTruncate = Boolean(preview && preview.text.length > MAX_IMPORT_CHARS);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#DFE3E8] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#EAEDF0] px-5 py-4">
          <div>
            <h2 id="import-modal-title" className="text-base font-semibold text-[#111315]">
              Import script or article
            </h2>
            <p className="text-xs text-[#68707A]">
              Bring in a document or clean web page directly into your editor.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Close import dialog"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#68707A] transition-colors hover:bg-[#EEF0F3] hover:text-[#111315]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          <div
            role="tablist"
            aria-label="Import source"
            className="grid grid-cols-2 gap-1 rounded-lg bg-[#ECEFF3] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'file'}
              onClick={() => {
                setTab('file');
                setError(null);
              }}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors ${
                tab === 'file'
                  ? 'bg-white text-[#111315] shadow-xs'
                  : 'text-[#4A515A] hover:text-[#111315]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              From File
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'url'}
              onClick={() => {
                setTab('url');
                setError(null);
              }}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors ${
                tab === 'url'
                  ? 'bg-white text-[#111315] shadow-xs'
                  : 'text-[#4A515A] hover:text-[#111315]'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              From URL
            </button>
          </div>

          {tab === 'file' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void handleFile(f);
              }}
              className={`mt-4 flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
                isDragging
                  ? 'border-[#C43A28] bg-[#FDF4F2]'
                  : 'border-[#D4D9DF] bg-[#FAFBFD]'
              }`}
            >
              <Upload className="h-6 w-6 text-[#68707A]" />
              <p className="mt-2 text-sm font-medium text-[#111315]">
                Drop a file here, or browse
              </p>
              <p className="mt-1 text-xs text-[#68707A]">
                Supports TXT, Markdown, DOCX, HTML, SRT, and VTT
              </p>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#111315] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C43A28] disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Reading file...
                  </>
                ) : (
                  'Choose document'
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept={SUPPORTED_IMPORT_EXTENSIONS.join(',')}
                aria-label="Choose document to import"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFile(f);
                  e.target.value = '';
                }}
              />
            </div>
          ) : (
            <form onSubmit={handleFetchUrl} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="import-url-input"
                  className="mb-1.5 block text-xs font-semibold text-[#111315]"
                >
                  Web article URL
                </label>
                <div className="flex gap-2">
                  <input
                    id="import-url-input"
                    type="url"
                    placeholder="https://example.com/article"
                    value={urlValue}
                    onChange={(e) => setUrlValue(e.target.value)}
                    className="min-h-[40px] flex-1 rounded-lg border border-[#D4D9DF] bg-white px-3 text-sm text-[#111315] placeholder:text-[#8A929B] focus:border-[#C43A28] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-[#111315] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#C43A28] disabled:opacity-50"
                  >
                    {isLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      'Fetch'
                    )}
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-[#68707A]">
                Menus, scripts, and footers are stripped automatically so only readable text is imported.
              </p>
            </form>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-[#F5C6C0] bg-[#FDF2F0] px-3 py-2 text-xs text-[#9E2A1C]"
            >
              {error}
            </div>
          )}

          {preview && (
            <div className="mt-4 rounded-xl border border-[#DFE3E8] bg-[#FAFBFD] p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#111315]">
                    {preview.title || 'Imported Draft'}
                  </p>
                  <p className="text-[11px] text-[#68707A]">
                    {previewWords} words · ~{formatTimecode(estimateDurationSeconds(previewWords))} audio · {preview.sourceLabel}
                  </p>
                </div>
              </div>
              <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[#4A515A]">
                {preview.text}
              </p>
              {willTruncate && (
                <p className="mt-2 text-[11px] font-medium text-[#9E2A1C]">
                  Document exceeds 12,000 characters and will be trimmed to fit the editor limit.
                </p>
              )}
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="rounded-lg border border-[#D4D9DF] bg-white px-3 py-1.5 text-xs font-medium text-[#4A515A] hover:text-[#111315]"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={applyPreview}
                  className="rounded-lg bg-[#C43A28] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#A82E1E]"
                >
                  Import into Studio
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
  );
}
