import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
<<<<<<< HEAD
      className="fixed right-4 bottom-[calc(6.875rem+env(safe-area-inset-bottom,0px))] left-4 z-50 flex items-center gap-2 rounded-lg border border-[#F2C6C0] bg-[#111315] px-3.5 py-2 text-xs font-medium text-white shadow-lg sm:right-auto md:bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] sm:max-w-md"
=======
      className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] left-4 z-50 flex items-center gap-2 rounded-lg border border-[#F2C6C0] bg-[#111315] px-3.5 py-2 text-xs font-medium text-white shadow-lg sm:right-auto sm:bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] sm:max-w-md"
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#F2A699]" aria-hidden="true" />
      <span>Offline mode — your drafts and saved audio remain available.</span>
    </div>
  );
}
