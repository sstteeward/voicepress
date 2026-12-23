import { useRef, useState } from 'react';
import { FileText, Globe, Loader2, Upload, X } from 'lucide-react';
import { importArticleFromUrl } from '../utils/geminiClient';
import {
  MAX_IMPORT_CHARS,
  SUPPORTED_IMPORT_EXTENSIONS,
  parseImportedFileBytes,
  type ImportedDocument,
} from '../utils/importUtils';
import { countWords, estimateDurationSeconds, formatTimecode } from '../utils/scriptUtils';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  onApply: (doc: { title: string; text: string }) => void;
}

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
        return;
      }
      setPreview(doc);
    } catch (err) {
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
  );
}
