import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CitizenShell } from '../../components/layout/CitizenShell';
import { Button, EmptyState, ReportCard, ReportCardSkeleton } from '../../components/ui';
import { apiFetch } from '../../lib/api';
import { STATUS_LABELS } from '../../lib/format';
import type { ReportItem, ReportStatus } from '../../types/api';

const STATUS_TABS: Array<{ value: ReportStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Semua' },
  { value: 'BARU', label: STATUS_LABELS.BARU },
  { value: 'DIVERIFIKASI', label: STATUS_LABELS.DIVERIFIKASI },
  { value: 'DIPROSES', label: STATUS_LABELS.DIPROSES },
  { value: 'SELESAI', label: STATUS_LABELS.SELESAI },
  { value: 'DITOLAK', label: STATUS_LABELS.DITOLAK },
];

export function MyReportsPage() {
  const [statusFilter, setStatusFilter] = useState<ReportStatus | 'ALL'>('ALL');

  const query = useQuery({
    queryKey: ['reports', 'mine', statusFilter],
    queryFn: () => {
      const params = statusFilter === 'ALL' ? '' : `?status=${statusFilter}`;
      return apiFetch<ReportItem[]>(`/reports/mine${params}`);
    },
  });

  return (
    <CitizenShell>
      <header className="px-5 md:px-6 py-4 bg-surface-container-lowest md:bg-transparent border-b border-outline-variant/30 md:border-b-0 flex items-center justify-between">
        <h1 className="text-headline-md text-on-surface">Laporan Saya</h1>
        <button
          type="button"
          onClick={() => query.refetch()}
          aria-label="Muat ulang laporan"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-surface-container-low text-primary"
        >
          <RefreshCw className={`h-5 w-5 ${query.isFetching ? 'animate-spin' : ''}`} />
        </button>
      </header>

      <div className="px-5 md:px-6 pt-3 pb-2 flex gap-2 overflow-x-auto">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setStatusFilter(tab.value)}
            className={`shrink-0 min-h-[38px] rounded-full px-3.5 text-label-md transition-colors ${
              statusFilter === tab.value
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-low md:bg-surface-container-lowest text-on-surface-variant'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="p-5 md:px-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
        {query.isLoading && (
          <>
            <ReportCardSkeleton />
            <ReportCardSkeleton />
            <ReportCardSkeleton />
          </>
        )}

        {query.data && query.data.length === 0 && (
          <div className="md:col-span-2 lg:col-span-3">
            <EmptyState
              title="Belum ada laporan"
              description="Laporan yang Anda kirim akan muncul di sini beserta status penanganannya."
              action={
                <Link to="/lapor">
                  <Button size="sm">Buat Laporan Pertama</Button>
                </Link>
              }
            />
          </div>
        )}

        {query.data?.map((report) => <ReportCard key={report.id} report={report} />)}
      </div>
    </CitizenShell>
  );
}
