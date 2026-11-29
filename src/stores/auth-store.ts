import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { secureStorage, StorageKeys } from '@/lib/storage';
import type { User } from '@/types';

export type Session = {
  token: string;
  user: User;
  /** Servidor que emitió el token: si se cambia de servidor, la sesión deja de valer. */
  serverUrl: string;
};

type AuthState = {
  session: Session | null;
  /** Último correo usado, para rellenar el login. */
  lastEmail: string;
  hydrated: boolean;
  setSession: (session: Session) => void;
  setUser: (user: User) => void;
  clearSession: () => void;
};

/** Sesión persistente: se guarda cifrada en Keychain/Keystore (expo-secure-store). */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      session: null,
      lastEmail: '',
      hydrated: false,
      setSession: (session) => set({ session, lastEmail: session.user.email }),
      setUser: (user) => set((s) => (s.session ? { session: { ...s.session, user } } : s)),
      clearSession: () => set({ session: null }),
    }),
    {
      name: StorageKeys.session,
      storage: createJSONStorage(() => secureStorage),
      partialize: ({ session, lastEmail }) => ({ session, lastEmail }),
      onRehydrateStorage: () => () => useAuthStore.setState({ hydrated: true }),
    },
  ),
);
