import type { KeyboardEvent } from 'react';

export function handleTabListKeyDown<T extends string>(
  event: KeyboardEvent<HTMLDivElement>,
  tabIds: readonly T[],
  currentId: T,
  onSelect: (id: T) => void
): void {
  const currentIndex = tabIds.indexOf(currentId);
  if (currentIndex < 0) return;

  let nextIndex = -1;
  switch (event.key) {
    case 'ArrowRight':
      nextIndex = (currentIndex + 1) % tabIds.length;
      break;
    case 'ArrowLeft':
      nextIndex = (currentIndex - 1 + tabIds.length) % tabIds.length;
      break;
    case 'Home':
      nextIndex = 0;
      break;
    case 'End':
      nextIndex = tabIds.length - 1;
      break;
    default:
      return;
  }

  event.preventDefault();
  const nextId = tabIds[nextIndex];
  onSelect(nextId);

  const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
  buttons[nextIndex]?.focus();
}
