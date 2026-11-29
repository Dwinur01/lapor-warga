import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Shield } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button, Card, Input, useToastStore } from '../components/ui';
import { apiFetch } from '../lib/api';
import { useAuthStore } from '../lib/auth';
import type { User } from '../types/api';

const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid'),
  password: z.string().min(6, 'Kata sandi minimal 6 karakter'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { setSession } = useAuthStore();
  const showToast = useToastStore((s) => s.show);

  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginForm) => {
    try {
      const data = await apiFetch<{ accessToken: string; user: User }>('/auth/admin/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setSession(data.accessToken, data.user);
      showToast(`Selamat datang, ${data.user.name}`, 'success');
      navigate(data.user.role === 'OFFICER' ? '/admin/reports' : '/admin/dashboard', {
        replace: true,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Login admin gagal', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-6">
      <Card className="w-full max-w-md p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-11 w-11 rounded-[12px] bg-[#0b1c30] text-white flex items-center justify-center">
            <Shield className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-headline-md text-on-surface">Portal Admin LaporWarga</h1>
            <p className="text-body-sm text-on-surface-variant">
              Pemerintah Kabupaten Gresik
            </p>
          </div>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <Input
            label="Email Dinas"
            type="email"
            placeholder="admin.pupr@laporwarga.local"
            error={form.formState.errors.email?.message}
            {...form.register('email')}
          />
          <Input
            label="Kata Sandi"
            type="password"
            placeholder="••••••••"
            error={form.formState.errors.password?.message}
            {...form.register('password')}
          />
          <Button
            type="submit"
            fullWidth
            size="lg"
            isLoading={form.formState.isSubmitting}
            leftIcon={<Lock className="h-4 w-4" />}
          >
            Masuk ke Dashboard
          </Button>
        </form>
      </Card>
    </div>
  );
}
