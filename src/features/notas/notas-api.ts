import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { cambiosAServidor, notaDeServidor, ordenarNotas, type CambiosNota, type Nota, type NotaServidor } from '@/escritorio/notas';
import { api } from '@/services/api';

/**
 * Notas de la cuenta: van directas al servidor (`/notas`), no por el PC. Funcionan aunque ningún escritorio esté encendido y son
 * las mismas que ve Odesk Code en cualquier equipo.
 */
export const CLAVE_NOTAS = ['notas'] as const;

export async function listarNotas(): Promise<Nota[]> {
  const { data } = await api.get<{ notes: NotaServidor[] }>('/notas');
  return ordenarNotas((data.notes ?? []).map(notaDeServidor));
}

export async function crearNota(c: CambiosNota): Promise<Nota> {
  const { data } = await api.post<NotaServidor>('/notas', cambiosAServidor(c));
  return notaDeServidor(data);
}

export async function actualizarNota(id: string, c: CambiosNota): Promise<Nota> {
  const { data } = await api.put<NotaServidor>(`/notas/${encodeURIComponent(id)}`, cambiosAServidor(c));
  return notaDeServidor(data);
}

export async function eliminarNota(id: string): Promise<void> {
  await api.delete(`/notas/${encodeURIComponent(id)}`);
}

export function useNotas() {
  return useQuery({ queryKey: CLAVE_NOTAS, queryFn: listarNotas, staleTime: 10_000 });
}

/** Guardar (crear o actualizar) y eliminar, con la lista en caché al día sin volver a pedirla. */
export function useCambiosNotas() {
  const qc = useQueryClient();
  const poner = (nota: Nota) => qc.setQueryData<Nota[]>(CLAVE_NOTAS, (l) => ordenarNotas([nota, ...(l ?? []).filter((n) => n.id !== nota.id)]));
  const guardar = useMutation({
    mutationFn: ({ id, cambios }: { id?: string; cambios: CambiosNota }) => (id ? actualizarNota(id, cambios) : crearNota(cambios)),
    onSuccess: poner,
  });
  const eliminar = useMutation({
    mutationFn: (id: string) => eliminarNota(id),
    onSuccess: (_r, id) => qc.setQueryData<Nota[]>(CLAVE_NOTAS, (l) => (l ?? []).filter((n) => n.id !== id)),
  });
  return { guardar, eliminar };
}
