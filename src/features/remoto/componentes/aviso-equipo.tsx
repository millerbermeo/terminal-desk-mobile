import { Aviso } from '@/diseno';

import { useEquipoListo } from '../hooks';

/** Por qué no se puede usar ahora ese PC (nada si se puede). */
export function AvisoEquipo({ id }: { id: string }) {
  const { vinculado, enLinea, conectado } = useEquipoListo(id);
  if (!conectado) return <Aviso texto="Sin conexión con el servidor. Reintentando…" tono="info" />;
  if (!vinculado) return <Aviso texto="Este celular no está vinculado a este equipo." />;
  if (!enLinea) return <Aviso texto="Odesk Code no está abierto en ese PC (o está sin conexión)." tono="aviso" />;
  return null;
}
