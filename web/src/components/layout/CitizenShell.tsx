import { FileText, Home, Map, Plus, User } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { BottomNav } from './BottomNav';
import { OfflineBanner } from './OfflineBanner';

interface CitizenShellProps {
  children: ReactNode;
  hideBottomNav?: boolean;
  /** Lebar maksimal konten pada layar tablet/desktop */
  maxWidth?: 'md' | '3xl' | '5xl' | '6xl';
}

const MAX_WIDTH_CLASS: Record<NonNullable<CitizenShellProps['maxWidth']>, string> = {
  md: 'md:max-w-md',
  '3xl': 'md:max-w-3xl',
  '5xl': 'md:max-w-5xl',
  '6xl': 'md:max-w-6xl',
};

export function CitizenShell({
  children,
  hideBottomNav = false,
  maxWidth = '6xl',
}: CitizenShellProps) {
  const desktopNavClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 px-3 py-2 rounded-[10px] text-label-lg transition-colors min-h-[40px] ${
      isActive
        ? 'bg-primary-fixed text-primary font-semibold'
        : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
    }`;

  return (
    <div className="min-h-screen bg-surface-container-low flex flex-col">
      {!hideBottomNav && (
        <header className="hidden md:block sticky top-0 z-40 bg-surface-container-lowest/95 backdrop-blur border-b border-outline-variant/40">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
            <Link to="/beranda" className="flex items-center gap-2.5 shrink-0">
              <div className="h-9 w-9 rounded-[10px] bg-primary flex items-center justify-center text-on-primary font-bold text-label-lg">
                LW
              </div>
              <div>
                <p className="text-label-lg font-bold text-on-surface leading-tight">LaporWarga</p>
                <p className="text-label-sm text-on-surface-variant leading-tight">
                  Kabupaten Gresik
                </p>
              </div>
            </Link>

            <nav aria-label="Navigasi desktop" className="flex items-center gap-1">
              <NavLink to="/beranda" className={desktopNavClass}>
                <Home className="h-4 w-4" />
                <span>Beranda</span>
              </NavLink>
              <NavLink to="/peta" className={desktopNavClass}>
                <Map className="h-4 w-4" />
                <span>Peta</span>
              </NavLink>
              <NavLink to="/laporan-saya" className={desktopNavClass}>
                <FileText className="h-4 w-4" />
                <span>Laporan Saya</span>
              </NavLink>
              <NavLink to="/profil" className={desktopNavClass}>
                <User className="h-4 w-4" />
                <span>Profil</span>
              </NavLink>
            </nav>

            <Link
              to="/lapor"
              className="inline-flex items-center gap-2 px-4 h-10 rounded-[12px] bg-primary text-on-primary text-label-lg font-semibold hover:bg-primary-container transition-colors shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Buat Laporan</span>
            </Link>
          </div>
        </header>
      )}

      <div
        className={`w-full ${MAX_WIDTH_CLASS[maxWidth]} mx-auto flex-1 flex flex-col bg-surface md:bg-transparent shadow-sm md:shadow-none relative`}
      >
        <OfflineBanner />
        <div className={`flex-1 flex flex-col ${hideBottomNav ? '' : 'pb-24 md:pb-8'}`}>
          {children}
        </div>
        {!hideBottomNav && <BottomNav />}
      </div>
    </div>
  );
}
