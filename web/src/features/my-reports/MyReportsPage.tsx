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
      <header className="px-5 py-4 bg-surface-container-lowest border-b border-outline-variant/30 flex items-center justify-between">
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

      <div className="px-5 pt-3 pb-2 flex gap-2 overflow-x-auto">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setStatusFilter(tab.value)}
            className={`shrink-0 min-h-[38px] rounded-full px-3.5 text-label-md transition-colors ${
              statusFilter === tab.value
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-low text-on-surface-variant'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="p-5 flex flex-col gap-3">
        {query.isLoading && (
          <>
            <ReportCardSkeleton />
            <ReportCardSkeleton />
          </>
        )}

        {query.data && query.data.length === 0 && (
          <EmptyState
            title="Belum ada laporan"
            description="Laporan yang Anda kirim akan muncul di sini beserta status penanganannya."
            action={
              <Link to="/lapor">
                <Button size="sm">Buat Laporan Pertama</Button>
              </Link>
            }
          />
        )}

        {query.data?.map((report) => <ReportCard key={report.id} report={report} />)}
      </div>
    </CitizenShell>
  );
}
