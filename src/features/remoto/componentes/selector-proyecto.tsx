import { Pildoras } from '@/diseno';

import { useHerramienta } from '../herramientas';

export type ProyectoBasico = { id: string; nombre: string; grupo?: string; grupo_id?: string; carpeta?: string };

/** Lista de proyectos del PC (para elegir uno). */
export function useProyectos(equipoId: string, activo: boolean) {
  const q = useHerramienta<{ proyectos: ProyectoBasico[] }>(equipoId, 'odesk_proyectos', {}, { activo });
  return typeof q.data === 'object' ? q.data.proyectos : [];
}

/** Píldoras para elegir proyecto. Con `todos`, la primera opción es «Todos» (`undefined`). */
export function SelectorProyecto({ proyectos, valor, alCambiar, todos }: { proyectos: ProyectoBasico[]; valor?: string; alCambiar: (id: string | undefined) => void; todos?: boolean }) {
  const opciones = [...(todos ? [{ valor: '', etiqueta: 'Todos' }] : []), ...proyectos.map((p) => ({ valor: p.id, etiqueta: p.nombre }))];
  return <Pildoras opciones={opciones} valor={valor ?? ''} alCambiar={(v) => alCambiar(v || undefined)} />;
}
