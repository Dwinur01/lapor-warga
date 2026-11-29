import {
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Map,
  Search,
  Settings,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import { useAuthStore } from '../lib/auth';
import type { Role } from '../types/api';

interface AdminLayoutProps {
  title: string;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  children: ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: Role[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/admin/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ['ADMIN', 'SUPER_ADMIN'],
  },
  {
    to: '/admin/reports',
    label: 'Manajemen Laporan',
    icon: ClipboardList,
    roles: ['OFFICER', 'ADMIN', 'SUPER_ADMIN'],
  },
  {
    to: '/admin/map',
    label: 'Peta Sebaran',
    icon: Map,
    roles: ['ADMIN', 'SUPER_ADMIN'],
  },
  {
    to: '/admin/analytics',
    label: 'Analitik',
    icon: BarChart3,
    roles: ['ADMIN', 'SUPER_ADMIN'],
  },
  {
    to: '/admin/petugas-dinas',
    label: 'Petugas & Dinas',
    icon: Building2,
    roles: ['ADMIN', 'SUPER_ADMIN'],
  },
  {
    to: '/admin/pengguna-pengaturan',
    label: 'Pengguna & Pengaturan',
    icon: Settings,
    roles: ['SUPER_ADMIN'],
  },
];

export function AdminLayout({ title, searchValue, onSearchChange, children }: AdminLayoutProps) {
  const navigate = useNavigate();
  const { user, clearSession } = useAuthStore();

  const handleLogout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Abaikan error logout
    }
    clearSession();
    navigate('/admin/masuk', { replace: true });
  };

  const visibleNav = NAV_ITEMS.filter((item) => user && item.roles.includes(user.role));

  return (
    <div className="min-h-screen bg-surface flex">
      {/* Koreksi desain wajib: sidebar biru tua sticky setinggi layar */}
      <aside className="sticky top-0 h-screen w-64 shrink-0 bg-[#0b1c30] text-white flex flex-col justify-between p-4">
        <div>
          <div className="flex items-center gap-3 px-2 py-3 mb-6 border-b border-white/10">
            <div className="h-9 w-9 rounded-[10px] bg-primary flex items-center justify-center font-bold">
              LW
            </div>
            <div>
              <p className="text-label-lg font-bold">LaporWarga</p>
              <p className="text-label-sm text-white/60">Admin Gresik</p>
            </div>
          </div>

          <nav aria-label="Menu Admin" className="flex flex-col gap-1">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-[12px] text-label-lg transition-colors min-h-[44px] ${
                      isActive
                        ? 'bg-primary text-white'
                        : 'text-white/75 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-white/10 pt-4 flex flex-col gap-3">
          <div className="px-2">
            <p className="text-label-md text-white truncate">{user?.name}</p>
            <p className="text-label-sm text-white/60">{user?.role}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2 px-3 py-2 rounded-[12px] text-label-md text-white/80 hover:bg-white/10 min-h-[44px]"
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-surface-container-lowest border-b border-outline-variant/40 px-6 py-3 flex items-center justify-between gap-4">
          <div>
            <p className="text-label-sm text-outline">LaporWarga / Admin</p>
            <h1 className="text-headline-sm text-on-surface">{title}</h1>
          </div>

          <div className="flex items-center gap-3">
            {onSearchChange && (
              <div className="relative w-64">
                <Search className="h-4 w-4 text-outline absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  placeholder="Cari tiket / judul..."
                  value={searchValue ?? ''}
                  onChange={(e) => onSearchChange(e.target.value)}
                  className="h-10 w-full rounded-[12px] border border-outline-variant bg-surface-container-low pl-9 pr-3 text-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            )}
            <span className="h-10 w-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface-variant">
              <Bell className="h-5 w-5" />
            </span>
          </div>
        </header>

        <main className="p-6 flex-1">{children}</main>
      </div>
    </div>
  );
}
