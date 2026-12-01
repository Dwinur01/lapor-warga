import { FileText, Home, Map, Plus, User } from 'lucide-react';
import { NavLink } from 'react-router-dom';

export function BottomNav() {
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex flex-col items-center justify-center gap-0.5 min-h-[44px] min-w-[56px] text-label-sm transition-colors ${
      isActive ? 'text-primary font-semibold' : 'text-on-surface-variant'
    }`;

  return (
    <nav
      aria-label="Navigasi utama"
      className="md:hidden fixed bottom-0 left-1/2 -translate-x-1/2 z-40 w-full bg-surface-container-lowest/95 backdrop-blur border-t border-outline-variant/40 px-2 py-1.5"
    >
      <div className="flex items-center justify-around">
        <NavLink to="/beranda" className={linkClass}>
          <Home className="h-5 w-5" />
          <span>Beranda</span>
        </NavLink>

        <NavLink to="/peta" className={linkClass}>
          <Map className="h-5 w-5" />
          <span>Peta</span>
        </NavLink>

        <NavLink
          to="/lapor"
          aria-label="Buat laporan baru"
          className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-lg hover:bg-primary-container transition-transform active:scale-95"
        >
          <Plus className="h-7 w-7" />
        </NavLink>

        <NavLink to="/laporan-saya" className={linkClass}>
          <FileText className="h-5 w-5" />
          <span>Laporan</span>
        </NavLink>

        <NavLink to="/profil" className={linkClass}>
          <User className="h-5 w-5" />
          <span>Profil</span>
        </NavLink>
      </div>
    </nav>
  );
}
