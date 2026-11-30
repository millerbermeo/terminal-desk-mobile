import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cacheDirectory, getInfoAsync, makeDirectoryAsync, writeAsStringAsync } from 'expo-file-system/legacy';
import { useEffect } from 'react';

import { clienteRemoto } from './cliente';
import { conContrasena } from './herramientas';

/**
 * Módulos del escritorio por el método remoto `operar` (las MISMAS operaciones que la interfaz del PC: tareas, git, GitHub, chat,
 * cliente API, archivos…). Lo que el PC marca pide la contraseña con el modal común (`conContrasena`): cada vez para lo que borra
 * o publica, y una vez cada 15 min para lo sensible (archivos, cliente API, credenciales, navegador…).
 */

export type Entrada = Record<string, unknown>;

export function operar<T = unknown>(equipoId: string, modulo: string, op: string, entrada: Entrada = {}, ms?: number): Promise<T> {
  return conContrasena((pw) => clienteRemoto.pedir<T>(equipoId, 'operar', { modulo, op, entrada, ...(pw !== undefined ? { password: pw } : {}) }, ms));
}

/** Lectura de un módulo con caché. `cada` = refresco automático (ms); `mantener` = sigue mostrando lo anterior mientras llega lo nuevo. */
export function useModulo<T>(equipoId: string, modulo: string, op: string, entrada: Entrada = {}, o: { activo?: boolean; cada?: number; mantener?: boolean; ms?: number } = {}) {
  return useQuery({
    queryKey: ['remoto', equipoId, 'modulo', modulo, op, entrada],
    queryFn: () => operar<T>(equipoId, modulo, op, entrada, o.ms),
    enabled: o.activo ?? true,
    ...(o.cada ? { refetchInterval: o.cada } : {}),
    ...(o.mantener ? { placeholderData: keepPreviousData } : {}),
  });
}

/** Acción sobre un módulo; al terminar invalida las lecturas de ese módulo (y las que se indiquen) para que se repinten. */
export function useOperar(equipoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ modulo, op, entrada, ms }: { modulo: string; op: string; entrada?: Entrada; ms?: number; tambien?: string[] }) => operar(equipoId, modulo, op, entrada ?? {}, ms),
    onSettled: (_d, _e, v) => {
      for (const m of [v.modulo, ...(v.tambien ?? [])]) void qc.invalidateQueries({ queryKey: ['remoto', equipoId, 'modulo', m] });
    },
  });
}

/** Vuelve a leer las consultas de un módulo cuando el PC avisa de un cambio (`modulo`) o llega un evento del chat. */
export function useAlCambiarModulo(equipoId: string | undefined, modulo: string) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!equipoId) return;
    return clienteRemoto.escuchar((eq, canal, datos) => {
      if (eq !== equipoId) return;
      if ((canal === 'modulo' && datos.modulo === modulo) || (canal === 'chat' && modulo === 'chat')) void qc.invalidateQueries({ queryKey: ['remoto', equipoId, 'modulo', modulo] });
    });
  }, [equipoId, modulo, qc]);
}

export interface Descarga {
  id: string;
  bytes: number;
  trozo: number;
}

const enCurso = new Map<string, Promise<string>>();

/**
 * Baja por trozos un binario que preparó `operar` (los sobres del relevo tienen tope) y lo guarda en la caché del celular con
 * `nombre`. Devuelve la URI `file://`. Si ya está en la caché no se vuelve a bajar.
 */
export function bajar(equipoId: string, d: Descarga, nombre: string, alProgreso?: (fraccion: number) => void): Promise<string> {
  const destino = `${cacheDirectory}odesk/${nombre.replace(/[^\w.-]+/g, '_')}`;
  const ya = enCurso.get(destino);
  if (ya) return ya;
  const p = (async () => {
    const info = await getInfoAsync(destino);
    if (info.exists && info.size === d.bytes) return destino;
    await makeDirectoryAsync(`${cacheDirectory}odesk/`, { intermediates: true }).catch(() => undefined);
    const total = Math.max(1, Math.ceil(d.bytes / d.trozo));
    let b64 = '';
    for (let n = 0; n < total; n++) {
      const t = await clienteRemoto.pedir<{ datos: string; fin: boolean }>(equipoId, 'descarga', { id: d.id, n }, 60_000);
      b64 += t.datos;
      alProgreso?.((n + 1) / total);
    }
    await writeAsStringAsync(destino, b64, { encoding: 'base64' });
    return destino;
  })().finally(() => enCurso.delete(destino));
  enCurso.set(destino, p);
  return p;
}

/** Ruta en la caché donde quedaría un archivo ya bajado (para mostrarlo sin pedirlo otra vez). */
export async function enCache(nombre: string): Promise<string | undefined> {
  const destino = `${cacheDirectory}odesk/${nombre.replace(/[^\w.-]+/g, '_')}`;
  return (await getInfoAsync(destino)).exists ? destino : undefined;
}
