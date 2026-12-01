import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Bell,
  Camera,
  CheckCircle2,
  Clock,
  Inbox,
  Map as MapIcon,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CitizenShell } from '../../components/layout/CitizenShell';
import { Button, Card, EmptyState, ReportCard, ReportCardSkeleton } from '../../components/ui';
import { apiFetch } from '../../lib/api';
import { useAuthStore } from '../../lib/auth';
import type { Category, RegionStats, ReportItem } from '../../types/api';

export function HomePage() {
  const { user, accessToken } = useAuthStore();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');

  const statsQuery = useQuery({
    queryKey: ['stats', 'region'],
    queryFn: () => apiFetch<RegionStats>('/stats/region'),
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<Category[]>('/categories'),
  });

  const unreadQuery = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => apiFetch<{ count: number }>('/notifications/unread-count'),
    enabled: Boolean(accessToken),
  });

  const recentQuery = useQuery({
    queryKey: ['reports', 'public', 'recent', selectedCategoryId],
    queryFn: () => {
      const catQuery = selectedCategoryId ? `&categoryId=${selectedCategoryId}` : '';
      return apiFetch<ReportItem[]>(`/reports/public?limit=6&sort=createdAt:desc${catQuery}`);
    },
  });

  const unreadCount = unreadQuery.data?.count ?? 0;
  const incoming = statsQuery.data?.incoming ?? 0;
  const inProgress = statsQuery.data?.inProgress ?? 0;
  const completed = statsQuery.data?.completed ?? 0;
  const totalReports = incoming + inProgress + completed;
  const completionRate = totalReports > 0 ? Math.round((completed / totalReports) * 100) : 0;

  return (
    <CitizenShell>
      <header className="px-5 md:px-6 pt-5 pb-4 bg-surface-container-lowest md:bg-transparent border-b border-outline-variant/30 md:border-b-0 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-fixed/60 text-primary text-label-sm mb-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span>Kabupaten Gresik, Jawa Timur</span>
          </div>
          <h1 className="text-headline-md md:text-headline-lg text-on-surface truncate">
            Halo, {user?.name ?? 'Warga Gresik'}
          </h1>
        </div>

        {/* Koreksi desain wajib: satu ikon lonceng notifikasi di Beranda */}
        <Link
          to="/notifikasi"
          aria-label="Notifikasi"
          className="relative min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center rounded-full bg-surface-container-low md:bg-surface-container-lowest text-on-surface hover:bg-surface-container border border-transparent md:border-outline-variant/40 shadow-sm transition-colors"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 h-4 min-w-[16px] px-1 rounded-full bg-urgency-kritis text-white text-[10px] font-bold flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Link>
      </header>

      <div className="p-5 md:px-6 md:pt-2 flex flex-col gap-6">
        {/* Hero + Statistik Wilayah */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[#002884] via-primary to-primary-container text-on-primary p-6 shadow-md flex flex-col justify-between gap-5">
            {/* Dekorasi latar halus */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-white/10 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 right-12 h-40 w-40 rounded-full bg-secondary-container/30 blur-xl"
            />

            <div className="relative z-10">
              {/* Indigo hanya untuk elemen AI */}
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary text-on-secondary text-label-sm font-semibold mb-3 shadow-sm">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Didukung Triase Foto AI</span>
              </span>

              <h2 className="text-headline-sm md:text-headline-md font-bold mb-2 max-w-lg">
                Ada masalah fasilitas atau lingkungan di sekitar Anda?
              </h2>
              <p className="text-body-md text-on-primary-container max-w-xl">
                Cukup foto dari lokasi, AI membantu mengenali jenis masalah dan meneruskannya ke
                dinas terkait di Gresik.
              </p>
            </div>

            <div className="relative z-10 flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <Link to="/lapor" className="w-full sm:w-auto">
                  <Button
                    variant="secondary"
                    fullWidth
                    leftIcon={<Camera className="h-4 w-4 text-primary" />}
                    className="bg-white text-primary hover:bg-surface-container-low sm:w-auto sm:px-5 shadow-sm"
                  >
                    Buat Laporan Sekarang
                  </Button>
                </Link>
                <Link
                  to="/peta"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-[12px] bg-white/15 hover:bg-white/25 text-white text-label-lg transition-colors backdrop-blur-sm"
                >
                  <MapIcon className="h-4 w-4" />
                  <span>Jelajahi Peta</span>
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/15 text-[11px] sm:text-label-sm text-white/85">
                <div className="flex items-center gap-1.5">
                  <span className="h-5 w-5 rounded-full bg-white/20 flex items-center justify-center font-bold shrink-0">
                    1
                  </span>
                  <span className="truncate">Ambil Foto</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-5 w-5 rounded-full bg-secondary flex items-center justify-center font-bold shrink-0">
                    2
                  </span>
                  <span className="truncate">Triase AI</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-5 w-5 rounded-full bg-white/20 flex items-center justify-center font-bold shrink-0">
                    3
                  </span>
                  <span className="truncate">Dinas Tangani</span>
                </div>
              </div>
            </div>
          </div>

          <section
            aria-label="Ringkasan wilayah"
            className="lg:col-span-5 rounded-[20px] bg-surface-container-lowest border border-outline-variant/40 p-5 shadow-sm flex flex-col justify-between gap-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-label-lg text-on-surface font-semibold">
                  Ringkasan Wilayah Gresik
                </h2>
                <p className="text-body-sm text-on-surface-variant">
                  Total {totalReports} laporan tercatat
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-urgency-rendah text-urgency-rendah-text text-label-sm font-semibold">
                {completionRate}% tuntas
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-[14px] bg-surface-container-low p-3 flex flex-col gap-1.5">
                <div className="h-8 w-8 rounded-[10px] bg-primary-fixed text-primary flex items-center justify-center">
                  <Inbox className="h-4 w-4" />
                </div>
                <p className="text-headline-md text-on-surface font-bold leading-none mt-1">
                  {incoming}
                </p>
                <p className="text-body-sm text-on-surface-variant">Masuk</p>
              </div>

              <div className="rounded-[14px] bg-surface-container-low p-3 flex flex-col gap-1.5">
                <div className="h-8 w-8 rounded-[10px] bg-tertiary-fixed text-tertiary flex items-center justify-center">
                  <Clock className="h-4 w-4" />
                </div>
                <p className="text-headline-md text-on-surface font-bold leading-none mt-1">
                  {inProgress}
                </p>
                <p className="text-body-sm text-on-surface-variant">Diproses</p>
              </div>

              <div className="rounded-[14px] bg-surface-container-low p-3 flex flex-col gap-1.5">
                <div className="h-8 w-8 rounded-[10px] bg-urgency-rendah text-urgency-rendah-text flex items-center justify-center">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <p className="text-headline-md text-on-surface font-bold leading-none mt-1">
                  {completed}
                </p>
                <p className="text-body-sm text-on-surface-variant">Selesai</p>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-label-sm text-on-surface-variant">
                <span>Progres penyelesaian laporan</span>
                <span className="font-semibold text-on-surface">{completionRate}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-surface-container overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-primary to-urgency-rendah-text transition-all duration-500"
                  style={{ width: `${completionRate}%` }}
                />
              </div>
            </div>
          </section>
        </div>

        {/* Laporan Terbaru + Filter Kategori Cepat */}
        <section aria-label="Laporan terbaru" className="flex flex-col gap-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-headline-sm text-on-surface">Laporan Warga Terbaru</h2>
              <p className="text-body-sm text-on-surface-variant">
                Pantau dan dukung laporan prioritas di Kabupaten Gresik
              </p>
            </div>
            <Link
              to="/peta"
              className="inline-flex items-center gap-1 text-label-lg text-primary hover:underline self-start sm:self-auto"
            >
              <span>Lihat Semua di Peta</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Filter kategori cepat */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('')}
              className={`shrink-0 min-h-[36px] rounded-full px-3.5 text-label-md transition-colors border ${
                selectedCategoryId === ''
                  ? 'bg-primary text-on-primary border-primary'
                  : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant/40 hover:border-primary/40'
              }`}
            >
              Semua Kategori
            </button>
            {categoriesQuery.data?.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(String(cat.id))}
                className={`shrink-0 min-h-[36px] rounded-full px-3.5 text-label-md transition-colors border ${
                  selectedCategoryId === String(cat.id)
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant/40 hover:border-primary/40'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentQuery.isLoading && (
              <>
                <ReportCardSkeleton />
                <ReportCardSkeleton />
                <ReportCardSkeleton />
              </>
            )}

            {recentQuery.isError && (
              <div className="md:col-span-2 lg:col-span-3">
                <EmptyState
                  title="Gagal memuat laporan"
                  description="Periksa koneksi internet Anda lalu coba muat ulang."
                  action={
                    <Button size="sm" onClick={() => recentQuery.refetch()}>
                      Coba Lagi
                    </Button>
                  }
                />
              </div>
            )}

            {recentQuery.data && recentQuery.data.length === 0 && (
              <div className="md:col-span-2 lg:col-span-3">
                <Card className="py-8">
                  <EmptyState
                    title="Belum ada laporan"
                    description={
                      selectedCategoryId
                        ? 'Belum ada laporan publik untuk kategori ini.'
                        : 'Jadilah warga pertama yang melaporkan masalah lingkungan di Gresik.'
                    }
                    action={
                      selectedCategoryId ? (
                        <Button size="sm" variant="outline" onClick={() => setSelectedCategoryId('')}>
                          Tampilkan Semua
                        </Button>
                      ) : undefined
                    }
                  />
                </Card>
              </div>
            )}

            {recentQuery.data?.map((report) => <ReportCard key={report.id} report={report} />)}
          </div>
        </section>
      </div>
    </CitizenShell>
  );
}
