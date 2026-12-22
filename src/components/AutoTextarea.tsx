import { useEffect, useRef } from 'react';
import type { TextareaHTMLAttributes } from 'react';

interface AutoTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
}

/**
 * Textarea that seamlessly fits its wrapped text height across viewport resizes
 * so dialogue lines and titles never clip on desktop or mobile.
 */
export function AutoTextarea({ value, className, ...props }: AutoTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let rafId: number | null = null;
    let lastWidth = Math.round(el.getBoundingClientRect().width);

    const adjustHeight = () => {
      el.style.height = 'auto';
      const nextHeight = `${el.scrollHeight}px`;
      if (el.style.height !== nextHeight) {
        el.style.height = nextHeight;
      }
    };

    adjustHeight();

    const scheduleAdjust = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        adjustHeight();
      });
    };

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const nextWidth = Math.round(entry.contentRect.width);
        if (nextWidth !== lastWidth) {
          lastWidth = nextWidth;
          scheduleAdjust();
        }
      });
      observer.observe(el);
      return () => {
        observer.disconnect();
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
        }
      };
    }

    window.addEventListener('resize', scheduleAdjust);
    return () => {
      window.removeEventListener('resize', scheduleAdjust);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [value]);

  return (
    <textarea
      ref={ref}
      value={value}
      className={`overflow-hidden ${className ?? ''}`}
      {...props}
    />
  );
}
