import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { secureStorage } from '@/lib/storage';

import { nuevaIdentidad, type Identidad } from './cripto';

export type EquipoVinculado = {
  nombre: string;
  /** Clave pública del escritorio, tomada del QR (no del servidor). */
  clavePublica: string;
  servidor: string;
  vinculoId?: string;
  desde: number;
};

type VinculosState = {
  identidad: Identidad | null;
  equipos: Record<string, EquipoVinculado>;
  hydrated: boolean;
  /** Identidad X25519 de este celular (se crea la primera vez). */
  asegurarIdentidad: () => Identidad;
  guardarEquipo: (id: string, e: EquipoVinculado) => void;
  olvidarEquipo: (id: string) => void;
};

/** Identidad del celular y escritorios vinculados, cifrados en Keychain/Keystore. */
export const useVinculos = create<VinculosState>()(
  persist(
    (set, get) => ({
      identidad: null,
      equipos: {},
      hydrated: false,
      asegurarIdentidad: () => {
        const ya = get().identidad;
        if (ya) return ya;
        const nueva = nuevaIdentidad();
        set({ identidad: nueva });
        return nueva;
      },
      guardarEquipo: (id, e) => set((s) => ({ equipos: { ...s.equipos, [id]: e } })),
      olvidarEquipo: (id) =>
        set((s) => {
          const { [id]: _, ...resto } = s.equipos;
          return { equipos: resto };
        }),
    }),
    {
      name: 'odesk.remoto',
      storage: createJSONStorage(() => secureStorage),
      partialize: ({ identidad, equipos }) => ({ identidad, equipos }),
      onRehydrateStorage: () => () => useVinculos.setState({ hydrated: true }),
    },
  ),
);
