import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Columns3, Download, Table2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
  Select,
  Skeleton,
  StatusBadge,
  UrgencyBadge,
  useToastStore,
} from '../components/ui';
import { apiFetch, apiFetchWithMeta } from '../lib/api';
import { useAuthStore } from '../lib/auth';
import { formatDateTime, STATUS_LABELS } from '../lib/format';
import type { Category, ReportItem, ReportStatus, Urgency } from '../types/api';
import { AdminLayout } from './AdminLayout';

const KANBAN_COLUMNS: ReportStatus[] = ['BARU', 'DIVERIFIKASI', 'DIPROSES', 'SELESAI', 'DITOLAK'];

export function AdminReportsPage() {
  const queryClient = useQueryClient();
  const showToast = useToastStore((s) => s.show);

  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [draggedReportId, setDraggedReportId] = useState<string | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<Category[]>('/categories'),
  });

  const reportsQuery = useQuery({
    queryKey: ['admin', 'reports', search, statusFilter, urgencyFilter, categoryFilter, page],
    queryFn: () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: '20',
        ...(search ? { q: search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(urgencyFilter ? { urgency: urgencyFilter } : {}),
        ...(categoryFilter ? { categoryId: categoryFilter } : {}),
      });
      return apiFetchWithMeta<ReportItem[]>(`/admin/reports?${params.toString()}`);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ReportStatus }) =>
      apiFetch(`/admin/reports/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
      showToast('Status laporan diperbarui', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status', 'error');
    },
  });

  const bulkMutation = useMutation({
    mutationFn: (status: ReportStatus) =>
      apiFetch('/admin/reports/bulk', {
        method: 'POST',
        body: JSON.stringify({ ids: selectedIds, action: 'status', value: status }),
      }),
    onSuccess: () => {
      setSelectedIds([]);
      queryClient.invalidateQueries({ queryKey: ['admin', 'reports'] });
      showToast('Aksi massal berhasil diterapkan', 'success');
    },
  });

  const items = reportsQuery.data?.data ?? [];
  const total = reportsQuery.data?.meta?.total ?? 0;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleExportCsv = async () => {
    try {
      const token = useAuthStore.getState().accessToken;
      const params = new URLSearchParams({
        ...(search ? { q: search } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(urgencyFilter ? { urgency: urgencyFilter } : {}),
        ...(categoryFilter ? { categoryId: categoryFilter } : {}),
      });
      const res = await fetch(`/api/v1/admin/reports/export?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error('Gagal mengekspor CSV');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'laporan-laporwarga.csv';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Ekspor CSV berhasil', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal ekspor CSV', 'error');
    }
  };

  return (
    <AdminLayout title="Manajemen Laporan" searchValue={search} onSearchChange={setSearch}>
      <div className="flex flex-col gap-4">
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="w-40">
              <Select
                placeholder="Semua Status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                options={KANBAN_COLUMNS.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
              />
            </div>
            <div className="w-40">
              <Select
                placeholder="Semua Urgensi"
                value={urgencyFilter}
                onChange={(e) => {
                  setUrgencyFilter(e.target.value);
                  setPage(1);
                }}
                options={[
                  { value: 'KRITIS', label: 'Kritis' },
                  { value: 'TINGGI', label: 'Tinggi' },
                  { value: 'SEDANG', label: 'Sedang' },
                  { value: 'RENDAH', label: 'Rendah' },
                ]}
              />
            </div>
            <div className="w-48">
              <Select
                placeholder="Semua Kategori"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                options={categoriesQuery.data?.map((c) => ({ value: c.id, label: c.name })) ?? []}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedIds.length > 0 && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => bulkMutation.mutate('DIVERIFIKASI')}
              >
                Verifikasi ({selectedIds.length})
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Download className="h-4 w-4" />}
              onClick={handleExportCsv}
            >
              Ekspor CSV
            </Button>
            <Button
              size="sm"
              variant={viewMode === 'table' ? 'primary' : 'outline'}
              leftIcon={<Table2 className="h-4 w-4" />}
              onClick={() => setViewMode('table')}
            >
              Tabel
            </Button>
            <Button
              size="sm"
              variant={viewMode === 'kanban' ? 'primary' : 'outline'}
              leftIcon={<Columns3 className="h-4 w-4" />}
              onClick={() => setViewMode('kanban')}
            >
              Kanban
            </Button>
          </div>
        </Card>

        {reportsQuery.isLoading ? (
          <Skeleton className="h-72 w-full" />
        ) : viewMode === 'table' ? (
          <Card className="overflow-x-auto">
            <table className="w-full text-left text-body-sm">
              <thead>
                <tr className="border-b border-outline-variant/40 text-on-surface-variant">
                  <th className="py-2 pr-2 w-8"></th>
                  <th className="py-2 pr-3">Tiket</th>
                  <th className="py-2 pr-3">Judul</th>
                  <th className="py-2 pr-3">Kategori</th>
                  <th className="py-2 pr-3">Urgensi</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Dinas</th>
                  <th className="py-2">Tanggal</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id} className="border-b border-outline-variant/20 hover:bg-surface-container-low/50">
                    <td className="py-2.5 pr-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(r.id)}
                        onChange={() => toggleSelect(r.id)}
                        aria-label={`Pilih ${r.ticketCode}`}
                      />
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-primary">
                      <Link to={`/admin/reports/${r.id}`}>{r.ticketCode}</Link>
                    </td>
                    <td className="py-2.5 pr-3 max-w-[260px] truncate">
                      <Link to={`/admin/reports/${r.id}`} className="hover:underline">
                        {r.title}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3">{r.category.name}</td>
                    <td className="py-2.5 pr-3">
                      <UrgencyBadge urgency={r.urgency as Urgency} />
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-2.5 pr-3">{r.department?.code ?? '-'}</td>
                    <td className="py-2.5 text-outline">{formatDateTime(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex items-center justify-between pt-4 text-body-sm text-on-surface-variant">
              <span>Total: {total} laporan</span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Sebelumnya
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page * 20 >= total}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-5 gap-3 items-start">
            {KANBAN_COLUMNS.map((colStatus) => {
              const colItems = items.filter((r) => r.status === colStatus);
              return (
                <div
                  key={colStatus}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggedReportId) {
                      statusMutation.mutate({ id: draggedReportId, status: colStatus });
                      setDraggedReportId(null);
                    }
                  }}
                  className="rounded-DEFAULT bg-surface-container-low p-3 min-h-[420px] flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-outline-variant/40">
                    <span className="text-label-md text-on-surface">{STATUS_LABELS[colStatus]}</span>
                    <span className="text-label-sm text-outline">{colItems.length}</span>
                  </div>
                  {colItems.map((r) => (
                    <div
                      key={r.id}
                      draggable
                      onDragStart={() => setDraggedReportId(r.id)}
                      className="rounded-[12px] bg-surface-container-lowest p-3 border border-outline-variant/40 shadow-sm cursor-grab flex flex-col gap-1.5"
                    >
                      <Link
                        to={`/admin/reports/${r.id}`}
                        className="text-label-sm text-primary font-semibold"
                      >
                        {r.ticketCode}
                      </Link>
                      <p className="text-label-md text-on-surface line-clamp-2">{r.title}</p>
                      <UrgencyBadge urgency={r.urgency} />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
