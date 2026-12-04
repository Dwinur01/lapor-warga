import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { GRESIK_CENTER } from '../../lib/geo';
import { clearWizardPhotos } from '../../lib/offline-db';
import type { AnalyzeResponse, Urgency } from '../../types/api';

interface WizardState {
  coords: { lat: number; lng: number };
  pinConfirmed: boolean;
  gpsAccuracy: number | null;
  address: string;
  district: string | undefined;
  village: string | undefined;
  description: string;
  isAnonymous: boolean;
  analysis: AnalyzeResponse | null;
  analysisCacheKey: string | null;
  title: string;
  categoryId: number | '';
  departmentId: number | '';
  urgency: Urgency;
  setCoords: (coords: { lat: number; lng: number }, confirmed?: boolean, accuracy?: number | null) => void;
  setGeoMeta: (address: string, district?: string, village?: string) => void;
  setDescription: (description: string) => void;
  setIsAnonymous: (isAnonymous: boolean) => void;
  setAnalysis: (analysis: AnalyzeResponse | null, cacheKey: string | null) => void;
  setTitle: (title: string) => void;
  setCategoryId: (categoryId: number | '') => void;
  setDepartmentId: (departmentId: number | '') => void;
  setUrgency: (urgency: Urgency) => void;
  resetWizard: () => void;
}

const INITIAL_STATE = {
  coords: GRESIK_CENTER,
  pinConfirmed: false,
  gpsAccuracy: null as number | null,
  address: 'Kabupaten Gresik, Jawa Timur',
  district: 'Gresik' as string | undefined,
  village: undefined as string | undefined,
  description: '',
  isAnonymous: false,
  analysis: null as AnalyzeResponse | null,
  analysisCacheKey: null as string | null,
  title: '',
  categoryId: '' as number | '',
  departmentId: '' as number | '',
  urgency: 'SEDANG' as Urgency,
};

export const useReportWizardStore = create<WizardState>()(
  persist(
    (set) => ({
      ...INITIAL_STATE,
      setCoords: (coords, confirmed = true, accuracy = null) =>
        set((s) => ({
          coords,
          pinConfirmed: confirmed,
          gpsAccuracy: accuracy !== undefined ? accuracy : s.gpsAccuracy,
        })),
      setGeoMeta: (address, district, village) => set({ address, district, village }),
      setDescription: (description) => set({ description }),
      setIsAnonymous: (isAnonymous) => set({ isAnonymous }),
      setAnalysis: (analysis, analysisCacheKey) => set({ analysis, analysisCacheKey }),
      setTitle: (title) => set({ title }),
      setCategoryId: (categoryId) => set({ categoryId }),
      setDepartmentId: (departmentId) => set({ departmentId }),
      setUrgency: (urgency) => set({ urgency }),
      resetWizard: () => {
        clearWizardPhotos().catch(() => {});
        set(INITIAL_STATE);
      },
    }),
    {
      name: 'laporwarga-wizard-state',
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);
