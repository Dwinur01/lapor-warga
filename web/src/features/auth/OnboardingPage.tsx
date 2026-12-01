import { Camera, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CitizenShell } from '../../components/layout/CitizenShell';
import { Button } from '../../components/ui';
import { useAuthStore } from '../../lib/auth';

const SLIDES = [
  {
    icon: Camera,
    title: 'Foto Masalah di Sekitar Anda',
    description:
      'Temukan jalan berlubang, sampah menumpuk, atau lampu jalan mati di Gresik? Ambil foto langsung dari ponsel Anda.',
  },
  {
    icon: Sparkles,
    title: 'Triase Cepat dengan AI',
    description:
      'Asisten AI membantu mengenali jenis masalah dan tingkat urgensinya, lalu meneruskannya ke dinas yang tepat.',
  },
  {
    icon: ShieldCheck,
    title: 'Pantau Hingga Tuntas',
    description:
      'Dapatkan nomor tiket unik, pantau progres penanganan secara transparan, dan lihat foto bukti penyelesaian.',
  },
] as const;

export function OnboardingPage() {
  const [step, setStep] = useState(0);
  const navigate = useNavigate();
  const { accessToken, markOnboardingSeen } = useAuthStore();

  const slide = SLIDES[step]!;
  const Icon = slide.icon;

  const handleFinish = () => {
    markOnboardingSeen();
    navigate(accessToken ? '/beranda' : '/masuk', { replace: true });
  };

  return (
    <CitizenShell hideBottomNav maxWidth="md">
      <div className="min-h-screen md:min-h-0 md:my-auto md:rounded-lg md:border md:border-outline-variant/40 md:bg-surface-container-lowest md:shadow-sm flex flex-col justify-between p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 rounded-[10px] bg-primary flex items-center justify-center text-on-primary font-bold text-label-lg">
              LW
            </div>
            <span className="text-headline-sm text-on-surface">LaporWarga</span>
          </div>
          <button
            type="button"
            onClick={handleFinish}
            className="text-label-lg text-primary min-h-[44px] px-2"
          >
            Lewati
          </button>
        </div>

        <div className="flex flex-col items-center text-center my-auto py-8">
          <div className="h-24 w-24 rounded-md bg-primary-fixed flex items-center justify-center text-primary mb-6">
            <Icon className="h-12 w-12" />
          </div>
          <h1 className="text-headline-lg text-on-surface mb-3">{slide.title}</h1>
          <p className="text-body-lg text-on-surface-variant max-w-xs">{slide.description}</p>
          <div className="flex items-center gap-1.5 mt-6 text-body-sm text-outline">
            <MapPin className="h-4 w-4 text-primary" />
            <span>Kabupaten Gresik, Jawa Timur</span>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex justify-center gap-2">
            {SLIDES.map((_, idx) => (
              <span
                key={idx}
                className={`h-2 rounded-full transition-all ${
                  idx === step ? 'w-6 bg-primary' : 'w-2 bg-outline-variant'
                }`}
              />
            ))}
          </div>

          {step < SLIDES.length - 1 ? (
            <Button fullWidth size="lg" onClick={() => setStep((s) => s + 1)}>
              Lanjut
            </Button>
          ) : (
            <Button fullWidth size="lg" onClick={handleFinish}>
              Mulai Sekarang
            </Button>
          )}
        </div>
      </div>
    </CitizenShell>
  );
}
