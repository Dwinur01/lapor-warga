import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ImagePlus,
  LocateFixed,
  Pencil,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CitizenShell } from '../../components/layout/CitizenShell';
import { LeafletMap } from '../../components/map/LeafletMap';
import {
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
import { reverseGeocode } from '../../lib/geo';
import { compressReportImage } from '../../lib/image';
import { loadWizardPhotos, saveOfflineDraft, saveWizardPhotos } from '../../lib/offline-db';
import type { AnalyzeResponse, Category, Department, ReportItem, Urgency } from '../../types/api';
import { useReportWizardStore } from './wizard-store';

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

const CLIENT_AI_TIMEOUT_MS = 20_000;
const DUPLICATE_RADIUS_METERS = 150;

interface PhotoPreview {
  file: File;
  url: string;
}

function getStepFromPath(pathname: string): 1 | 2 | 3 {
  if (pathname.endsWith('/lokasi')) return 2;
  if (pathname.endsWith('/analisis')) return 3;
  return 1;
}

function buildPhotoSignature(files: File[]): string {
  return files.map((f) => `${f.name}:${f.size}:${f.lastModified}`).join('|');
}

export function CreateReportPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const showToast = useToastStore((s) => s.show);
  const step = getStepFromPath(location.pathname);

  const wizard = useReportWizardStore();

  const [photos, setPhotos] = useState<PhotoPreview[]>([]);
  const [photosHydrated, setPhotosHydrated] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);

  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'success' | 'denied' | 'error'>(
    'idle',
  );
  const gpsAttemptedRef = useRef(false);

  // Step 3 AI & confirmation states
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loadingIdx, setLoadingIdx] = useState(0);
  const [aiError, setAiError] = useState<'NOT_A_PROBLEM' | 'UNAVAILABLE' | null>(null);
  const [aiErrorMsg, setAiErrorMsg] = useState('');
  const [editingField, setEditingField] = useState<'category' | 'department' | 'urgency' | null>(
    null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const analyzeAbortRef = useRef<AbortController | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<Category[]>('/categories'),
  });

  const departmentsQuery = useQuery({
    queryKey: ['departments'],
    queryFn: () => apiFetch<Department[]>('/departments'),
  });

  // B9: Cek laporan serupa di sekitar (radius 150m + kategori sama)
  const duplicatesQuery = useQuery({
    queryKey: [
      'reports',
      'duplicates',
      wizard.coords.lat.toFixed(4),
      wizard.coords.lng.toFixed(4),
      wizard.categoryId,
    ],
    queryFn: () => {
      const catParam = wizard.categoryId ? `&categoryId=${wizard.categoryId}` : '';
      return apiFetch<ReportItem[]>(
        `/reports/public?near=${wizard.coords.lat},${wizard.coords.lng}&radius=${DUPLICATE_RADIUS_METERS}${catParam}&limit=5`,
      );
    },
    enabled: step === 3 && wizard.pinConfirmed && Boolean(wizard.categoryId),
  });

  const similarReports = useMemo(
    () =>
      (duplicatesQuery.data ?? [])
        .filter((r) => r.status === 'BARU' || r.status === 'DIVERIFIKASI' || r.status === 'DIPROSES')
        .slice(0, 3),
    [duplicatesQuery.data],
  );

  // Hydrate foto dari IndexedDB agar refresh di tengah wizard tidak kehilangan foto
  useEffect(() => {
    let active = true;
    loadWizardPhotos()
      .then((files) => {
        if (!active) return;
        setPhotos(files.map((file) => ({ file, url: URL.createObjectURL(file) })));
        setPhotosHydrated(true);
      })
      .catch(() => {
        if (active) setPhotosHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Redirect ke langkah 1 jika langsung buka /lokasi atau /analisis tanpa foto setelah hidrasi
  useEffect(() => {
    if (!photosHydrated) return;
    if (step > 1 && photos.length === 0) {
      navigate('/lapor/foto', { replace: true });
    }
  }, [photosHydrated, photos.length, step, navigate]);

  useEffect(() => {
    if (!isAnalyzing) return;
    const interval = setInterval(() => {
      setLoadingIdx((i) => (i + 1) % LOADING_MESSAGES.length);
    }, 1500);
    return () => clearInterval(interval);
  }, [isAnalyzing]);

  useEffect(() => {
    let active = true;
    reverseGeocode(wizard.coords.lat, wizard.coords.lng).then((geo) => {
      if (!active) return;
      wizard.setGeoMeta(geo.address, geo.district, geo.village);
    });
    return () => {
      active = false;
    };
  }, [wizard.coords.lat, wizard.coords.lng]);

  const detectGps = useCallback(
    (silent = false) => {
      if (!navigator.geolocation) {
        setGpsStatus('error');
        if (!silent) showToast('Peramban tidak mendukung GPS. Geser pin di peta secara manual.', 'error');
        return;
      }
      setGpsStatus('loading');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          wizard.setCoords(
            { lat: pos.coords.latitude, lng: pos.coords.longitude },
            true,
            Math.round(pos.coords.accuracy),
          );
          setGpsStatus('success');
          if (!silent) showToast('Lokasi GPS diperbarui', 'success');
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            setGpsStatus('denied');
            if (!silent) {
              showToast('Izin lokasi ditolak. Geser pin pada peta untuk menandai lokasi.', 'info');
            }
          } else {
            setGpsStatus('error');
            if (!silent) {
              showToast('Gagal membaca GPS. Geser pin secara manual pada peta.', 'error');
            }
          }
        },
        { enableHighAccuracy: true, timeout: 8000 },
      );
    },
    [showToast, wizard],
  );

  // B3: Minta GPS otomatis saat masuk langkah 2 jika pin belum dikonfirmasi
  useEffect(() => {
    if (step === 2 && !wizard.pinConfirmed && !gpsAttemptedRef.current) {
      gpsAttemptedRef.current = true;
      detectGps(true);
    }
  }, [step, wizard.pinConfirmed, detectGps]);

  const handlePinMove = useCallback(
    (lat: number, lng: number) => {
      wizard.setCoords({ lat, lng }, true, null);
      setGpsStatus((prev) => (prev === 'loading' ? 'idle' : prev));
    },
    [wizard],
  );

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remaining = 3 - photos.length;
    if (remaining <= 0) {
      showToast('Maksimal 3 foto per laporan', 'error');
      return;
    }

    const candidates = Array.from(fileList).slice(0, remaining);
    setIsCompressing(true);
    try {
      const compressedFiles: File[] = [];
      for (const rawFile of candidates) {
        try {
          const compressed = await compressReportImage(rawFile);
          compressedFiles.push(compressed);
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : `Gagal memproses foto "${rawFile.name}"`,
            'error',
          );
        }
      }

      if (compressedFiles.length > 0) {
        const nextPreviews = compressedFiles.map((file) => ({
          file,
          url: URL.createObjectURL(file),
        }));
        const updatedFiles = [...photos.map((p) => p.file), ...compressedFiles];
        await saveWizardPhotos(updatedFiles);
        setPhotos((prev) => [...prev, ...nextPreviews]);
      }
    } finally {
      setIsCompressing(false);
    }
  };

  const removePhoto = async (index: number) => {
    const target = photos[index];
    if (target) URL.revokeObjectURL(target.url);
    const next = photos.filter((_, idx) => idx !== index);
    setPhotos(next);
    await saveWizardPhotos(next.map((p) => p.file)).catch(() => {});
  };

  const appendChip = (chip: string) => {
    const prev = wizard.description;
    const next = prev ? `${prev}. ${chip}` : chip;
    wizard.setDescription(next.slice(0, 300));
  };

  const switchToManualMode = useCallback(
    (message = 'Analisis otomatis sedang tidak tersedia. Kamu tetap bisa memilih kategori secara manual.') => {
      analyzeAbortRef.current?.abort();
      setIsAnalyzing(false);
      setAiError('UNAVAILABLE');
      setAiErrorMsg(message);
      if (!wizard.title.trim()) {
        wizard.setTitle(wizard.description.slice(0, 80) || 'Laporan Masalah Lingkungan');
      }
    },
    [wizard],
  );

  const runAnalysis = useCallback(async () => {
    if (photos.length === 0) return;

    if (!navigator.onLine) {
      await saveOfflineDraft({
        id: crypto.randomUUID(),
        title: wizard.description.slice(0, 80) || 'Draf Laporan Warga',
        description: wizard.description,
        latitude: wizard.coords.lat,
        longitude: wizard.coords.lng,
        address: wizard.address,
        isAnonymous: wizard.isAnonymous,
        photos: photos.map((p) => p.file),
        createdAt: new Date().toISOString(),
      });
      wizard.resetWizard();
      showToast('Kamu sedang offline. Draf disimpan di perangkat dan akan dikirim saat online.', 'info');
      navigate('/beranda', { replace: true });
      return;
    }

    const cacheKey = `${buildPhotoSignature(photos.map((p) => p.file))}|${wizard.coords.lat.toFixed(5)},${wizard.coords.lng.toFixed(5)}|${wizard.description.trim()}`;

    // B5: Pakai cache hasil analisis jika foto, lokasi, dan deskripsi tidak berubah
    if (wizard.analysis && wizard.analysisCacheKey === cacheKey) {
      setAiError(null);
      return;
    }

    const controller = new AbortController();
    analyzeAbortRef.current = controller;
    setIsAnalyzing(true);
    setAiError(null);

    try {
      const form = new FormData();
      for (const p of photos) {
        form.append('photos', p.file);
      }
      form.append('latitude', String(wizard.coords.lat));
      form.append('longitude', String(wizard.coords.lng));
      if (wizard.description.trim()) {
        form.append('description', wizard.description.trim());
      }

      const result = await apiFetch<AnalyzeResponse>('/reports/analyze', {
        method: 'POST',
        body: form,
        signal: controller.signal,
        timeoutMs: CLIENT_AI_TIMEOUT_MS,
      });

      wizard.setAnalysis(result, cacheKey);
      wizard.setTitle(result.ai.title);
      wizard.setUrgency(result.ai.urgency);
      wizard.setCategoryId(result.ai.needsManualCategory ? '' : result.ai.category.id);
      wizard.setDepartmentId(result.ai.department?.id ?? '');
    } catch (err) {
      if (err instanceof ApiRequestError && err.code === 'AI_NOT_A_PROBLEM') {
        setAiError('NOT_A_PROBLEM');
        setAiErrorMsg(err.message);
      } else {
        switchToManualMode(
          err instanceof Error
            ? err.message
            : 'Analisis otomatis sedang tidak tersedia. Silakan isi kategori secara manual.',
        );
      }
    } finally {
      setIsAnalyzing(false);
    }
  }, [navigate, photos, showToast, switchToManualMode, wizard]);

  // Jalankan analisis otomatis saat masuk langkah 3 (/lapor/analisis) jika belum di-cache
  useEffect(() => {
    if (step === 3 && photosHydrated && photos.length > 0 && !wizard.analysis && !aiError && !isAnalyzing) {
      runAnalysis();
    }
  }, [step, photosHydrated, photos.length, wizard.analysis, aiError, isAnalyzing, runAnalysis]);

  const goToAnalysis = () => {
    if (!wizard.pinConfirmed) {
      showToast('Konfirmasi titik lokasi laporan terlebih dahulu', 'error');
      return;
    }
    navigate('/lapor/analisis');
  };

  const submitReport = async () => {
    if (!wizard.categoryId) {
      showToast('Pilih kategori masalah terlebih dahulu', 'error');
      return;
    }
    if (wizard.title.trim().length < 5) {
      showToast('Judul laporan minimal 5 karakter', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      let created: ReportItem;

      if (wizard.analysis?.draftId) {
        created = await apiFetch<ReportItem>('/reports', {
          method: 'POST',
          body: JSON.stringify({
            draftId: wizard.analysis.draftId,
            title: wizard.title.trim(),
            description: wizard.description.trim() || undefined,
            categoryId: Number(wizard.categoryId),
            ...(wizard.departmentId ? { departmentId: Number(wizard.departmentId) } : {}),
            urgency: wizard.urgency,
            latitude: wizard.coords.lat,
            longitude: wizard.coords.lng,
            address: wizard.address,
            district: wizard.district,
            village: wizard.village,
            isAnonymous: wizard.isAnonymous,
          }),
        });
      } else {
        const form = new FormData();
        for (const p of photos) {
          form.append('photos', p.file);
        }
        form.append('manualMode', 'true');
        form.append('title', wizard.title.trim());
        if (wizard.description.trim()) form.append('description', wizard.description.trim());
        form.append('categoryId', String(wizard.categoryId));
        if (wizard.departmentId) form.append('departmentId', String(wizard.departmentId));
        form.append('urgency', wizard.urgency);
        form.append('latitude', String(wizard.coords.lat));
        form.append('longitude', String(wizard.coords.lng));
        form.append('address', wizard.address);
        if (wizard.district) form.append('district', wizard.district);
        if (wizard.village) form.append('village', wizard.village);
        form.append('isAnonymous', String(wizard.isAnonymous));

        created = await apiFetch<ReportItem>('/reports', {
          method: 'POST',
          body: form,
        });
      }

      wizard.resetWizard();
      navigate(`/lapor/sukses/${created.ticketCode}`, { state: { report: created }, replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim laporan', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const categoryOptions =
    categoriesQuery.data?.map((c) => ({ value: c.id, label: c.name })) ?? [];
  const departmentOptions =
    departmentsQuery.data?.map((d) => ({ value: d.id, label: d.name })) ?? [];

  const selectedCategoryName =
    categoriesQuery.data?.find((c) => c.id === Number(wizard.categoryId))?.name ??
    wizard.analysis?.ai.category.name ??
    'Belum dipilih';

  const selectedDepartmentName =
    departmentsQuery.data?.find((d) => d.id === Number(wizard.departmentId))?.name ??
    wizard.analysis?.ai.department?.name ??
    'Ditentukan otomatis';

  const confidencePercent = wizard.analysis
    ? Math.round(wizard.analysis.ai.confidence * 100)
    : 0;
  const isLowConfidence = Boolean(wizard.analysis && confidencePercent < 60);
  const canSubmit = Boolean(wizard.categoryId) && wizard.title.trim().length >= 5;

  const handleBack = () => {
    if (step === 3) navigate('/lapor/lokasi');
    else if (step === 2) navigate('/lapor/foto');
    else navigate('/beranda');
  };

  return (
    <CitizenShell hideBottomNav maxWidth="3xl">
      <div className="md:my-6 md:rounded-lg md:border md:border-outline-variant/40 md:bg-surface-container-lowest md:shadow-sm md:overflow-hidden flex-1 flex flex-col">
        <header className="px-4 py-3 bg-surface-container-lowest border-b border-outline-variant/30 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Kembali"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full hover:bg-surface-container-low"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="text-headline-sm text-on-surface">Buat Laporan</h1>
          </div>
          <Stepper steps={['Foto', 'Lokasi', 'Hasil']} currentStep={step} />
        </header>

        <div className="p-5 flex-1 flex flex-col gap-4">
          {step === 1 && (
            <>
              <Card
                variant="flat"
                className="flex items-start gap-2.5 bg-urgency-sedang/40 border-urgency-sedang"
              >
                <ShieldAlert className="h-5 w-5 text-urgency-sedang-text shrink-0 mt-0.5" />
                <p className="text-body-sm text-on-surface">
                  <strong>Tips Privasi:</strong> Hindari memotret wajah orang dan plat nomor kendaraan
                  secara dekat agar privasi warga tetap terjaga.
                </p>
              </Card>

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
                onChange={(e) => handleFilesSelected(e.target.files)}
              />

              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="primary"
                  size="lg"
                  isLoading={isCompressing}
                  leftIcon={<Camera className="h-5 w-5" />}
                  onClick={() => cameraInputRef.current?.click()}
                >
                  Ambil Foto
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  isLoading={isCompressing}
                  leftIcon={<ImagePlus className="h-5 w-5" />}
                  onClick={() => galleryInputRef.current?.click()}
                >
                  Dari Galeri
                </Button>
              </div>

              {photos.length > 0 ? (
                <div className="grid grid-cols-3 gap-2.5">
                  {photos.map((photo, idx) => (
                    <div key={photo.url} className="relative aspect-square rounded-[12px] overflow-hidden">
                      <img
                        src={photo.url}
                        alt={`Foto laporan ${idx + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removePhoto(idx)}
                        aria-label={`Hapus foto ${idx + 1}`}
                        className="absolute top-1 right-1 min-h-[44px] min-w-[44px] rounded-full bg-black/60 text-white flex items-center justify-center"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <Card variant="flat" className="text-center py-10 text-on-surface-variant border border-outline-variant/40">
                  <p className="text-body-md">Belum ada foto dipilih (1–3 foto).</p>
                  <p className="text-body-sm text-outline mt-1">
                    Foto otomatis dikompres agar hemat kuota saat dikirim.
                  </p>
                </Card>
              )}

              <Button
                fullWidth
                size="lg"
                disabled={photos.length === 0 || isCompressing}
                onClick={() => navigate('/lapor/lokasi')}
              >
                Lanjut ke Lokasi ({photos.length}/3 foto)
              </Button>
            </>
          )}

          {step === 2 && (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-label-lg text-on-surface">Tentukan Lokasi Kejadian</h2>
                  {wizard.gpsAccuracy !== null && (
                    <p className="text-body-sm text-outline">
                      Akurasi GPS: ±{wizard.gpsAccuracy} meter
                    </p>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  isLoading={gpsStatus === 'loading'}
                  leftIcon={<LocateFixed className="h-4 w-4" />}
                  onClick={() => detectGps(false)}
                >
                  Gunakan GPS
                </Button>
              </div>

              {gpsStatus === 'denied' && (
                <Card variant="flat" className="bg-urgency-sedang/40 border-urgency-sedang text-body-sm">
                  Izin lokasi ditolak oleh peramban. Kamu tetap bisa menandai titik masalah dengan{' '}
                  <strong>menggeser atau mengetuk pin di peta</strong>, lalu tekan konfirmasi lokasi.
                </Card>
              )}

              <LeafletMap
                center={wizard.coords}
                draggablePin
                onPinMove={handlePinMove}
                className="h-60 w-full rounded-DEFAULT overflow-hidden border border-outline-variant/40"
              />

              <Card variant="flat" className="flex items-center justify-between gap-3 p-3">
                <div className="min-w-0">
                  <p className="text-body-sm text-on-surface-variant">
                    <strong className="text-on-surface">Alamat:</strong> {wizard.address}
                  </p>
                  <p className="text-body-sm text-outline">
                    {wizard.pinConfirmed
                      ? 'Titik lokasi sudah dikonfirmasi.'
                      : 'Geser pin atau aktifkan GPS untuk mengonfirmasi titik.'}
                  </p>
                </div>
                {!wizard.pinConfirmed ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => wizard.setCoords(wizard.coords, true, null)}
                  >
                    Konfirmasi Titik
                  </Button>
                ) : (
                  <CheckCircle2 className="h-5 w-5 text-urgency-rendah-text shrink-0" />
                )}
              </Card>

              <div className="flex flex-col gap-2">
                <span className="text-label-md text-on-surface">Keterangan cepat</span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => appendChip(chip)}
                      className="min-h-[44px] rounded-full bg-surface-container-low px-3.5 text-body-sm text-on-surface hover:bg-primary-fixed transition-colors"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
              </div>

              <Textarea
                label="Deskripsi tambahan (opsional)"
                placeholder="Ceritakan kondisi singkat di lokasi..."
                value={wizard.description}
                maxLength={300}
                onChange={(e) => wizard.setDescription(e.target.value)}
              />

              <label className="flex items-center gap-3 rounded-[12px] bg-surface-container-low p-3 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={wizard.isAnonymous}
                  onChange={(e) => wizard.setIsAnonymous(e.target.checked)}
                  className="h-5 w-5 accent-primary"
                />
                <span className="text-body-md text-on-surface">
                  Laporkan secara anonim (namamu tidak ditampilkan ke publik)
                </span>
              </label>

              <div className="flex gap-2">
                <Button variant="outline" size="lg" onClick={() => navigate('/lapor/foto')}>
                  Kembali
                </Button>
                <Button
                  fullWidth
                  size="lg"
                  disabled={!wizard.pinConfirmed}
                  leftIcon={<Sparkles className="h-4 w-4" />}
                  onClick={goToAnalysis}
                >
                  {navigator.onLine ? 'Analisis Foto' : 'Simpan Draf Offline'}
                </Button>
              </div>
            </>
          )}

          {step === 3 && isAnalyzing && (
            <div className="flex flex-col gap-4">
              {photos[0] && (
                <div className="relative h-[200px] w-full rounded-[16px] overflow-hidden border border-outline-variant/40">
                  <img
                    src={photos[0].url}
                    alt="Foto laporan sedang dianalisis"
                    className="h-full w-full object-cover blur-sm scale-105 transition-all"
                  />
                  <div className="absolute inset-0 bg-secondary/20" />
                </div>
              )}

              <Card className="bg-gradient-to-br from-secondary-fixed/60 to-surface-container-lowest border-secondary-fixed-dim rounded-[16px] py-8 flex flex-col items-center text-center gap-4">
                <div className="h-14 w-14 rounded-full bg-secondary text-on-secondary flex items-center justify-center animate-pulse">
                  <Sparkles className="h-7 w-7" />
                </div>
                <p className="text-headline-sm text-on-secondary-fixed">
                  {LOADING_MESSAGES[loadingIdx]}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => switchToManualMode('Kamu memilih untuk mengisi laporan secara manual.')}
                >
                  Lanjut Manual
                </Button>
              </Card>
            </div>
          )}

          {step === 3 && !isAnalyzing && aiError === 'NOT_A_PROBLEM' && (
            <Card className="flex flex-col items-center text-center py-8 gap-4">
              <div className="h-16 w-16 rounded-full bg-urgency-tinggi text-urgency-tinggi-text flex items-center justify-center">
                <AlertTriangle className="h-8 w-8" />
              </div>
              <h2 className="text-headline-sm text-on-surface">
                Foto ini sepertinya bukan masalah di fasilitas umum
              </h2>
              <p className="text-body-md text-on-surface-variant">{aiErrorMsg}</p>
              <Button
                fullWidth
                size="lg"
                onClick={() => {
                  setAiError(null);
                  navigate('/lapor/foto');
                }}
              >
                Ambil Ulang Foto
              </Button>
            </Card>
          )}

          {step === 3 && !isAnalyzing && aiError !== 'NOT_A_PROBLEM' && (
            <>
              {photos[0] && (
                <img
                  src={photos[0].url}
                  alt="Foto laporan"
                  className="h-[200px] w-full rounded-[16px] object-cover border border-outline-variant/40"
                />
              )}

              {aiError === 'UNAVAILABLE' && (
                <Card variant="flat" className="bg-urgency-sedang/40 border-urgency-sedang">
                  <p className="text-label-md text-on-surface">
                    Analisis otomatis sedang tidak tersedia
                  </p>
                  <p className="text-body-sm text-on-surface-variant mt-0.5">{aiErrorMsg}</p>
                </Card>
              )}

              {wizard.analysis && (
                <Card
                  className={`rounded-[16px] flex flex-col gap-3 ${
                    isLowConfidence
                      ? 'border-urgency-sedang bg-urgency-sedang/15'
                      : 'bg-gradient-to-br from-secondary-fixed/50 to-surface-container-lowest border-secondary-fixed-dim'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-label-lg font-semibold text-secondary">
                      <Sparkles className="h-4 w-4" />
                      <span>Hasil Analisis AI</span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary text-on-secondary text-label-sm font-semibold">
                      {confidencePercent}%
                    </span>
                  </div>

                  {isLowConfidence && (
                    <p className="text-body-sm text-urgency-sedang-text font-medium">
                      AI kurang yakin, pilih kategori yang paling sesuai.
                    </p>
                  )}

                  {/* Baris Kategori */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/30">
                    <div>
                      <p className="text-label-sm text-outline">Kategori</p>
                      <p className="text-label-lg text-on-surface">{selectedCategoryName}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={<Pencil className="h-3.5 w-3.5" />}
                      onClick={() =>
                        setEditingField((f) => (f === 'category' ? null : 'category'))
                      }
                    >
                      Ubah
                    </Button>
                  </div>

                  {(editingField === 'category' || isLowConfidence || !wizard.categoryId) && (
                    <Select
                      label="Pilih Kategori"
                      placeholder="Pilih kategori masalah"
                      options={categoryOptions}
                      value={wizard.categoryId}
                      onChange={(e) => {
                        const val = e.target.value ? Number(e.target.value) : '';
                        wizard.setCategoryId(val);
                        const cat = categoriesQuery.data?.find((c) => c.id === val);
                        if (cat?.departmentId) {
                          wizard.setDepartmentId(cat.departmentId);
                        }
                      }}
                    />
                  )}

                  {/* Baris Urgensi */}
                  <div className="flex items-start justify-between gap-2 pt-2 border-t border-outline-variant/30">
                    <div className="min-w-0">
                      <p className="text-label-sm text-outline mb-1">Tingkat Urgensi</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <UrgencyBadge urgency={wizard.urgency} />
                      </div>
                      <p className="text-body-sm text-on-surface-variant line-clamp-2 mt-1">
                        {wizard.analysis.ai.reason}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={<Pencil className="h-3.5 w-3.5" />}
                      onClick={() =>
                        setEditingField((f) => (f === 'urgency' ? null : 'urgency'))
                      }
                    >
                      Ubah
                    </Button>
                  </div>

                  {editingField === 'urgency' && (
                    <Select
                      label="Pilih Urgensi"
                      options={[
                        { value: 'RENDAH', label: 'Rendah' },
                        { value: 'SEDANG', label: 'Sedang' },
                        { value: 'TINGGI', label: 'Tinggi' },
                        { value: 'KRITIS', label: 'Kritis' },
                      ]}
                      value={wizard.urgency}
                      onChange={(e) => wizard.setUrgency(e.target.value as Urgency)}
                    />
                  )}

                  {/* Baris Dinas Tujuan */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/30">
                    <div>
                      <p className="text-label-sm text-outline">Dinas Tujuan</p>
                      <p className="text-label-lg text-on-surface">{selectedDepartmentName}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={<Pencil className="h-3.5 w-3.5" />}
                      onClick={() =>
                        setEditingField((f) => (f === 'department' ? null : 'department'))
                      }
                    >
                      Ubah
                    </Button>
                  </div>

                  {editingField === 'department' && (
                    <Select
                      label="Pilih Dinas Tujuan"
                      placeholder="Pilih dinas"
                      options={departmentOptions}
                      value={wizard.departmentId}
                      onChange={(e) =>
                        wizard.setDepartmentId(e.target.value ? Number(e.target.value) : '')
                      }
                    />
                  )}

                  {/* Bar keyakinan 6px */}
                  <div className="pt-1">
                    <div className="h-1.5 w-full rounded-full bg-surface-container overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isLowConfidence ? 'bg-urgency-sedang-text' : 'bg-secondary'
                        }`}
                        style={{ width: `${confidencePercent}%` }}
                      />
                    </div>
                    <p className="text-body-sm text-on-surface-variant mt-2">
                      Kamu bisa mengoreksi sebelum mengirim.
                    </p>
                  </div>
                </Card>
              )}

              {!wizard.analysis && (
                <Card className="flex flex-col gap-3">
                  <Select
                    label="Kategori Masalah"
                    placeholder="Pilih kategori masalah"
                    options={categoryOptions}
                    value={wizard.categoryId}
                    onChange={(e) =>
                      wizard.setCategoryId(e.target.value ? Number(e.target.value) : '')
                    }
                  />
                  <Select
                    label="Tingkat Urgensi"
                    options={[
                      { value: 'RENDAH', label: 'Rendah' },
                      { value: 'SEDANG', label: 'Sedang' },
                      { value: 'TINGGI', label: 'Tinggi' },
                      { value: 'KRITIS', label: 'Kritis' },
                    ]}
                    value={wizard.urgency}
                    onChange={(e) => wizard.setUrgency(e.target.value as Urgency)}
                  />
                </Card>
              )}

              <Input
                label="Judul Laporan"
                value={wizard.title}
                onChange={(e) => wizard.setTitle(e.target.value)}
                placeholder="Contoh: Jalan berlubang di depan SDN 1 Kebomas"
              />

              {/* B9: Laporan serupa di dekatmu (150m + kategori sama) */}
              {similarReports.length > 0 && (
                <Card variant="flat" className="bg-primary-fixed/30 border-primary/20 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-label-lg text-on-surface">Laporan serupa di dekatmu</p>
                    <span className="text-label-sm text-primary">Radius 150 m</span>
                  </div>
                  <p className="text-body-sm text-on-surface-variant">
                    Jika masalahnya sama, kamu bisa langsung mendukung laporan warga yang sudah ada:
                  </p>
                  <div className="flex flex-col gap-2">
                    {similarReports.map((item) => (
                      <Link
                        key={item.id}
                        to={`/laporan/${item.id}`}
                        className="rounded-[12px] bg-surface-container-lowest border border-outline-variant/40 p-3 flex items-center justify-between gap-3 hover:border-primary/40"
                      >
                        <div className="min-w-0">
                          <p className="text-label-md text-on-surface truncate">{item.title}</p>
                          <p className="text-body-sm text-outline">{item.ticketCode}</p>
                        </div>
                        <span className="inline-flex items-center gap-1 text-label-sm text-primary shrink-0 font-semibold">
                          <ThumbsUp className="h-3.5 w-3.5" />
                          Dukung laporan ini
                        </span>
                      </Link>
                    ))}
                  </div>
                </Card>
              )}

              {/* Tombol Kirim sticky + Kembali */}
              <div className="sticky bottom-0 z-20 -mx-5 px-5 py-3 bg-surface-container-lowest/95 backdrop-blur border-t border-outline-variant/30 flex gap-2 mt-auto">
                <Button variant="outline" size="lg" onClick={() => navigate('/lapor/lokasi')}>
                  Kembali
                </Button>
                <Button
                  fullWidth
                  size="lg"
                  disabled={!canSubmit}
                  isLoading={isSubmitting}
                  onClick={submitReport}
                >
                  Kirim Laporan
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </CitizenShell>
  );
}
