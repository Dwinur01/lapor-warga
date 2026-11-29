import type { ReactNode } from 'react';
import { BottomNav } from './BottomNav';
import { OfflineBanner } from './OfflineBanner';

interface CitizenShellProps {
  children: ReactNode;
  hideBottomNav?: boolean;
}

export function CitizenShell({ children, hideBottomNav = false }: CitizenShellProps) {
  return (
    <div className="min-h-screen bg-surface-container-low flex justify-center">
      <div className="w-full max-w-md min-h-screen bg-surface shadow-sm flex flex-col relative">
        <OfflineBanner />
        <div className={`flex-1 ${hideBottomNav ? '' : 'pb-24'}`}>{children}</div>
        {!hideBottomNav && <BottomNav />}
      </div>
    </div>
  );
}
