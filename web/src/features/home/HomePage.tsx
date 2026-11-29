import { useQuery } from '@tanstack/react-query';
import { Bell, Camera, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CitizenShell } from '../../components/layout/CitizenShell';
import { Button, Card, EmptyState, ReportCard, ReportCardSkeleton } from '../../components/ui';
import { apiFetch } from '../../lib/api';
import { useAuthStore } from '../../lib/auth';
import type { RegionStats, ReportItem } from '../../types/api';

export function HomePage() {
  const { user, accessToken } = useAuthStore();

  const statsQuery = useQuery({
    queryKey: ['stats', 'region'],
    queryFn: () => apiFetch<RegionStats>('/stats/region'),
  });

  const unreadQuery = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => apiFetch<{ count: number }>('/notifications/unread-count'),
    enabled: Boolean(accessToken),
  });

  const recentQuery = useQuery({
    queryKey: ['reports', 'public', 'recent'],
    queryFn: () => apiFetch<ReportItem[]>('/reports/public?limit=5&sort=createdAt:desc'),
  });

  const unreadCount = unreadQuery.data?.count ?? 0;

  return (
    <CitizenShell>
      <header className="px-5 pt-5 pb-4 bg-surface-container-lowest border-b border-outline-variant/30 flex items-center justify-between">
        <div>
          <p className="text-body-sm text-on-surface-variant flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-primary" />
            <span>Kabupaten Gresik, Jawa Timur</span>
          </p>
          <h1 className="text-headline-md text-on-surface">
            Halo, {user?.name ?? 'Warga Gresik'}
          </h1>
        </div>

        {/* Koreksi desain wajib: satu ikon lonceng notifikasi di Beranda */}
        <Link
          to="/notifikasi"
          aria-label="Notifikasi"
          className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full bg-surface-container-low text-on-surface hover:bg-surface-container"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 h-4 min-w-[16px] px-1 rounded-full bg-urgency-kritis text-white text-[10px] font-bold flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Link>
      </header>

      <div className="p-5 flex flex-col gap-5">
        <Card className="bg-gradient-to-br from-primary to-primary-container text-on-primary border-0">
          <h2 className="text-headline-sm mb-1">Ada masalah di sekitar Anda?</h2>
          <p className="text-body-md text-on-primary-container mb-4">
            Foto masalahnya dan biarkan AI membantu meneruskan ke dinas terkait di Gresik.
          </p>
          <Link to="/lapor">
            <Button
              variant="secondary"
              fullWidth
              leftIcon={<Camera className="h-4 w-4 text-primary" />}
              className="bg-white text-primary hover:bg-surface-container-low"
            >
              Buat Laporan Sekarang
            </Button>
          </Link>
        </Card>

        <section aria-label="Ringkasan wilayah">
          <h2 className="text-label-lg text-on-surface mb-2.5">Ringkasan Laporan Gresik</h2>
          <div className="grid grid-cols-3 gap-2.5">
            <Card variant="flat" className="p-3 text-center">
              <p className="text-headline-md text-primary font-bold">
                {statsQuery.data?.incoming ?? 0}
              </p>
              <p className="text-body-sm text-on-surface-variant">Masuk</p>
            </Card>
            <Card variant="flat" className="p-3 text-center">
              <p className="text-headline-md text-tertiary font-bold">
                {statsQuery.data?.inProgress ?? 0}
              </p>
              <p className="text-body-sm text-on-surface-variant">Diproses</p>
            </Card>
            <Card variant="flat" className="p-3 text-center">
              <p className="text-headline-md text-urgency-rendah-text font-bold">
                {statsQuery.data?.completed ?? 0}
              </p>
              <p className="text-body-sm text-on-surface-variant">Selesai</p>
            </Card>
          </div>
        </section>

        <section aria-label="Laporan terbaru">
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-label-lg text-on-surface">Laporan Terbaru</h2>
            <Link to="/peta" className="text-label-md text-primary">
              Lihat Peta
            </Link>
          </div>

          <div className="flex flex-col gap-3">
            {recentQuery.isLoading && (
              <>
                <ReportCardSkeleton />
                <ReportCardSkeleton />
              </>
            )}

            {recentQuery.isError && (
              <EmptyState
                title="Gagal memuat laporan"
                description="Periksa koneksi internet Anda lalu coba muat ulang."
                action={
                  <Button size="sm" onClick={() => recentQuery.refetch()}>
                    Coba Lagi
                  </Button>
                }
              />
            )}

            {recentQuery.data && recentQuery.data.length === 0 && (
              <EmptyState
                title="Belum ada laporan"
                description="Jadilah warga pertama yang melaporkan masalah lingkungan di Gresik."
              />
            )}

            {recentQuery.data?.map((report) => <ReportCard key={report.id} report={report} />)}
          </div>
        </section>
      </div>
    </CitizenShell>
  );
}
