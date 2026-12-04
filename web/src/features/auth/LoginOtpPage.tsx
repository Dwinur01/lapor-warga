import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, KeyRound, Phone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { CitizenShell } from '../../components/layout/CitizenShell';
import { Button, Card, Input, useToastStore } from '../../components/ui';
import { apiFetch, ApiRequestError } from '../../lib/api';
import { useAuthStore } from '../../lib/auth';
import type { User } from '../../types/api';

export function normalizePhoneInput(raw: string): string {
  return raw.replace(/[\s-]/g, '').trim();
}

export function resolveSafeReturnTo(raw: string | undefined | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/beranda';
  }
  return raw;
}

const phoneSchema = z.object({
  phone: z.preprocess(
    (v) => (typeof v === 'string' ? normalizePhoneInput(v) : v),
    z
      .string()
      .min(10, 'Nomor HP minimal 10 digit')
      .regex(/^(08|\+628|628)[0-9]{8,12}$/, 'Gunakan nomor HP Indonesia (08... atau +628...)'),
  ),
});

const verifySchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Kode OTP harus 6 digit angka'),
  name: z.string().trim().optional(),
});

type PhoneForm = z.infer<typeof phoneSchema>;
type VerifyForm = z.infer<typeof verifySchema>;

export function LoginOtpPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { accessToken, setSession } = useAuthStore();
  const showToast = useToastStore((s) => s.show);

  const returnTo = resolveSafeReturnTo(
    (location.state as { returnTo?: string } | null)?.returnTo ?? searchParams.get('returnTo'),
  );

  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phoneValue, setPhoneValue] = useState('');
  const [needsName, setNeedsName] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const phoneForm = useForm<PhoneForm>({
    resolver: zodResolver(phoneSchema),
  });

  const verifyForm = useForm<VerifyForm>({
    resolver: zodResolver(verifySchema),
  });

  if (accessToken) {
    return <Navigate to={returnTo} replace />;
  }

  const onRequestOtp = async (values: PhoneForm) => {
    const normalizedPhone = normalizePhoneInput(values.phone);
    try {
      await apiFetch<{ message: string; expiresInSeconds: number }>('/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ phone: normalizedPhone }),
      });
      setPhoneValue(normalizedPhone);
      setStep('otp');
      setCooldown(60);
      showToast('Kode OTP dikirim ke WhatsApp kamu.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim OTP', 'error');
    }
  };

  const onVerifyOtp = async (values: VerifyForm) => {
    try {
      const data = await apiFetch<{ accessToken: string; user: User }>('/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          phone: phoneValue,
          code: values.code,
          ...(values.name ? { name: values.name } : {}),
        }),
      });
      setSession(data.accessToken, data.user);
      showToast(`Selamat datang, ${data.user.name}!`, 'success');
      navigate(returnTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiRequestError && err.details?.some((d) => d.field === 'name')) {
        setNeedsName(true);
        showToast('Pengguna baru terdeteksi. Silakan isi nama lengkap kamu.', 'info');
        return;
      }
      showToast(err instanceof Error ? err.message : 'Verifikasi OTP gagal', 'error');
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    await onRequestOtp({ phone: phoneValue });
  };

  return (
    <CitizenShell hideBottomNav maxWidth="md">
      <div className="p-6 md:my-auto md:rounded-lg md:border md:border-outline-variant/40 md:bg-surface-container-lowest md:shadow-sm flex flex-col gap-6">
        <div className="flex items-center gap-3">
          {step === 'otp' && (
            <button
              type="button"
              onClick={() => setStep('phone')}
              aria-label="Kembali"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-surface-container-low"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div>
            <h1 className="text-headline-md text-on-surface">Masuk ke LaporWarga</h1>
            <p className="text-body-md text-on-surface-variant">
              {step === 'phone'
                ? 'Masukkan nomor WhatsApp/HP kamu untuk menerima kode OTP.'
                : `Masukkan 6 digit kode OTP yang dikirim ke ${phoneValue}.`}
            </p>
          </div>
        </div>

        <Card>
          {step === 'phone' ? (
            <form onSubmit={phoneForm.handleSubmit(onRequestOtp)} className="flex flex-col gap-4">
              <Input
                label="Nomor HP"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0812 3456 7890"
                error={phoneForm.formState.errors.phone?.message}
                {...phoneForm.register('phone')}
              />
              <Button
                type="submit"
                fullWidth
                size="lg"
                isLoading={phoneForm.formState.isSubmitting}
                leftIcon={<Phone className="h-4 w-4" />}
              >
                Kirim Kode OTP
              </Button>
            </form>
          ) : (
            <form onSubmit={verifyForm.handleSubmit(onVerifyOtp)} className="flex flex-col gap-4">
              <Input
                label="Kode OTP (6 digit)"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                error={verifyForm.formState.errors.code?.message}
                {...verifyForm.register('code')}
              />

              {needsName && (
                <Input
                  label="Nama Lengkap"
                  autoComplete="name"
                  placeholder="Contoh: Budi Santoso"
                  helperText="Diperlukan untuk pendaftaran akun baru"
                  error={verifyForm.formState.errors.name?.message}
                  {...verifyForm.register('name')}
                />
              )}

              <Button
                type="submit"
                fullWidth
                size="lg"
                isLoading={verifyForm.formState.isSubmitting}
                leftIcon={<KeyRound className="h-4 w-4" />}
              >
                Verifikasi & Masuk
              </Button>

              <div className="flex items-center justify-between text-body-sm">
                <button
                  type="button"
                  onClick={() => setNeedsName((v) => !v)}
                  className="text-primary font-medium min-h-[44px]"
                >
                  {needsName ? 'Sudah punya akun?' : 'Pengguna baru? Isi nama'}
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0}
                  onClick={handleResend}
                  className="text-primary font-semibold disabled:text-outline min-h-[44px]"
                >
                  {cooldown > 0 ? `Kirim ulang (${cooldown}d)` : 'Kirim ulang OTP'}
                </button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </CitizenShell>
  );
}
