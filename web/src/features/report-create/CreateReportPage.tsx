import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  ImagePlus,
  LocateFixed,
  Pencil,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CitizenShell } from '../../components/layout/CitizenShell';
import { LeafletMap } from '../../components/map/LeafletMap';
import {
  AiBadge,
  Button,
  Card,
  Input,
  Select,
  Stepper,
  Textarea,
  UrgencyBadge,
  useToastStore,
} from '../../components/ui';
import { apiFetch, ApiRequestError } from '../../lib/api';
import { GRESIK_CENTER, reverseGeocode } from '../../lib/geo';
import { saveOfflineDraft } from '../../lib/offline-db';
import type { AnalyzeResponse, Category, ReportItem, Urgency } from '../../types/api';

const QUICK_CHIPS = [
  'Membahayakan pengendara',
  'Menghalangi jalan',
  'Sudah berlangsung lama',
  'Gelap saat malam',
  'Dekat sekolah / pasar',
];

const LOADING_MESSAGES = [
  'Mengunggah foto dengan aman...',
  'AI memeriksa kondisi lapangan...',
  'Menentukan kategori & dinas terkait...',
];

interface PhotoPreview {
  file: File;
  url: string;
}

export function CreateReportPage() {
  const navigate = useNavigate();
  const showToast = useToastStore((s) => s.show);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [photos, setPhotos] = useState<PhotoPreview[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>(GRESIK_CENTER);
  const [address, setAddress] = useState('Kabupaten Gresik, Jawa Timur');
  const [district, setDistrict] = useState<string | undefined>('Gresik');
  const [village, setVillage] = useState<string | undefined>();
  const [description, setDescription] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  // Step 3 AI & confirmation states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loadingIdx, setLoadingIdx] = useState(0);
  const [aiError, setAiError] = useState<'NOT_A_PROBLEM' | 'UNAVAILABLE' | null>(null);
  const [aiErrorMsg, setAiErrorMsg] = useState('');
  const [analysis, setAnalysis] = useState<AnalyzeResponse | null>(null);

  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [urgency, setUrgency] = useState<Urgency>('SEDANG');
  const [editingField, setEditingField] = useState<'title' | 'category' | 'urgency' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<Category[]>('/categories'),
  });

  useEffect(() => {
    if (!isAnalyzing) return;
    const interval = setInterval(() => {
      setLoadingIdx((i) => (i + 1) % LOADING_MESSAGES.length);
    }, 1800);
    return () => clearInterval(interval);
  }, [isAnalyzing]);

  useEffect(() => {
    let active = true;
    reverseGeocode(coords.lat, coords.lng).then((geo) => {
      if (!active) return;
      setAddress(geo.address);
      setDistrict(geo.district);
      setVillage(geo.village);
    });
    return () => {
      active = false;
    };
  }, [coords.lat, coords.lng]);

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList) return;
    const remaining = 3 - photos.length;
    if (remaining <= 0) {
      showToast('Maksimal 3 foto per laporan', 'error');
      return;
    }
    const added = Array.from(fileList)
      .slice(0, remaining)
      .map((file) => ({
        file,
        url: URL.createObjectURL(file),
      }));
    setPhotos((prev) => [...prev, ...added]);
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const detectGps = () => {
    if (!navigator.geolocation) {
      showToast('Browser tidak mendukung GPS', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        showToast('Lokasi GPS diperbarui', 'success');
      },
      () => {
        showToast('Gagal membaca GPS. Geser pin secara manual pada peta.', 'error');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const appendChip = (chip: string) => {
    setDescription((prev) => {
      const next = prev ? `${prev}. ${chip}` : chip;
      return next.slice(0, 300);
    });
  };

  const startAnalyze = async () => {
    if (!navigator.onLine) {
      await saveOfflineDraft({
        id: crypto.randomUUID(),
        title: description.slice(0, 80) || 'Draf Laporan Warga',
        description,
        latitude: coords.lat,
        longitude: coords.lng,
        address,
        isAnonymous,
        photos: photos.map((p) => p.file),
        createdAt: new Date().toISOString(),
      });
      showToast('Anda offline. Draf disimpan di perangkat.', 'info');
      navigate('/beranda');
      return;
    }

    setStep(3);
    setIsAnalyzing(true);
    setAiError(null);
    setAnalysis(null);

    try {
      const form = new FormData();
      for (const p of photos) {
        form.append('photos', p.file);
      }
      form.append('latitude', String(coords.lat));
      form.append('longitude', String(coords.lng));
      if (description.trim()) {
        form.append('description', description.trim());
      }

      const result = await apiFetch<AnalyzeResponse>('/reports/analyze', {
        method: 'POST',
        body: form,
      });

      setAnalysis(result);
      setTitle(result.ai.title);
      setUrgency(result.ai.urgency);
      setCategoryId(result.ai.needsManualCategory ? '' : result.ai.category.id);
    } catch (err) {
      if (err instanceof ApiRequestError && err.code === 'AI_NOT_A_PROBLEM') {
        setAiError('NOT_A_PROBLEM');
        setAiErrorMsg(err.message);
      } else {
        setAiError('UNAVAILABLE');
        setAiErrorMsg(
          err instanceof Error
            ? err.message
            : 'Analisis AI tidak tersedia. Silakan isi kategori secara manual.',
        );
        setTitle(description.slice(0, 80) || 'Laporan Masalah Lingkungan');
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const submitReport = async () => {
    if (!categoryId) {
      showToast('Pilih kategori masalah terlebih dahulu', 'error');
      return;
    }
    if (title.trim().length < 5) {
      showToast('Judul laporan minimal 5 karakter', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      let created: ReportItem;

      if (analysis?.draftId) {
        created = await apiFetch<ReportItem>('/reports', {
          method: 'POST',
          body: JSON.stringify({
            draftId: analysis.draftId,
            title: title.trim(),
            description: description.trim() || undefined,
            categoryId: Number(categoryId),
            urgency,
            latitude: coords.lat,
            longitude: coords.lng,
            address,
            district,
            village,
            isAnonymous,
          }),
        });
      } else {
        const form = new FormData();
        for (const p of photos) {
          form.append('photos', p.file);
        }
        form.append('manualMode', 'true');
        form.append('title', title.trim());
        if (description.trim()) form.append('description', description.trim());
        form.append('categoryId', String(categoryId));
        form.append('urgency', urgency);
        form.append('latitude', String(coords.lat));
        form.append('longitude', String(coords.lng));
        form.append('address', address);
        if (district) form.append('district', district);
        if (village) form.append('village', village);
        form.append('isAnonymous', String(isAnonymous));

        created = await apiFetch<ReportItem>('/reports', {
          method: 'POST',
          body: form,
        });
      }

      navigate('/lapor/sukses', { state: { report: created }, replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim laporan', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryOptions =
    categoriesQuery.data?.map((c) => ({ value: c.id, label: c.name })) ?? [];
  const selectedCategoryName =
    categoriesQuery.data?.find((c) => c.id === Number(categoryId))?.name ??
    analysis?.ai.category.name ??
    'Belum dipilih';

  return (
    <CitizenShell hideBottomNav maxWidth="3xl">
      <div className="md:my-6 md:rounded-lg md:border md:border-outline-variant/40 md:bg-surface-container-lowest md:shadow-sm md:overflow-hidden">
        <header className="px-4 py-3 bg-surface-container-lowest border-b border-outline-variant/30 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep((s) => (s - 1) as 1 | 2 | 3) : navigate(-1))}
            aria-label="Kembali"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-surface-container-low"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-headline-sm text-on-surface">Buat Laporan</h1>
        </div>
        <Stepper steps={['Foto', 'Lokasi', 'Konfirmasi AI']} currentStep={step} />
      </header>

      <div className="p-5 flex flex-col gap-4">
        {step === 1 && (
          <>
            <Card variant="flat" className="flex items-start gap-2.5 bg-urgency-sedang/40 border-urgency-sedang">
              <ShieldAlert className="h-5 w-5 text-urgency-sedang-text shrink-0 mt-0.5" />
              <p className="text-body-sm text-on-surface">
                <strong>Tips Privasi:</strong> Hindari memotret wajah orang dan plat nomor kendaraan
                secara dekat agar privasi warga tetap terjaga.
              </p>
            </Card>

            <div className="grid grid-cols-2 gap-3">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                data-testid="photo-upload-input"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />

              <Button
                variant="primary"
                leftIcon={<Camera className="h-4 w-4" />}
                onClick={() => cameraInputRef.current?.click()}
              >
                Ambil Foto
              </Button>
              <Button
                variant="outline"
                leftIcon={<ImagePlus className="h-4 w-4" />}
                onClick={() => galleryInputRef.current?.click()}
              >
                Dari Galeri
              </Button>
            </div>

            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5">
                {photos.map((p, idx) => (
                  <div key={p.url} className="relative aspect-square rounded-[12px] overflow-hidden border border-outline-variant">
                    <img src={p.url} alt={`Foto ${idx + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      aria-label={`Hapus foto ${idx + 1}`}
                      className="absolute top-1 right-1 h-7 w-7 rounded-full bg-on-surface/70 text-white flex items-center justify-center"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <Button
              fullWidth
              size="lg"
              disabled={photos.length === 0}
              onClick={() => setStep(2)}
            >
              Lanjut ke Lokasi ({photos.length}/3)
            </Button>
          </>
        )}

        {step === 2 && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="text-label-lg text-on-surface">Titik Lokasi Kejadian</h2>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<LocateFixed className="h-4 w-4" />}
                onClick={detectGps}
              >
                Lokasi Saya
              </Button>
            </div>

            <LeafletMap
              center={coords}
              draggablePin
              onPinMove={(lat, lng) => setCoords({ lat, lng })}
              className="h-56 w-full rounded-DEFAULT overflow-hidden border border-outline-variant"
            />

            <Input
              label="Alamat / Patokan"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />

            <div className="flex flex-col gap-2">
              <Textarea
                label="Deskripsi Singkat (Opsional)"
                placeholder="Jelaskan kondisi di lapangan..."
                maxLength={300}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                helperText={`${description.length}/300 karakter`}
              />
              <div className="flex flex-wrap gap-1.5">
                {QUICK_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => appendChip(chip)}
                    className="rounded-full bg-surface-container-low border border-outline-variant/60 px-3 py-1.5 text-label-md text-on-surface-variant hover:bg-surface-container"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="h-5 w-5 rounded accent-primary"
              />
              <span className="text-body-md text-on-surface">
                Lapor secara anonim (sembunyikan nama saya dari publik)
              </span>
            </label>

            <Button fullWidth size="lg" variant="ai" onClick={startAnalyze}>
              Analisis Foto dengan AI
            </Button>
          </>
        )}

        {step === 3 && isAnalyzing && (
          <Card variant="ai" className="py-10 flex flex-col items-center text-center gap-3">
            <div className="h-12 w-12 rounded-full bg-secondary text-on-secondary flex items-center justify-center animate-pulse">
              <Sparkles className="h-6 w-6" />
            </div>
            <p className="text-label-lg text-on-secondary-fixed">{LOADING_MESSAGES[loadingIdx]}</p>
            <p className="text-body-sm text-on-surface-variant">
              Mohon tunggu sebentar, sistem sedang memproses foto Anda.
            </p>
          </Card>
        )}

        {step === 3 && !isAnalyzing && aiError === 'NOT_A_PROBLEM' && (
          <Card className="border-error bg-error-container/40 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-6 w-6 text-error shrink-0" />
              <div>
                <h2 className="text-headline-sm text-on-error-container">
                  Foto Tidak Menampilkan Masalah Publik
                </h2>
                <p className="text-body-md text-on-surface mt-1">{aiErrorMsg}</p>
              </div>
            </div>
            <Button
              fullWidth
              variant="danger"
              onClick={() => {
                setAiError(null);
                setStep(1);
              }}
            >
              Ambil Ulang Foto
            </Button>
          </Card>
        )}

        {step === 3 && !isAnalyzing && aiError !== 'NOT_A_PROBLEM' && (
          <>
            {aiError === 'UNAVAILABLE' && (
              <Card variant="flat" className="border-urgency-sedang bg-urgency-sedang/30">
                <p className="text-body-sm text-on-surface">
                  <strong>Mode Manual:</strong> {aiErrorMsg}
                </p>
              </Card>
            )}

            {analysis && (
              <Card variant="ai" className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <AiBadge />
                  <span className="text-label-sm text-on-secondary-fixed-variant">
                    Keyakinan {Math.round(analysis.ai.confidence * 100)}%
                  </span>
                </div>
                <p className="text-body-md text-on-surface">{analysis.ai.reason}</p>
                {analysis.ai.department && (
                  <p className="text-body-sm text-on-surface-variant">
                    Rekomendasi dinas: <strong>{analysis.ai.department.name}</strong>
                  </p>
                )}
              </Card>
            )}

            {analysis?.ai.needsManualCategory && (
              <Card variant="flat" className="border-urgency-sedang bg-urgency-sedang/30">
                <p className="text-body-sm text-on-surface">
                  Keyakinan AI masih rendah. Silakan pilih kategori masalah secara manual di bawah ini.
                </p>
              </Card>
            )}

            <Card className="flex flex-col gap-4">
              {/* Baris Judul */}
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-outline-variant/30">
                <div className="flex-1">
                  <p className="text-label-sm text-outline mb-1">Judul Laporan</p>
                  {editingField === 'title' ? (
                    <Input value={title} onChange={(e) => setTitle(e.target.value)} />
                  ) : (
                    <p className="text-label-lg text-on-surface">{title}</p>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => setEditingField(editingField === 'title' ? null : 'title')}
                >
                  {editingField === 'title' ? 'Selesai' : 'Ubah'}
                </Button>
              </div>

              {/* Baris Kategori */}
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-outline-variant/30">
                <div className="flex-1">
                  <p className="text-label-sm text-outline mb-1">Kategori</p>
                  {editingField === 'category' ||
                  aiError === 'UNAVAILABLE' ||
                  analysis?.ai.needsManualCategory ? (
                    <Select
                      placeholder="Pilih kategori..."
                      options={categoryOptions}
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : '')}
                    />
                  ) : (
                    <p className="text-label-lg text-on-surface">{selectedCategoryName}</p>
                  )}
                </div>
                {!analysis?.ai.needsManualCategory && aiError !== 'UNAVAILABLE' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<Pencil className="h-3.5 w-3.5" />}
                    onClick={() =>
                      setEditingField(editingField === 'category' ? null : 'category')
                    }
                  >
                    {editingField === 'category' ? 'Selesai' : 'Ubah'}
                  </Button>
                )}
              </div>

              {/* Baris Urgensi */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1">
                  <p className="text-label-sm text-outline mb-1">Tingkat Urgensi</p>
                  {editingField === 'urgency' || aiError === 'UNAVAILABLE' ? (
                    <Select
                      options={[
                        { value: 'KRITIS', label: 'Kritis' },
                        { value: 'TINGGI', label: 'Tinggi' },
                        { value: 'SEDANG', label: 'Sedang' },
                        { value: 'RENDAH', label: 'Rendah' },
                      ]}
                      value={urgency}
                      onChange={(e) => setUrgency(e.target.value as Urgency)}
                    />
                  ) : (
                    <UrgencyBadge urgency={urgency} />
                  )}
                </div>
                {aiError !== 'UNAVAILABLE' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<Pencil className="h-3.5 w-3.5" />}
                    onClick={() =>
                      setEditingField(editingField === 'urgency' ? null : 'urgency')
                    }
                  >
                    {editingField === 'urgency' ? 'Selesai' : 'Ubah'}
                  </Button>
                )}
              </div>
            </Card>

            <Button
              fullWidth
              size="lg"
              isLoading={isSubmitting}
              onClick={submitReport}
            >
              Kirim Laporan Sekarang
            </Button>
          </>
        )}
      </div>
      </div>
    </CitizenShell>
  );
}
