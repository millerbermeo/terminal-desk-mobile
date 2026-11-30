import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useEffect } from 'react';
import { create } from 'zustand';

import type { EventoChat, MensajeChat, PaginaMensajes } from '@/escritorio/chat';
import { clienteRemoto } from '@/features/remoto/cliente';
import { notificar } from '@/features/remoto/contrasena-store';

/** Quién está escribiendo (o grabando audio) en cada conversación, por PC. */
export const useEscribiendo = create<{ porConversacion: Record<string, { usuarioId: string; audio: boolean; hasta: number }> }>(() => ({ porConversacion: {} }));

export const claveMensajes = (equipoId: string, conversacionId: string) => ['remoto', equipoId, 'modulo', 'chat', 'mensajes', conversacionId] as const;

/** Mete (o sustituye por id o por `clienteId`) un mensaje en la caché de su conversación. */
export function ponerMensaje(qc: ReturnType<typeof useQueryClient>, equipoId: string, m: MensajeChat): void {
  qc.setQueryData<InfiniteData<PaginaMensajes, number | undefined>>(claveMensajes(equipoId, m.conversacionId), (d) => {
    if (!d?.pages.length) return d;
    const pages = d.pages.map((p) => ({ ...p, mensajes: p.mensajes.filter((x) => x.id !== m.id && !(m.clienteId && x.clienteId === m.clienteId)) }));
    const primera = pages[0]!;
    pages[0] = { ...primera, mensajes: [...primera.mensajes, m].sort((a, b) => a.seq - b.seq), ultimoSeq: Math.max(primera.ultimoSeq, m.seq) };
    return { ...d, pages };
  });
}

/**
 * Eventos del chat que el PC reenvía al celular (ya descifrados en el PC): mensajes nuevos o cambiados, recibos, «escribiendo»,
 * contactos y conversaciones. Actualiza la caché en el sitio y relee lo que cambió. Una llamada entrante se avisa (se contesta en el PC).
 */
export function useEventosChat(equipoId: string | undefined): void {
  const qc = useQueryClient();
  useEffect(() => {
    if (!equipoId) return;
    return clienteRemoto.escuchar((eq, canal, datos) => {
      if (eq !== equipoId || canal !== 'chat') return;
      const e = datos as unknown as EventoChat;
      const base = ['remoto', equipoId, 'modulo', 'chat'];
      switch (e.t) {
        case 'mensaje.nuevo':
        case 'mensaje.cambio':
          ponerMensaje(qc, equipoId, e.mensaje);
          void qc.invalidateQueries({ queryKey: [...base, 'conversaciones'] });
          void qc.invalidateQueries({ queryKey: [...base, 'noLeidos'] });
          return;
        case 'recibo':
          qc.setQueryData<InfiniteData<PaginaMensajes, number | undefined>>(claveMensajes(equipoId, e.conversacionId), (d) =>
            d?.pages.length ? { ...d, pages: d.pages.map((p, i) => (i === 0 ? { ...p, ...(e.leidoSeq !== undefined ? { leidoPorOtro: Math.max(p.leidoPorOtro, e.leidoSeq) } : {}), ...(e.entregadoSeq !== undefined ? { entregadoAlOtro: Math.max(p.entregadoAlOtro, e.entregadoSeq) } : {}) } : p)) } : d,
          );
          return;
        case 'escribiendo':
          useEscribiendo.setState((s) => {
            const porConversacion = { ...s.porConversacion };
            if (e.escribiendo) porConversacion[e.conversacionId] = { usuarioId: e.usuarioId, audio: !!e.audio, hasta: Date.now() + 6000 };
            else delete porConversacion[e.conversacionId];
            return { porConversacion };
          });
          return;
        case 'llamada.entrante':
          notificar(`Llamada ${e.video ? 'de video' : 'de voz'} de ${e.de.nombre}: contéstala en el PC.`, 'info');
          return;
        case 'contacto.cambio':
        case 'presencia':
          void qc.invalidateQueries({ queryKey: [...base, 'contactos'] });
          void qc.invalidateQueries({ queryKey: [...base, 'conversaciones'] });
          return;
        case 'conversacion.cambio':
          void qc.invalidateQueries({ queryKey: [...base, 'conversaciones'] });
          return;
        case 'cifrado.cambio':
        case 'claves.cambio':
          void qc.invalidateQueries({ queryKey: base });
          return;
        default:
          return;
      }
    });
  }, [equipoId, qc]);
}
