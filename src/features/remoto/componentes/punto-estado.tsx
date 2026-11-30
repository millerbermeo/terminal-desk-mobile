import { colores, Punto } from '@/diseno';

export function PuntoEstado({ enLinea, tamano = 9 }: { enLinea: boolean; tamano?: number }) {
  return <Punto color={enLinea ? colores.ok : colores.textoTenue} tam={tamano} />;
}
