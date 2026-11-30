import { useModulo } from '@/features/remoto/modulos';
import { useEquipoListo } from '@/features/remoto/hooks';

import { useEventosChat } from './datos';

/** Mensajes sin leer del chat entre cuentas de ese PC (insignia de la pestaña Chat). También engancha los eventos en vivo del chat. */
export function useNoLeidosChat(equipoId: string | undefined): number {
  const { listo } = useEquipoListo(equipoId);
  useEventosChat(equipoId);
  const q = useModulo<{ total: number }>(equipoId ?? '', 'chat', 'noLeidos', {}, { activo: listo && !!equipoId, cada: 60_000 });
  return q.data?.total ?? 0;
}
