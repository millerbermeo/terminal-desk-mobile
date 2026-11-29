import { Alert } from '@/components/ui';

import { useEquipoListo } from '../hooks';

/** Por qué no se puede usar ahora ese PC (nada si se puede). */
export function AvisoEquipo({ id }: { id: string }) {
  const { vinculado, enLinea, conectado } = useEquipoListo(id);
  if (!conectado) return <Alert message="Sin conexión con el servidor. Reintentando…" tone="info" />;
  if (!vinculado) return <Alert message="Este celular no está vinculado a este equipo." />;
  if (!enLinea) return <Alert message="Odesk Code no está abierto en ese PC (o está sin conexión)." tone="info" />;
  return null;
}
