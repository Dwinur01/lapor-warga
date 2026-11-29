import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Send, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  AiBadge,
  Button,
  Card,
  Input,
  Select,
  Skeleton,
  StatusBadge,
  Timeline,
  UrgencyBadge,
  useToastStore,
} from '../components/ui';
import { apiFetch } from '../lib/api';
import { useAuthStore } from '../lib/auth';
import { formatDateTime } from '../lib/format';
import type {
  Category,
  Department,
  ReportPhoto,
  ReportStatus,
  StatusLogItem,
  Urgency,
} from '../types/api';
import { AdminLayout } from './AdminLayout';

interface AdminReportDetail {
  id: string;
  ticketCode: string;
  title: string;
  description: string | null;
  address: string | null;
  urgency: Urgency;
  status: ReportStatus;
  slaDueAt: string | null;
  categoryId: number;
  departmentId: number | null;
  assigneeId: string | null;
  aiStatus: string;
  aiConfidence: number | null;
  aiReason: string | null;
  aiCorrected: boolean;
  reporter: { name: string; phone: string | null };
  photos: ReportPhoto[];
  statusLogs: StatusLogItem[];
  comments: Array<{
    id: string;
    body: string;
    isInternal: boolean;
    createdAt: string;
    user: { name: string; role: string };
  }>;
}

interface OfficerItem {
  id: string;
  name: string;
  departmentId: number | null;
}

export function AdminReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const showToast = useToastStore((s) => s.show);

  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  const detailQuery = useQuery({
    queryKey: ['admin', 'report', id],
    queryFn: () => apiFetch<AdminReportDetail>(`/admin/reports/${id}`),
    enabled: Boolean(id),
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<Category[]>('/categories'),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => apiFetch<Department[]>('/departments'),
  });

  const officersQuery = useQuery({
    queryKey: ['admin', 'officers'],
    queryFn: () => apiFetch<OfficerItem[]>('/admin/officers'),
    enabled: isAdmin,
  });

  const r = detailQuery.data;

  const [catId, setCatId] = useState<number | ''>('');
  const [urgency, setUrgency] = useState<Urgency>('SEDANG');
  const [deptId, setDeptId] = useState<number | ''>('');
  const [assigneeId, setAssigneeId] = useState('');
  const [nextStatus, setNextStatus] = useState<ReportStatus>('DIVERIFIKASI');
  const [statusNote, setStatusNote] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [isInternal, setIsInternal] = useState(true);

  useEffect(() => {
    if (!r) return;
    setCatId(r.categoryId);
    setUrgency(r.urgency);
    setDeptId(r.departmentId ?? '');
    setAssigneeId(r.assigneeId ?? '');
    setNextStatus(
      r.status === 'BARU'
        ? 'DIVERIFIKASI'
        : r.status === 'DIVERIFIKASI'
          ? 'DIPROSES'
          : r.status === 'DIPROSES'
            ? 'SELESAI'
            : r.status,
    );
  }, [r]);

  const refreshDetail = () => queryClient.invalidateQueries({ queryKey: ['admin', 'report', id] });

  const correctionMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/admin/reports/${id}/ai-correction`, {
        method: 'PATCH',
        body: JSON.stringify({
          categoryId: catId ? Number(catId) : undefined,
          urgency,
          departmentId: deptId ? Number(deptId) : undefined,
        }),
      }),
    onSuccess: () => {
      refreshDetail();
      showToast('Koreksi AI disimpan', 'success');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Gagal koreksi', 'error'),
  });

  const assignMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/admin/reports/${id}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({
          departmentId: Number(deptId),
          assigneeId: assigneeId || null,
        }),
      }),
    onSuccess: () => {
      refreshDetail();
      showToast('Penugasan disimpan', 'success');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Gagal menugaskan', 'error'),
  });

  const statusMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/admin/reports/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus,
          note: statusNote || undefined,
          rejectReason: nextStatus === 'DITOLAK' ? rejectReason : undefined,
        }),
      }),
    onSuccess: () => {
      setStatusNote('');
      setRejectReason('');
      refreshDetail();
      showToast('Status laporan diperbarui', 'success');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Gagal ubah status', 'error'),
  });

  const proofMutation = useMutation({
    mutationFn: (files: FileList) => {
      const form = new FormData();
      Array.from(files).forEach((f) => form.append('photos', f));
      return apiFetch(`/admin/reports/${id}/proof`, { method: 'POST', body: form });
    },
    onSuccess: () => {
      refreshDetail();
      showToast('Foto bukti diunggah', 'success');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Gagal unggah bukti', 'error'),
  });

  const commentMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/admin/reports/${id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body: commentBody, isInternal }),
      }),
    onSuccess: () => {
      setCommentBody('');
      refreshDetail();
      showToast('Catatan ditambahkan', 'success');
    },
  });

  return (
    <AdminLayout title={r ? `Detail ${r.ticketCode}` : 'Detail Laporan'}>
      {detailQuery.isLoading || !r ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <div className="grid grid-cols-12 gap-5">
          <div className="col-span-7 flex flex-col gap-5">
            <Card>
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <StatusBadge status={r.status} />
                  <UrgencyBadge urgency={r.urgency} />
                </div>
                {r.slaDueAt && (
                  <span className="inline-flex items-center gap-1 text-body-sm text-on-surface-variant">
                    <Clock className="h-4 w-4 text-primary" />
                    SLA: {formatDateTime(r.slaDueAt)}
                  </span>
                )}
              </div>
              <h2 className="text-headline-md text-on-surface mb-2">{r.title}</h2>
              <p className="text-body-md text-on-surface-variant mb-3">
                {r.description ?? 'Tidak ada deskripsi tambahan.'}
              </p>
              <p className="text-body-sm text-outline">
                Lokasi: {r.address ?? '-'} • Pelapor: {r.reporter.name} ({r.reporter.phone ?? '-'})
              </p>
            </Card>

            <Card>
              <h3 className="text-label-lg text-on-surface mb-3">Galeri Foto Laporan & Bukti</h3>
              <div className="grid grid-cols-3 gap-3">
                {r.photos.map((p) => (
                  <div key={p.id} className="relative rounded-[12px] overflow-hidden border border-outline-variant/40">
                    <img src={p.url} alt={p.kind} className="h-32 w-full object-cover" />
                    <span className="absolute bottom-1 left-1 rounded bg-black/70 text-white px-1.5 py-0.5 text-[10px]">
                      {p.kind}
                    </span>
                  </div>
                ))}
              </div>
              <label className="mt-3 inline-flex items-center gap-2 cursor-pointer text-label-md text-primary">
                <Upload className="h-4 w-4" />
                <span>Unggah Foto Bukti Penyelesaian (PROOF)</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  data-testid="admin-proof-input"
                  onChange={(e) => e.target.files && proofMutation.mutate(e.target.files)}
                />
              </label>
            </Card>

            <Card>
              <h3 className="text-label-lg text-on-surface mb-3">Log Aktivitas</h3>
              <Timeline logs={r.statusLogs} />
            </Card>
          </div>

          <div className="col-span-5 flex flex-col gap-5">
            {isAdmin && (
              <Card variant="ai" className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <AiBadge />
                  <span className="text-label-sm text-on-secondary-fixed-variant">
                    {r.aiConfidence ? `Confidence ${Math.round(r.aiConfidence * 100)}%` : r.aiStatus}
                  </span>
                </div>
                {r.aiReason && <p className="text-body-sm text-on-surface">{r.aiReason}</p>}
                <Select
                  label="Kategori"
                  value={catId}
                  onChange={(e) => setCatId(Number(e.target.value))}
                  options={categoriesQuery.data?.map((c) => ({ value: c.id, label: c.name })) ?? []}
                />
                <Select
                  label="Urgensi"
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as Urgency)}
                  options={[
                    { value: 'KRITIS', label: 'Kritis' },
                    { value: 'TINGGI', label: 'Tinggi' },
                    { value: 'SEDANG', label: 'Sedang' },
                    { value: 'RENDAH', label: 'Rendah' },
                  ]}
                />
                <Button
                  variant="ai"
                  isLoading={correctionMutation.isPending}
                  onClick={() => correctionMutation.mutate()}
                >
                  Simpan Koreksi AI
                </Button>
              </Card>
            )}

            {isAdmin && (
              <Card className="flex flex-col gap-3">
                <h3 className="text-label-lg text-on-surface">Penugasan Dinas & Petugas</h3>
                <Select
                  label="Dinas"
                  value={deptId}
                  onChange={(e) => setDeptId(Number(e.target.value))}
                  options={
                    departmentsQuery.data?.map((d) => ({ value: d.id, label: d.name })) ?? []
                  }
                />
                <Select
                  label="Petugas Lapangan"
                  placeholder="Belum ditugaskan"
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  options={officersQuery.data?.map((o) => ({ value: o.id, label: o.name })) ?? []}
                />
                <Button isLoading={assignMutation.isPending} onClick={() => assignMutation.mutate()}>
                  Simpan Penugasan
                </Button>
              </Card>
            )}

            <Card className="flex flex-col gap-3">
              <h3 className="text-label-lg text-on-surface">Ubah Status Laporan</h3>
              <Select
                label="Status Baru"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as ReportStatus)}
                options={[
                  { value: 'DIVERIFIKASI', label: 'Diverifikasi' },
                  { value: 'DIPROSES', label: 'Diproses' },
                  { value: 'SELESAI', label: 'Selesai (wajib foto bukti)' },
                  { value: 'DITOLAK', label: 'Ditolak (wajib alasan)' },
                ]}
              />
              <Input
                label="Catatan"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Catatan progres penanganan..."
              />
              {nextStatus === 'DITOLAK' && (
                <Input
                  label="Alasan Penolakan"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Wajib diisi..."
                />
              )}
              <Button isLoading={statusMutation.isPending} onClick={() => statusMutation.mutate()}>
                Perbarui Status
              </Button>
            </Card>

            <Card className="flex flex-col gap-3">
              <h3 className="text-label-lg text-on-surface">Catatan Internal & Komentar</h3>
              <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
                {r.comments.map((c) => (
                  <div
                    key={c.id}
                    className={`rounded-[10px] p-2.5 text-body-sm ${
                      c.isInternal ? 'bg-urgency-sedang/30' : 'bg-surface-container-low'
                    }`}
                  >
                    <div className="flex justify-between text-label-sm text-outline">
                      <span className="font-semibold text-on-surface">
                        {c.user.name} {c.isInternal ? '(Internal)' : '(Publik)'}
                      </span>
                      <span>{formatDateTime(c.createdAt)}</span>
                    </div>
                    <p className="mt-1">{c.body}</p>
                  </div>
                ))}
              </div>
              <Input
                placeholder="Tulis catatan..."
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
              />
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-body-sm">
                  <input
                    type="checkbox"
                    checked={isInternal}
                    onChange={(e) => setIsInternal(e.target.checked)}
                  />
                  <span>Catatan internal (tersembunyi dari warga)</span>
                </label>
                <Button
                  size="sm"
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                  onClick={() => commentBody.trim() && commentMutation.mutate()}
                >
                  Kirim
                </Button>
              </div>
            </Card>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
