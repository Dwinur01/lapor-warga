import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '../types/api';

interface AuthState {
  accessToken: string | null;
  user: User | null;
  hasSeenOnboarding: boolean;
  setSession: (accessToken: string, user: User) => void;
  setAccessToken: (accessToken: string) => void;
  updateUser: (user: User) => void;
  clearSession: () => void;
  markOnboardingSeen: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      user: null,
      hasSeenOnboarding: false,
      setSession: (accessToken, user) => set({ accessToken, user }),
      setAccessToken: (accessToken) => set({ accessToken }),
      updateUser: (user) => set({ user }),
      clearSession: () => set({ accessToken: null, user: null }),
      markOnboardingSeen: () => set({ hasSeenOnboarding: true }),
    }),
    {
      name: 'laporwarga-auth',
      partialize: (state) => ({
        accessToken: state.accessToken,
        user: state.user,
        hasSeenOnboarding: state.hasSeenOnboarding,
      }),
    },
  ),
);
