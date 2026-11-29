import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Button, Card, Input, useToastStore } from '../components/ui';
import { apiFetch } from '../lib/api';
import { AdminLayout } from './AdminLayout';

interface AdminUserRow {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: string;
  isActive: boolean;
}

export function AdminUsersSettingsPage() {
  const queryClient = useQueryClient();
  const showToast = useToastStore((s) => s.show);

  const [userSearch, setUserSearch] = useState('');
  const [settingsState, setSettingsState] = useState<Record<string, string>>({});

  const usersQuery = useQuery({
    queryKey: ['admin', 'users', userSearch],
    queryFn: () =>
      apiFetch<AdminUserRow[]>(
        `/admin/users${userSearch ? `?q=${encodeURIComponent(userSearch)}` : ''}`,
      ),
  });

  const settingsQuery = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: () => apiFetch<Record<string, string>>('/admin/settings'),
  });

  useEffect(() => {
    if (settingsQuery.data) {
      setSettingsState(settingsQuery.data);
    }
  }, [settingsQuery.data]);

  const toggleUserMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiFetch(`/admin/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      showToast('Status pengguna diperbarui', 'success');
    },
  });

  const saveSettingsMutation = useMutation({
    mutationFn: () =>
      apiFetch('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(settingsState),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      showToast('Pengaturan sistem disimpan', 'success');
    },
  });

  return (
    <AdminLayout title="Pengguna & Pengaturan">
      <div className="grid grid-cols-12 gap-5">
        <Card className="col-span-5 flex flex-col gap-3">
          <h2 className="text-label-lg text-on-surface">Pengaturan AI & SLA</h2>
          <Input
            label="Ambang Confidence AI (0 - 1)"
            value={settingsState.ai_confidence_threshold ?? '0.60'}
            onChange={(e) =>
              setSettingsState((s) => ({ ...s, ai_confidence_threshold: e.target.value }))
            }
          />
          <Input
            label="SLA Kritis (jam)"
            value={settingsState.sla_kritis_hours ?? '24'}
            onChange={(e) =>
              setSettingsState((s) => ({ ...s, sla_kritis_hours: e.target.value }))
            }
          />
          <Input
            label="SLA Tinggi (jam)"
            value={settingsState.sla_tinggi_hours ?? '48'}
            onChange={(e) =>
              setSettingsState((s) => ({ ...s, sla_tinggi_hours: e.target.value }))
            }
          />
          <Input
            label="Batas Laporan Harian / Warga"
            value={settingsState.max_reports_per_day ?? '10'}
            onChange={(e) =>
              setSettingsState((s) => ({ ...s, max_reports_per_day: e.target.value }))
            }
          />
          <Button
            isLoading={saveSettingsMutation.isPending}
            onClick={() => saveSettingsMutation.mutate()}
          >
            Simpan Pengaturan
          </Button>
        </Card>

        <Card className="col-span-7 flex flex-col gap-3 overflow-x-auto">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-label-lg text-on-surface">Manajemen Pengguna</h2>
            <div className="w-60">
              <Input
                placeholder="Cari nama / HP / email..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
            </div>
          </div>

          <table className="w-full text-left text-body-sm">
            <thead>
              <tr className="border-b border-outline-variant/40 text-on-surface-variant">
                <th className="py-2 pr-3">Nama</th>
                <th className="py-2 pr-3">Kontak</th>
                <th className="py-2 pr-3">Peran</th>
                <th className="py-2">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {usersQuery.data?.map((u) => (
                <tr key={u.id} className="border-b border-outline-variant/20">
                  <td className="py-2.5 pr-3 font-semibold">{u.name}</td>
                  <td className="py-2.5 pr-3">{u.phone ?? u.email ?? '-'}</td>
                  <td className="py-2.5 pr-3">{u.role}</td>
                  <td className="py-2.5">
                    <Button
                      size="sm"
                      variant={u.isActive ? 'outline' : 'primary'}
                      onClick={() =>
                        toggleUserMutation.mutate({ id: u.id, isActive: !u.isActive })
                      }
                    >
                      {u.isActive ? 'Blokir' : 'Aktifkan'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </AdminLayout>
  );
}
