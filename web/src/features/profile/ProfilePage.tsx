import { useMutation } from '@tanstack/react-query';
import { LogOut, Trash2, User as UserIcon } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CitizenShell } from '../../components/layout/CitizenShell';
import { Button, Card, Input, Modal, useToastStore } from '../../components/ui';
import { apiFetch } from '../../lib/api';
import { useAuthStore } from '../../lib/auth';
import { queryClient } from '../../lib/query';
import type { User } from '../../types/api';

export function ProfilePage() {
  const navigate = useNavigate();
  const { user, updateUser, clearSession } = useAuthStore();
  const showToast = useToastStore((s) => s.show);

  const [name, setName] = useState(user?.name ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const updateMutation = useMutation({
    mutationFn: (newName: string) =>
      apiFetch<User>('/me', {
        method: 'PATCH',
        body: JSON.stringify({ name: newName }),
      }),
    onSuccess: (updated) => {
      updateUser(updated);
      showToast('Profil berhasil diperbarui', 'success');
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui profil', 'error');
    },
  });

  const handleLogout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Tetap bersihkan sesi lokal
    }
    clearSession();
    queryClient.clear();
    navigate('/masuk', { replace: true });
  };

  const handleDeleteAccount = async () => {
    try {
      await apiFetch('/me', { method: 'DELETE' });
      clearSession();
      showToast('Akun Anda telah dianonimkan', 'info');
      navigate('/masuk', { replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus akun', 'error');
    }
  };

  return (
    <CitizenShell maxWidth="3xl">
      <header className="px-5 md:px-6 py-4 bg-surface-container-lowest md:bg-transparent border-b border-outline-variant/30 md:border-b-0">
        <h1 className="text-headline-md text-on-surface">Profil Saya</h1>
      </header>

      <div className="p-5 flex flex-col gap-4">
        <Card className="flex items-center gap-3">
          <div className="h-14 w-14 rounded-full bg-primary-fixed text-primary flex items-center justify-center shrink-0">
            <UserIcon className="h-7 w-7" />
          </div>
          <div className="min-w-0">
            <p className="text-headline-sm text-on-surface truncate">{user?.name}</p>
            <p className="text-body-sm text-on-surface-variant">{user?.phone ?? user?.email}</p>
          </div>
        </Card>

        <Card>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim().length < 2) {
                showToast('Nama minimal 2 karakter', 'error');
                return;
              }
              updateMutation.mutate(name.trim());
            }}
            className="flex flex-col gap-4"
          >
            <Input label="Nama Lengkap" value={name} onChange={(e) => setName(e.target.value)} />
            <Button type="submit" isLoading={updateMutation.isPending}>
              Simpan Perubahan
            </Button>
          </form>
        </Card>

        <Button
          variant="outline"
          fullWidth
          leftIcon={<LogOut className="h-4 w-4" />}
          onClick={handleLogout}
        >
          Keluar dari Akun
        </Button>

        <Button
          variant="ghost"
          fullWidth
          className="text-error hover:bg-error-container/30"
          leftIcon={<Trash2 className="h-4 w-4" />}
          onClick={() => setConfirmDelete(true)}
        >
          Hapus & Anonimkan Akun
        </Button>
      </div>

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Konfirmasi Hapus Akun"
      >
        <p className="text-body-md text-on-surface-variant mb-4">
          Data pribadi Anda (nama, nomor HP) akan dianonimkan dan sesi akan ditutup. Laporan yang
          pernah dikirim tetap tersimpan sebagai arsip layanan publik.
        </p>
        <div className="flex gap-2 justify-end">
          <Button variant="outline" onClick={() => setConfirmDelete(false)}>
            Batal
          </Button>
          <Button variant="danger" onClick={handleDeleteAccount}>
            Ya, Anonimkan
          </Button>
        </div>
      </Modal>
    </CitizenShell>
  );
}
