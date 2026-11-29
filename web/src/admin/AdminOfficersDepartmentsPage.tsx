import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button, Card, Input, Select, useToastStore } from '../components/ui';
import { apiFetch } from '../lib/api';
import { useAuthStore } from '../lib/auth';
import type { Department } from '../types/api';
import { AdminLayout } from './AdminLayout';

interface OfficerRow {
  id: string;
  name: string;
  email: string;
  role: 'OFFICER' | 'ADMIN';
  isActive: boolean;
  department: { id: number; code: string; name: string } | null;
}

export function AdminOfficersDepartmentsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const showToast = useToastStore((s) => s.show);
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [departmentId, setDepartmentId] = useState('');

  const officersQuery = useQuery({
    queryKey: ['admin', 'officers'],
    queryFn: () => apiFetch<OfficerRow[]>('/admin/officers'),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => apiFetch<Department[]>('/departments'),
  });

  const createOfficerMutation = useMutation({
    mutationFn: () =>
      apiFetch('/admin/officers', {
        method: 'POST',
        body: JSON.stringify({
          name,
          email,
          password,
          role: 'OFFICER',
          departmentId: Number(departmentId || user?.departmentId),
        }),
      }),
    onSuccess: () => {
      setName('');
      setEmail('');
      setPassword('');
      queryClient.invalidateQueries({ queryKey: ['admin', 'officers'] });
      showToast('Petugas berhasil ditambahkan', 'success');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'Gagal menambah petugas', 'error'),
  });

  return (
    <AdminLayout title="Petugas & Dinas">
      <div className="grid grid-cols-12 gap-5">
        <Card className="col-span-4 flex flex-col gap-3">
          <h2 className="text-label-lg text-on-surface">Tambah Petugas Lapangan</h2>
          <Input label="Nama" value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input
            label="Kata Sandi"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {isSuperAdmin && (
            <Select
              label="Dinas"
              placeholder="Pilih dinas..."
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              options={departmentsQuery.data?.map((d) => ({ value: d.id, label: d.name })) ?? []}
            />
          )}
          <Button
            isLoading={createOfficerMutation.isPending}
            onClick={() => createOfficerMutation.mutate()}
          >
            Simpan Petugas
          </Button>
        </Card>

        <Card className="col-span-8 overflow-x-auto">
          <h2 className="text-label-lg text-on-surface mb-3">Daftar Petugas & Admin Dinas</h2>
          <table className="w-full text-left text-body-sm">
            <thead>
              <tr className="border-b border-outline-variant/40 text-on-surface-variant">
                <th className="py-2 pr-3">Nama</th>
                <th className="py-2 pr-3">Email</th>
                <th className="py-2 pr-3">Peran</th>
                <th className="py-2">Dinas</th>
              </tr>
            </thead>
            <tbody>
              {officersQuery.data?.map((o) => (
                <tr key={o.id} className="border-b border-outline-variant/20">
                  <td className="py-2.5 pr-3 font-semibold">{o.name}</td>
                  <td className="py-2.5 pr-3">{o.email}</td>
                  <td className="py-2.5 pr-3">{o.role}</td>
                  <td className="py-2.5">{o.department?.name ?? '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </AdminLayout>
  );
}
