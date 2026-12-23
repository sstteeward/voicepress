import { useState, useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const [message, say] = useState('');
  useEffect(() => {
    let timer = 0;
    function receive(e: Event) {
      say((e as CustomEvent).detail);
      clearTimeout(timer);
      timer = window.setTimeout(() => say(''), 3000);
    }
    window.addEventListener('vp-message', receive);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('vp-message', receive);
    };
  }, []);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      className="vp m-auto max-h-[90dvh] w-[min(94vw,720px)] rounded-2xl border border-line bg-surface p-5 text-ink shadow-xl backdrop:bg-black/45 sm:p-7"
    >
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold">{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X size={16} />
        </button>
      </div>
      {message && (
        <p role="status" className="mb-3 text-accent">
          {message}
        </p>
      )}
      {children}
    </dialog>
  );
}
