import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { env } from '@/config/env';
import { appStorage, StorageKeys } from '@/lib/storage';

import { normalizeServerUrl } from './server-url';

export type ServerMode = 'local' | 'production' | 'custom';

type ServerState = {
  mode: ServerMode;
  customUrl: string;
  hydrated: boolean;
  setServer: (mode: ServerMode, customUrl?: string) => void;
};

export const useServerStore = create<ServerState>()(
  persist(
    (set) => ({
      mode: env.defaultServer,
      customUrl: '',
      hydrated: false,
      setServer: (mode, customUrl) =>
        set((s) => ({ mode, customUrl: customUrl !== undefined ? normalizeServerUrl(customUrl) : s.customUrl })),
    }),
    {
      name: StorageKeys.server,
      storage: createJSONStorage(() => appStorage),
      partialize: ({ mode, customUrl }) => ({ mode, customUrl }),
      onRehydrateStorage: () => () => useServerStore.setState({ hydrated: true }),
    },
  ),
);

/** URL del servidor para un modo dado (`null` si ese modo no está configurado). */
export function resolveServerUrl(mode: ServerMode, customUrl: string): string | null {
  if (mode === 'local') return normalizeServerUrl(env.apiUrlLocal);
  if (mode === 'production') return env.apiUrlProduction ? normalizeServerUrl(env.apiUrlProduction) : null;
  return customUrl ? normalizeServerUrl(customUrl) : null;
}

/** URL del servidor activo. */
export function getServerUrl(): string | null {
  const { mode, customUrl } = useServerStore.getState();
  return resolveServerUrl(mode, customUrl);
}

export function useServerUrl(): string | null {
  return useServerStore((s) => resolveServerUrl(s.mode, s.customUrl));
}
