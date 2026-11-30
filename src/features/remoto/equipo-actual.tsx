import { useLocalSearchParams } from 'expo-router';
import { createContext, useContext } from 'react';

/**
 * El PC que se está mirando, puesto por el layout de `equipo/[id]`. Hace falta porque las pestañas que no son la inicial no
 * reciben el `id` en sus params al cambiar de pestaña (la barra navega con los params de la ruta, que están vacíos).
 */
export const EquipoActual = createContext<string | null>(null);

/** Id del PC actual: el del layout y, fuera de él, el de los params de la ruta. */
export function useIdEquipo(): string {
  const delLayout = useContext(EquipoActual);
  const { id } = useLocalSearchParams<{ id?: string }>();
  return delLayout ?? id ?? '';
}
