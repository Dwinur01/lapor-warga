import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { listOfflineDrafts } from '../../lib/offline-db';

export function OfflineBanner() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [draftCount, setDraftCount] = useState(0);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    listOfflineDrafts()
      .then((drafts) => setDraftCount(drafts.length))
      .catch(() => {});

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline && draftCount === 0) {
    return null;
  }

  return (
    <div
      role="status"
      className={`px-4 py-2 text-body-sm flex items-center gap-2 ${
        !isOnline
          ? 'bg-urgency-sedang text-urgency-sedang-text'
          : 'bg-primary-fixed text-on-primary-fixed'
      }`}
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>
        {!isOnline
          ? 'Anda sedang offline. Laporan akan disimpan sebagai draf di perangkat.'
          : `${draftCount} draf offline tersimpan. Buka menu Buat Laporan untuk mengirim.`}
      </span>
    </div>
  );
}
