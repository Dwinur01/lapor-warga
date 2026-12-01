import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Building2, MapPin, Send, ThumbsUp, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CitizenShell } from '../../components/layout/CitizenShell';
import { LeafletMap } from '../../components/map/LeafletMap';
import {
  Button,
  Card,
  CategoryBadge,
  EmptyState,
  Input,
  Skeleton,
  StatusBadge,
  Timeline,
  UrgencyBadge,
  useToastStore,
} from '../../components/ui';
import { apiFetch } from '../../lib/api';
import { useAuthStore } from '../../lib/auth';
import { formatDateTime } from '../../lib/format';
import type { CommentItem, ReportItem } from '../../types/api';

export function ReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { accessToken } = useAuthStore();
  const showToast = useToastStore((s) => s.show);

  const [commentBody, setCommentBody] = useState('');
  const [sliderPercent, setSliderPercent] = useState(50);

  const reportQuery = useQuery({
    queryKey: ['report', id],
    queryFn: () => apiFetch<ReportItem>(`/reports/${id}`),
    enabled: Boolean(id),
  });

  const commentsQuery = useQuery({
    queryKey: ['report', id, 'comments'],
    queryFn: () => apiFetch<CommentItem[]>(`/reports/${id}/comments`),
    enabled: Boolean(id),
  });

  const supportMutation = useMutation({
    mutationFn: (currentlySupported: boolean) =>
      apiFetch<{ supportCount: number; hasSupported: boolean }>(`/reports/${id}/support`, {
        method: currentlySupported ? 'DELETE' : 'POST',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report', id] });
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui dukungan', 'error');
    },
  });

  const commentMutation = useMutation({
    mutationFn: (body: string) =>
      apiFetch<CommentItem>(`/reports/${id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      }),
    onSuccess: () => {
      setCommentBody('');
      queryClient.invalidateQueries({ queryKey: ['report', id, 'comments'] });
      showToast('Komentar ditambahkan', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim komentar', 'error');
    },
  });

  const report = reportQuery.data;
  const beforePhoto = report?.photos.find((p) => p.kind === 'REPORT');
  const afterPhoto = report?.photos.find((p) => p.kind === 'PROOF');

  return (
    <CitizenShell hideBottomNav maxWidth="5xl">
      <header className="px-4 md:px-6 py-3 bg-surface-container-lowest border-b border-outline-variant/30 flex items-center gap-2 sticky top-0 z-30 md:rounded-b-lg">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Kembali"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-surface-container-low"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-headline-sm text-on-surface">Detail Laporan</h1>
          {report && <p className="text-label-sm text-outline">{report.ticketCode}</p>}
        </div>
      </header>

      <div className="p-5 flex flex-col gap-4">
        {reportQuery.isLoading && (
          <>
            <Skeleton className="h-52 w-full" />
            <Skeleton className="h-28 w-full" />
          </>
        )}

        {reportQuery.isError && (
          <EmptyState
            title="Laporan tidak ditemukan"
            description="Laporan mungkin telah dihapus atau ID tidak valid."
            action={
              <Button size="sm" onClick={() => navigate('/beranda')}>
                Ke Beranda
              </Button>
            }
          />
        )}

        {report && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 flex flex-col gap-4">
              {/* Foto / Slider Sebelum & Sesudah */}
              {beforePhoto && afterPhoto ? (
                <Card className="p-3 flex flex-col gap-2">
                  <p className="text-label-md text-on-surface">Perbandingan Sebelum & Sesudah</p>
                  <div className="relative h-56 sm:h-72 w-full rounded-[12px] overflow-hidden select-none">
                    <img
                      src={afterPhoto.url}
                      alt="Foto bukti penyelesaian"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div
                      className="absolute inset-0 overflow-hidden"
                      style={{ width: `${sliderPercent}%` }}
                    >
                      <img
                        src={beforePhoto.url}
                        alt="Foto kondisi awal"
                        className="h-56 sm:h-72 w-full max-w-none object-cover"
                      />
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={sliderPercent}
                    aria-label="Geser perbandingan sebelum dan sesudah"
                    onChange={(e) => setSliderPercent(Number(e.target.value))}
                    className="w-full accent-primary"
                  />
                </Card>
              ) : (
                report.photos.length > 0 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {report.photos.map((photo) => (
                      <img
                        key={photo.id}
                        src={photo.url}
                        alt={report.title}
                        className="h-52 sm:h-72 w-full shrink-0 rounded-DEFAULT object-cover border border-outline-variant/30"
                      />
                    ))}
                  </div>
                )
              )}

              <Card className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={report.status} />
                  <UrgencyBadge urgency={report.urgency} />
                  <CategoryBadge name={report.category.name} />
                </div>

                <h2 className="text-headline-sm text-on-surface">{report.title}</h2>
                {report.description && (
                  <p className="text-body-md text-on-surface-variant">{report.description}</p>
                )}

                <div className="flex flex-col gap-1.5 text-body-sm text-on-surface-variant pt-2 border-t border-outline-variant/30">
                  <p className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-primary shrink-0" />
                    <span>{report.address ?? 'Kabupaten Gresik'}</span>
                  </p>
                  {report.department && (
                    <p className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-primary shrink-0" />
                      <span>{report.department.name}</span>
                    </p>
                  )}
                  {report.assignee && (
                    <p className="flex items-center gap-2">
                      <UserCheck className="h-4 w-4 text-primary shrink-0" />
                      <span>Petugas: {report.assignee.name}</span>
                    </p>
                  )}
                  <p className="text-outline">
                    Pelapor: {report.reporter?.name ?? 'Warga Anonim'} •{' '}
                    {formatDateTime(report.createdAt)}
                  </p>
                </div>

                {accessToken && (
                  <Button
                    variant={report.hasSupported ? 'primary' : 'outline'}
                    leftIcon={<ThumbsUp className="h-4 w-4" />}
                    isLoading={supportMutation.isPending}
                    onClick={() => supportMutation.mutate(Boolean(report.hasSupported))}
                  >
                    {report.hasSupported ? 'Didukung' : 'Dukung Laporan'} ({report.supportCount})
                  </Button>
                )}
              </Card>

              <Card>
                <h3 className="text-label-lg text-on-surface mb-4">Riwayat Penanganan</h3>
                <Timeline logs={report.statusLogs ?? []} />
              </Card>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-4">
              <LeafletMap
                center={{ lat: report.latitude, lng: report.longitude }}
                markers={[
                  {
                    id: report.id,
                    latitude: report.latitude,
                    longitude: report.longitude,
                    title: report.title,
                    urgency: report.urgency,
                  },
                ]}
                className="h-44 sm:h-60 w-full rounded-DEFAULT overflow-hidden border border-outline-variant/40"
              />

              <Card className="flex flex-col gap-3">
                <h3 className="text-label-lg text-on-surface">
                  Komentar ({commentsQuery.data?.length ?? 0})
                </h3>
                {commentsQuery.data?.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-[12px] bg-surface-container-low p-3 flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between text-label-sm text-outline">
                      <span className="text-on-surface font-semibold">{c.user.name}</span>
                      <span>{formatDateTime(c.createdAt)}</span>
                    </div>
                    <p className="text-body-md text-on-surface">{c.body}</p>
                  </div>
                ))}

                {accessToken && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!commentBody.trim()) return;
                      commentMutation.mutate(commentBody.trim());
                    }}
                    className="flex gap-2 pt-2"
                  >
                    <Input
                      placeholder="Tulis komentar..."
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                    />
                    <Button
                      type="submit"
                      isLoading={commentMutation.isPending}
                      aria-label="Kirim komentar"
                      leftIcon={<Send className="h-4 w-4" />}
                    >
                      Kirim
                    </Button>
                  </form>
                )}
              </Card>
            </div>
          </div>
        )}
      </div>
    </CitizenShell>
  );
}
