export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

export const DEFAULT_HISTORY_LIMIT = 40;

export function createHistoryState<T>(initial: T): HistoryState<T> {
  return {
    past: [],
    present: initial,
    future: [],
  };
}

export function pushHistory<T>(
  state: HistoryState<T>,
  next: T,
  isEqual: (a: T, b: T) => boolean = (a, b) => a === b,
  limit = DEFAULT_HISTORY_LIMIT
): HistoryState<T> {
  if (isEqual(state.present, next)) return state;
  const past = [...state.past, state.present];
  const trimmed = past.length > limit ? past.slice(past.length - limit) : past;
  return {
    past: trimmed,
    present: next,
    future: [],
  };
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  return {
    past: [...state.past, state.present],
    present: next,
    future: state.future.slice(1),
  };
}

export function canUndo<T>(state: HistoryState<T>): boolean {
  return state.past.length > 0;
}

export function canRedo<T>(state: HistoryState<T>): boolean {
  return state.future.length > 0;
}

export function isDraftContentNonEmpty(draft: {
  title: string;
  sourceText: string;
  turns: Array<{ text: string }>;
}): boolean {
  return (
    draft.title.trim().length > 0 ||
    draft.sourceText.trim().length > 0 ||
    draft.turns.some((t) => t.text.trim().length > 0)
  );
}

export function formatDraftAge(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'earlier';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
