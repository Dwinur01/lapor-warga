import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CitizenShell } from '../../components/layout/CitizenShell';
import { Button, Card, EmptyState, Skeleton, useToastStore } from '../../components/ui';
import { apiFetch } from '../../lib/api';
import { formatRelativeTime } from '../../lib/format';
import type { NotificationItem } from '../../types/api';

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const showToast = useToastStore((s) => s.show);

  const listQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiFetch<NotificationItem[]>('/notifications?limit=30'),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiFetch('/notifications/read-all', { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      showToast('Semua notifikasi ditandai dibaca', 'success');
    },
  });

  return (
    <CitizenShell maxWidth="3xl">
      <header className="px-5 md:px-6 py-4 bg-surface-container-lowest md:bg-transparent border-b border-outline-variant/30 md:border-b-0 flex items-center justify-between">
        <h1 className="text-headline-md text-on-surface">Notifikasi</h1>
        <Button
          size="sm"
          variant="ghost"
          leftIcon={<CheckCheck className="h-4 w-4" />}
          isLoading={markAllMutation.isPending}
          onClick={() => markAllMutation.mutate()}
        >
          Tandai semua
        </Button>
      </header>

      <div className="p-5 flex flex-col gap-3">
        {listQuery.isLoading && (
          <>
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </>
        )}

        {listQuery.data && listQuery.data.length === 0 && (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title="Belum ada notifikasi"
            description="Pembaruan status laporan Anda akan muncul di sini."
          />
        )}

        {listQuery.data?.map((item) => (
          <Card
            key={item.id}
            onClick={() => {
              if (!item.isRead) markReadMutation.mutate(item.id);
              if (item.reportId) navigate(`/laporan/${item.reportId}`);
            }}
            className={`cursor-pointer transition-colors ${
              item.isRead ? 'opacity-80' : 'border-primary/40 bg-primary-fixed/20'
            }`}
          >
            <div className="flex items-start justify-between gap-2 mb-1">
              <h2 className="text-label-lg text-on-surface">{item.title}</h2>
              <span className="text-body-sm text-outline shrink-0">
                {formatRelativeTime(item.createdAt)}
              </span>
            </div>
            <p className="text-body-md text-on-surface-variant">{item.body}</p>
          </Card>
        ))}
      </div>
    </CitizenShell>
  );
}
