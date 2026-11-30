import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Aviso, BotonIcono, colores, Esqueletos, Fila, Grupo, HojaAcciones, Pantalla, Pildoras, Punto, Seccion, Vacio, type AccionHoja } from '@/diseno';
import { plural } from '@/utils';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { useProyectos } from '../componentes/selector-proyecto';
import { notificar } from '../contrasena-store';
import { herramienta, mensajeError, useHerramienta } from '../herramientas';
import { useEquipoListo } from '../hooks';

type Terminal = { id: string; titulo?: string; proyecto?: string; proyecto_id?: string; claude_code?: boolean; abierta_por_ia?: boolean; estado: string; ultima_linea?: string };

/** Terminales abiertas en el PC (de proyectos, de servicios o de la IA) y abrir una nueva en un proyecto (normal o con Claude Code). */
export function TerminalesScreen() {
  const { id, proyecto: inicial } = useLocalSearchParams<{ id: string; proyecto?: string }>();
  const { listo, nombre } = useEquipoListo(id);
  const proyectos = useProyectos(id, listo);
  const [proyecto, setProyecto] = useState(inicial ?? '');
  const terminales = useHerramienta<Terminal[]>(id, 'terminal_listar', proyecto ? { proyecto_id: proyecto } : {}, { activo: listo, cada: 4_000 });
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const lista = Array.isArray(terminales.data) ? terminales.data : [];

  const abrir = (t: { id: string; titulo?: string }) => router.push({ pathname: '/equipo/[id]/terminal/[pty]', params: { id, pty: t.id, titulo: t.titulo ?? 'Terminal' } });
  const nueva = async (p: { id: string; nombre: string }, claude: boolean) => {
    try {
      const r = await herramienta<{ terminal: string; titulo: string }>(id, 'terminal_abrir', { proyecto_id: p.id, claude, titulo: `${p.nombre}${claude ? ' · Claude' : ''} · celular` });
      if (typeof r === 'object') abrir({ id: r.terminal, titulo: r.titulo });
      void terminales.refetch();
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const elegirProyecto = () =>
    setHoja({
      titulo: 'Abrir una terminal en…',
      acciones: (proyecto ? proyectos.filter((p) => p.id === proyecto) : proyectos).flatMap((p) => [
        { titulo: p.nombre, detalle: 'Terminal (shell)', icono: 'terminal' as const, alPulsar: () => void nueva(p, false) },
        { titulo: `${p.nombre} · Claude Code`, detalle: 'Con los agentes y skills del proyecto', icono: 'chispa' as const, alPulsar: () => void nueva(p, true) },
      ]),
    });

  return (
    <Pantalla
      titulo="Terminales"
      subtitulo={nombre}
      acciones={<BotonIcono icono="mas" etiqueta="Abrir una terminal" onPress={elegirProyecto} disabled={!listo || !proyectos.length} testID="terminal-nueva" />}
      refrescando={terminales.isRefetching}
      alRefrescar={() => void terminales.refetch()}>
      <AvisoEquipo id={id} />
      <Pildoras opciones={[{ valor: '', etiqueta: 'Todas' }, ...proyectos.map((p) => ({ valor: p.id, etiqueta: p.nombre }))]} valor={proyecto} alCambiar={setProyecto} />
      {!!terminales.error && <Aviso texto={mensajeError(terminales.error) ?? 'Error'} />}
      {terminales.isLoading && listo ? (
        <Esqueletos n={4} />
      ) : !lista.length ? (
        <Vacio icono="terminal" titulo="No hay terminales abiertas" texto="Abre una en un proyecto: se ve también en la ventana del PC." accion="Abrir una terminal" alAccion={elegirProyecto} />
      ) : (
        <Seccion titulo={plural(lista.length, 'abierta')}>
          <Grupo>
            {lista.map((t) => {
              const enShell = t.estado === 'esperando en el shell';
              return (
                <Fila
                  key={t.id}
                  icono={t.claude_code ? 'chispa' : 'terminal'}
                  tinte={t.claude_code ? colores.violeta : colores.acento}
                  titulo={t.titulo ?? 'Terminal'}
                  detalle={[t.proyecto, t.abierta_por_ia ? 'abierta por la IA' : '', enShell ? 'en el shell' : 'ejecutando un programa', t.ultima_linea ? `› ${t.ultima_linea}` : ''].filter(Boolean).join(' · ')}
                  derecha={<Punto color={enShell ? colores.textoTenue : colores.ok} latido={!enShell} />}
                  ir
                  alPulsar={() => abrir(t)}
                  testID={`terminal-${t.id}`}
                />
              );
            })}
          </Grupo>
        </Seccion>
      )}
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
    </Pantalla>
  );
}
