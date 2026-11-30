import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Aviso, Boton, colores, esp, Fila, Grupo, Pantalla, Seccion, Segmentado, Tarjeta, Texto } from '@/diseno';
import type { DatosProyectos } from '@/escritorio/modelos';
import { rutaCorta } from '@/utils';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { notificar, pedirTexto } from '../contrasena-store';
import { herramienta, mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { useModulo, useOperar } from '../modulos';
import { AgregarProyecto } from './proyectos-screen';

/** «Configurar proyectos» del escritorio: grupos (local o de la cuenta, renombrar, borrar) y proyectos (cada uno abre su detalle). */
export function ConfigurarScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const datos = useModulo<DatosProyectos>(id, 'proyectos', 'listar', {}, { activo: listo });
  const accion = useOperar(id);
  const [agregando, setAgregando] = useState(false);
  const [avisos, setAvisos] = useState<string[]>([]);
  const d = datos.data;

  const cambiarModo = async (grupoId: string | null, modo: 'local' | 'remoto') => {
    try {
      const r = await accion.mutateAsync({ modulo: 'proyectos', op: 'cambiarModo', entrada: { grupoId, modo } });
      setAvisos((r as { avisos?: string[] })?.avisos ?? []);
      notificar(modo === 'local' ? 'Ahora solo en este PC.' : 'Ahora en la cuenta.');
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const borrarGrupo = async (grupoId: string) => {
    try {
      await accion.mutateAsync({ modulo: 'proyectos', op: 'eliminarGrupo', entrada: { id: grupoId } });
      notificar('Grupo eliminado.');
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const renombrarGrupo = async (g: DatosProyectos['grupos'][number]) => {
    const n = await pedirTexto({ titulo: 'Renombrar grupo', etiqueta: 'Nombre nuevo', inicial: g.nombre, aceptar: 'Guardar' });
    if (!n || n === g.nombre) return;
    try {
      await herramienta(id, 'grupo_renombrar', { grupo_id: g.id, nombre: n });
      notificar('Grupo renombrado.');
      void datos.refetch();
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const sueltos = (d?.proyectos ?? []).filter((p) => !p.grupo);
  const sueltosLocales = sueltos.length > 0 && sueltos.every((p) => p.local);

  return (
    <Pantalla titulo="Configurar proyectos" subtitulo="Grupos, carpetas y si se comparten con tus otros equipos" refrescando={datos.isRefetching} alRefrescar={() => void datos.refetch()}>
      <AvisoEquipo id={id} />
      {!!datos.error && <Aviso texto={mensajeError(datos.error) ?? 'Error'} />}
      {avisos.map((a) => (
        <Aviso key={a} texto={a} tono="info" />
      ))}
      <Boton titulo="Agregar proyecto" icono="mas" variante="primario" onPress={() => setAgregando(true)} disabled={!listo} />

      {(d?.grupos ?? []).map((g) => {
        const proyectos = (d?.proyectos ?? []).filter((p) => p.grupo === g.id);
        return (
          <Seccion key={g.id} titulo={g.nombre} accion="Renombrar" alAccion={() => void renombrarGrupo(g)}>
            <Tarjeta>
              <Segmentado
                opciones={[
                  { valor: 'remoto', etiqueta: 'De la cuenta' },
                  { valor: 'local', etiqueta: 'Solo este PC' },
                ]}
                valor={g.local ? 'local' : 'remoto'}
                alCambiar={(m) => void cambiarModo(g.id, m)}
              />
              <Texto v="nota" tono="tenue">
                {g.local ? 'Atado a este PC: tus otros equipos no lo ven.' : 'Lo ven todos tus equipos con su tablero, conversaciones y agentes.'}
              </Texto>
            </Tarjeta>
            <Grupo>
              {proyectos.map((p) => (
                <Fila key={p.id} icono="carpeta" titulo={p.nombre} detalle={rutaCorta(p.ruta, 30)} mono lineasDetalle={1} ir alPulsar={() => router.push({ pathname: '/equipo/[id]/proyecto/[pid]', params: { id, pid: p.id } })} />
              ))}
              <Fila icono="basura" titulo="Eliminar grupo" detalle="Sus proyectos quedan sin grupo" peligro alPulsar={() => void borrarGrupo(g.id)} />
            </Grupo>
          </Seccion>
        );
      })}

      {sueltos.length > 0 && (
        <Seccion titulo="Sin grupo">
          <Tarjeta>
            <Segmentado
              opciones={[
                { valor: 'remoto', etiqueta: 'De la cuenta' },
                { valor: 'local', etiqueta: 'Solo este PC' },
              ]}
              valor={sueltosLocales ? 'local' : 'remoto'}
              alCambiar={(m) => void cambiarModo(null, m)}
            />
          </Tarjeta>
          <Grupo>
            {sueltos.map((p) => (
              <Fila key={p.id} icono="carpeta" tinte={p.local ? colores.textoSuave : colores.acento} titulo={p.nombre} detalle={rutaCorta(p.ruta, 30)} mono lineasDetalle={1} valor={p.local ? 'Local' : undefined} ir alPulsar={() => router.push({ pathname: '/equipo/[id]/proyecto/[pid]', params: { id, pid: p.id } })} />
            ))}
          </Grupo>
        </Seccion>
      )}
      <View style={{ height: esp.e2 }} />
      <AgregarProyecto equipoId={id} visible={agregando} grupos={d?.grupos ?? []} alCerrar={() => setAgregando(false)} alAgregar={() => void datos.refetch()} />
    </Pantalla>
  );
}
