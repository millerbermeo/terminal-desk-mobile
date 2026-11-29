import { create } from 'zustand';

import { secureStorage, StorageKeys } from '@/lib/secure-storage';

type AuthState = {
  token: string | null;
  hydrated: boolean;
  /** Carga el token guardado al iniciar la app. */
  hydrate: () => Promise<void>;
  setToken: (token: string) => Promise<void>;
  logout: () => Promise<void>;
};

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  hydrated: false,
  hydrate: async () => {
    const token = await secureStorage.get(StorageKeys.accessToken);
    set({ token, hydrated: true });
  },
  setToken: async (token) => {
    await secureStorage.set(StorageKeys.accessToken, token);
    set({ token });
  },
  logout: async () => {
    await secureStorage.remove(StorageKeys.accessToken);
    set({ token: null });
  },
}));
