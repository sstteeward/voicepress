import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square, Upload, X } from 'lucide-react';
import { transcribeAudioFile } from '../utils/geminiClient';
import { countWords, formatTimecode } from '../utils/scriptUtils';
import { handleTabListKeyDown } from '../utils/tabKeyboard';

interface TranscribeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyTranscript: (text: string, mode: 'replace' | 'append') => void;
  targetLabel: string;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read the selected audio file.'));
    reader.readAsDataURL(blob);
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function TranscribeModal({
  isOpen,
  onClose,
  onApplyTranscript,
  targetLabel,
}: TranscribeModalProps) {
  const [sourceTab, setSourceTab] = useState<'upload' | 'record'>('upload');
  const [selectedBlob, setSelectedBlob] = useState<Blob | null>(null);
  const [selectedName, setSelectedName] = useState<string>('');
  const [selectedMime, setSelectedMime] = useState<string>('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isRecording]);

  useEffect(() => {
    return () => {
      stopMediaTracks();
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, []);

  const stopMediaTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  const setAudioSelection = (blob: Blob, name: string, mime: string) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const nextUrl = URL.createObjectURL(blob);
    setSelectedBlob(blob);
    setSelectedName(name);
    setSelectedMime(mime || blob.type || 'audio/wav');
    setPreviewUrl(nextUrl);
    setError(null);
  };

  const clearSelection = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedBlob(null);
    setSelectedName('');
    setSelectedMime('');
    setPreviewUrl(null);
    setTranscript('');
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    stopMediaTracks();
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
    onClose();
  };

  const handleFileChange = (file: File | null | undefined) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError('Audio file exceeds the 15 MB limit. Choose a shorter clip.');
      return;
    }
    const inferredMime = file.type || inferMimeFromName(file.name);
    if (!inferredMime.startsWith('audio/')) {
      setError('Please drop a valid audio file (MP3, WAV, M4A, OGG, WebM, AAC, or FLAC).');
      return;
    }
    setAudioSelection(file, file.name, inferredMime);
  };

  const inferMimeFromName = (filename: string): string => {
    const lower = filename.toLowerCase();
    if (lower.endsWith('.mp3')) return 'audio/mp3';
    if (lower.endsWith('.wav')) return 'audio/wav';
    if (lower.endsWith('.m4a')) return 'audio/mp4';
    if (lower.endsWith('.ogg')) return 'audio/ogg';
    if (lower.endsWith('.webm')) return 'audio/webm';
    if (lower.endsWith('.flac')) return 'audio/flac';
    if (lower.endsWith('.aac')) return 'audio/aac';
    return 'audio/mpeg';
  };

  const startRecording = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Audio recording is not supported in this browser. Upload a file instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        stopMediaTracks();
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const rawMime = recorder.mimeType || 'audio/webm';
        const baseMime = rawMime.split(';')[0].trim();
        const blob = new Blob(chunksRef.current, { type: baseMime });
        if (blob.size > 0) {
          setAudioSelection(blob, 'Voice note', baseMime);
        }
        setIsRecording(false);
      };

      recorder.start();
      setRecordSeconds(0);
      setIsRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      stopMediaTracks();
      setError('Microphone permission was denied. Allow access or upload an audio file.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleTranscribe = async () => {
    if (!selectedBlob) {
      setError('Upload an audio file or record a voice note first.');
      return;
    }
    setError(null);
    setIsTranscribing(true);
    try {
      const audioBase64 = await blobToBase64(selectedBlob);
      const result = await transcribeAudioFile({
        audioBase64,
        mimeType: selectedMime || selectedBlob.type || 'audio/wav',
      });
      setTranscript(result.transcript);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to transcribe audio.');
    } finally {
      setIsTranscribing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111315]/45 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="transcribe-modal-title"
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#DFE3E8] bg-white shadow-xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E6E9ED] px-5 pt-5 pb-4 sm:px-6">
          <div>
            <h2
              id="transcribe-modal-title"
              className="font-display text-2xl font-semibold text-[#111315]"
            >
              Transcribe Audio
            </h2>
            <p className="mt-1 text-xs text-[#68707A]">
              Turn an interview, voice memo, or recording into clean text for {targetLabel}.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close transcribe dialog"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#68707A] transition-colors hover:bg-[#EEF0F3] hover:text-[#111315] sm:h-9 sm:w-9"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          <div
            role="tablist"
            aria-label="Audio input method"
            onKeyDown={(e) =>
              handleTabListKeyDown(
                e,
                ['upload', 'record'] as const,
                sourceTab,
                setSourceTab
              )
            }
            className="grid grid-cols-2 gap-1 rounded-lg bg-[#EAECEF] p-1"
          >
            <button
              id="transcribe-tab-upload"
              type="button"
              role="tab"
              aria-selected={sourceTab === 'upload'}
              aria-controls="transcribe-panel-upload"
              tabIndex={sourceTab === 'upload' ? 0 : -1}
              onClick={() => setSourceTab('upload')}
              className={`min-h-[40px] whitespace-nowrap rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                sourceTab === 'upload'
                  ? 'bg-white text-[#111315] shadow-xs'
                  : 'text-[#4A515A] hover:text-[#111315]'
              }`}
            >
              Upload File
            </button>
            <button
              id="transcribe-tab-record"
              type="button"
              role="tab"
              aria-selected={sourceTab === 'record'}
              aria-controls="transcribe-panel-record"
              tabIndex={sourceTab === 'record' ? 0 : -1}
              onClick={() => setSourceTab('record')}
              className={`min-h-[40px] whitespace-nowrap rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                sourceTab === 'record'
                  ? 'bg-white text-[#111315] shadow-xs'
                  : 'text-[#4A515A] hover:text-[#111315]'
              }`}
            >
              Record Voice Note
            </button>
          </div>

          {sourceTab === 'upload' ? (
            <div
              id="transcribe-panel-upload"
              role="tabpanel"
              aria-labelledby="transcribe-tab-upload"
            >
              <input
                ref={fileInputRef}
                id="transcribe-file-input"
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.flac,.aac"
                onChange={(e) => handleFileChange(e.target.files?.[0])}
                className="sr-only"
              />
              <label
                htmlFor="transcribe-file-input"
                onDragEnter={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!isDragging) setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setIsDragging(false);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(false);
                  const file = e.dataTransfer?.files?.[0];
                  handleFileChange(file);
                }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-5 py-7 text-center transition-colors ${
                  isDragging
                    ? 'border-[#C43A28] bg-[#FDF2F0]'
                    : 'border-[#C7CED6] bg-[#F8F9FA] hover:border-[#111315] hover:bg-[#F1F3F5]'
                }`}
              >
                <Upload className={`h-5 w-5 ${isDragging ? 'text-[#C43A28]' : 'text-[#4A515A]'}`} />
                <span className="mt-2 text-sm font-medium text-[#111315]">
                  {isDragging ? 'Drop audio file to load' : 'Drop an audio file here, or click to browse'}
                </span>
                <span className="mt-1 text-xs text-[#68707A]">
                  MP3, WAV, M4A, OGG, WebM, AAC, or FLAC · up to 15 MB
                </span>
              </label>
            </div>
          ) : (
            <div
              id="transcribe-panel-record"
              role="tabpanel"
              aria-labelledby="transcribe-tab-record"
              className="flex flex-col items-center justify-center rounded-xl border border-[#DFE3E8] bg-[#F8F9FA] px-5 py-7 text-center"
            >
              <div className="font-mono tabular-nums text-2xl font-medium text-[#111315]">
                {formatTimecode(recordSeconds)}
              </div>
              <p className="mt-1 text-xs text-[#68707A]">
                {isRecording
                  ? 'Recording from your microphone...'
                  : 'Capture a quick spoken draft or memo'}
              </p>
              {isRecording ? (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="mt-4 flex min-h-[40px] items-center gap-2 rounded-lg bg-[#111315] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#C43A28]"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop Recording
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startRecording}
                  className="mt-4 flex min-h-[40px] items-center gap-2 rounded-lg bg-[#C43A28] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#A82E1E]"
                >
                  <Mic className="h-3.5 w-3.5" />
                  Start Recording
                </button>
              )}
            </div>
          )}

          {selectedBlob && (
            <div className="space-y-2.5 rounded-xl border border-[#DFE3E8] bg-white p-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#111315]">
                    {selectedName}
                  </p>
                  <p className="text-xs text-[#68707A]">
                    {selectedMime} · <span className="font-mono tabular-nums">{formatFileSize(selectedBlob.size)}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="min-h-[40px] whitespace-nowrap px-2 text-xs font-medium text-[#68707A] hover:text-[#111315] sm:min-h-0"
                >
                  Remove
                </button>
              </div>
              {previewUrl && (
                <audio controls src={previewUrl} className="h-9 w-full" />
              )}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#F2C6C0] bg-[#FDF2F0] px-3.5 py-2.5 text-xs leading-relaxed text-[#8F2416]"
            >
              {error}
            </div>
          )}

          {transcript && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="transcribed-text-output"
                  className="text-xs font-medium text-[#4A515A]"
                >
                  Transcript
                </label>
                <span className="font-mono tabular-nums text-xs text-[#68707A]">
                  {countWords(transcript)} words
                </span>
              </div>
              <textarea
                id="transcribed-text-output"
                rows={5}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                className="w-full resize-y rounded-lg border border-[#D4D9DF] bg-white p-3 text-sm leading-relaxed text-[#111315] focus:border-[#C43A28] focus:outline-none"
              />
            </div>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-[#E6E9ED] bg-white px-5 py-4 sm:px-6">
          {!transcript ? (
            <>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[40px] rounded-lg border border-[#D4D9DF] bg-white px-4 py-2 text-sm font-medium text-[#4A515A] transition-colors hover:border-[#111315] hover:text-[#111315]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedBlob || isTranscribing || isRecording}
                onClick={handleTranscribe}
                className="flex min-h-[40px] items-center gap-2 rounded-lg bg-[#111315] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#C43A28] disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isTranscribing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Transcribing...
                  </>
                ) : (
                  'Transcribe Audio'
                )}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={isTranscribing}
                onClick={handleTranscribe}
                className="mr-auto min-h-[40px] text-xs font-medium text-[#68707A] underline-offset-4 hover:text-[#111315] hover:underline"
              >
                Re-transcribe
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyTranscript(transcript, 'append');
                  handleClose();
                }}
                className="min-h-[40px] rounded-lg border border-[#D4D9DF] bg-white px-4 py-2 text-sm font-semibold text-[#111315] transition-colors hover:border-[#111315]"
              >
                Append to Text
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyTranscript(transcript, 'replace');
                  handleClose();
                }}
                className="min-h-[40px] rounded-lg bg-[#C43A28] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#A82E1E]"
              >
                Replace Text
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
