import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, View } from 'react-native';

import { Aviso, Boton, BotonIcono, Campo, Chip, colores, esp, Esqueletos, Fila, Grupo, Hoja, HojaAcciones, Pantalla, Pildoras, Pulsable, radio, Seccion, Segmentado, Texto, Vacio, type AccionHoja } from '@/diseno';
import { categoriaDe, NOMBRE_RESPONSABLE, PRIORIDADES, type EstadoTarea, type Prioridad, type Tarea } from '@/escritorio/tareas';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { useProyectos } from '../componentes/selector-proyecto';
import { notificar, pedirTexto } from '../contrasena-store';
import { mensajeError } from '../herramientas';
import { useAhora, useEquipoListo } from '../hooks';
import { operar, useAlCambiarModulo, useModulo } from '../modulos';

export const COLOR_PRIORIDAD: Record<Prioridad, string> = { urgente: colores.error, alta: colores.aviso, media: colores.acento, baja: colores.textoTenue };
export const NOMBRE_PRIORIDAD: Record<Prioridad, string> = { urgente: 'Urgente', alta: 'Alta', media: 'Media', baja: 'Baja' };
export const COLOR_TARJETA: Record<string, string> = { rojo: '#f87171', naranja: '#fb923c', amarillo: '#fbbf24', verde: '#34d399', azul: '#60a5fa', morado: '#a78bfa', rosa: '#f472b6', gris: '#9ca3af' };
const ANCHO_COLUMNA = Math.min(Dimensions.get('window').width * 0.82, 340);
const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Si un cambio de estado necesita un motivo (bloquear, descartar, reabrir): el tablero lo pide y se reintenta con él. */
export async function cambiarEstado(equipoId: string, t: Tarea, e: EstadoTarea): Promise<boolean> {
  try {
    await operar(equipoId, 'tareas', 'estado', { tarea: t.id, estado: e.id });
    notificar(`#${t.numero} → ${e.nombre}`);
    return true;
  } catch (err) {
    const m = mensajeError(err) ?? '';
    if (!/motivo|indica por qu/i.test(m)) {
      if (m) notificar(m, 'error');
      return false;
    }
    const motivo = await pedirTexto({ titulo: `Mover a «${e.nombre}»`, etiqueta: 'Motivo', placeholder: 'Por qué cambia', aceptar: 'Mover' });
    if (!motivo) return false;
    try {
      await operar(equipoId, 'tareas', 'estado', { tarea: t.id, estado: e.id, motivo });
      notificar(`#${t.numero} → ${e.nombre}`);
      return true;
    } catch (e2) {
      const m2 = mensajeError(e2);
      if (m2) notificar(m2, 'error');
      return false;
    }
  }
}

function TarjetaTarea({ t, nombreProyecto, alPulsar, alMantener }: { t: Tarea; nombreProyecto?: string; alPulsar: () => void; alMantener: () => void }) {
  const ahora = useAhora(60_000);
  const hechos = t.criterios.filter((c) => c.hecho).length + t.checklist.filter((c) => c.hecho).length;
  const total = t.criterios.length + t.checklist.length;
  const vencida = t.vence && t.vence < ahora;
  return (
    <Pulsable onPress={alPulsar} onLongPress={alMantener} style={estilos.tarjeta} testID={`tarea-${t.numero}`}>
      <View style={[estilos.prioridad, { backgroundColor: t.color ? COLOR_TARJETA[t.color] : COLOR_PRIORIDAD[t.prioridad] }]} />
      <View style={estilos.flex}>
        <Texto v="pie" peso="medio" numberOfLines={3}>
          <Texto v="pie" tono="tenue">{`#${t.numero} `}</Texto>
          {t.titulo}
        </Texto>
        <View style={estilos.meta}>
          <Texto v="nota" color={COLOR_PRIORIDAD[t.prioridad]}>
            {NOMBRE_PRIORIDAD[t.prioridad]}
          </Texto>
          {!!nombreProyecto && (
            <Texto v="nota" tono="tenue" numberOfLines={1}>
              · {nombreProyecto}
            </Texto>
          )}
          {!!t.responsable && (
            <Texto v="nota" tono="tenue">
              · {NOMBRE_RESPONSABLE[t.responsable]}
            </Texto>
          )}
          {total > 0 && (
            <Texto v="nota" tono={hechos === total ? 'ok' : 'tenue'}>
              · {hechos}/{total}
            </Texto>
          )}
          {!!t.vence && (
            <Texto v="nota" tono={vencida ? 'error' : 'tenue'}>
              · vence {new Date(t.vence).toLocaleDateString([], { day: 'numeric', month: 'short' })}
            </Texto>
          )}
        </View>
        {!!t.etiquetas.length && (
          <Texto v="nota" tono="claro" numberOfLines={1}>
            {t.etiquetas.map((e) => `#${e}`).join(' ')}
          </Texto>
        )}
      </View>
    </Pulsable>
  );
}

/** Tablero de tareas del PC: columnas por estado (deslizables) o lista, filtros, nueva tarea y cambio de estado. */
export function TareasScreen() {
  const { id, proyecto: inicial } = useLocalSearchParams<{ id: string; proyecto?: string }>();
  const { listo } = useEquipoListo(id);
  const proyectos = useProyectos(id, listo);
  const [proyecto, setProyecto] = useState(inicial ?? '');
  const [vista, setVista] = useState<'tablero' | 'lista'>('tablero');
  const [buscar, setBuscar] = useState('');
  const [prioridad, setPrioridad] = useState<Prioridad | ''>('');
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [nueva, setNueva] = useState(false);
  const estados = useModulo<EstadoTarea[]>(id, 'tareas', 'estados', {}, { activo: listo });
  const tareas = useModulo<Tarea[]>(id, 'tareas', 'listar', proyecto === '__sin__' ? { sinProyecto: true } : proyecto ? { proyectoId: proyecto } : {}, { activo: listo, cada: 15_000, mantener: true });
  useAlCambiarModulo(id, 'tareas');

  const ests = useMemo(() => (Array.isArray(estados.data) ? estados.data : []), [estados.data]);
  const lista = useMemo(() => {
    const q = sinAcentos(buscar.trim());
    return (Array.isArray(tareas.data) ? tareas.data : []).filter((t) => (!prioridad || t.prioridad === prioridad) && (!q || sinAcentos(`#${t.numero} ${t.titulo} ${t.etiquetas.join(' ')}`).includes(q)));
  }, [tareas.data, buscar, prioridad]);
  const columnas = useMemo(() => ests.map((e) => ({ estado: e, tareas: lista.filter((t) => t.estado === e.id).sort((a, b) => a.orden - b.orden) })), [ests, lista]);
  const nombreProyecto = (pid?: string) => proyectos.find((p) => p.id === pid)?.nombre;
  const abrir = (t: Tarea) => router.push({ pathname: '/equipo/[id]/tarea', params: { id, tarea: t.id } });
  const mover = (t: Tarea) =>
    setHoja({
      titulo: `Mover #${t.numero} a…`,
      acciones: ests.map((e) => ({ titulo: e.nombre, detalle: categoriaDe(ests, e.id) === 'hecha' ? 'Exige criterios, subtareas y dependencias hechos' : undefined, activa: e.id === t.estado, alPulsar: () => void cambiarEstado(id, t, e).then(() => void tareas.refetch()) })),
    });

  return (
    <Pantalla
      titulo="Tareas"
      subtitulo={`${lista.length} ${lista.length === 1 ? 'tarea' : 'tareas'}`}
      acciones={<BotonIcono icono="mas" etiqueta="Nueva tarea" onPress={() => setNueva(true)} disabled={!listo} testID="tarea-nueva" />}
      refrescando={tareas.isRefetching}
      alRefrescar={() => void tareas.refetch()}>
      <View style={estilos.cabeza}>
        <AvisoEquipo id={id} />
        <View style={{ gap: esp.e3 }}>
          <Segmentado
            opciones={[
              { valor: 'tablero', etiqueta: 'Tablero' },
              { valor: 'lista', etiqueta: 'Lista' },
            ]}
            valor={vista}
            alCambiar={setVista}
          />
          <Campo icono="buscar" placeholder="Buscar por número, título o etiqueta" value={buscar} onChangeText={setBuscar} autoCorrect={false} />
          <Pildoras opciones={[{ valor: '', etiqueta: 'Todas' }, { valor: '__sin__', etiqueta: 'Sin proyecto' }, ...proyectos.map((p) => ({ valor: p.id, etiqueta: p.nombre }))]} valor={proyecto} alCambiar={setProyecto} />
          <Pildoras opciones={[{ valor: '' as const, etiqueta: 'Cualquier prioridad' }, ...PRIORIDADES.map((p) => ({ valor: p, etiqueta: NOMBRE_PRIORIDAD[p] }))]} valor={prioridad} alCambiar={setPrioridad} />
          {!!tareas.error && <Aviso texto={mensajeError(tareas.error) ?? 'Error'} />}
        </View>
      </View>

      {tareas.isLoading && listo ? (
        <Esqueletos n={5} alto={70} />
      ) : !lista.length ? (
        <Vacio icono="tareas" titulo={buscar || prioridad ? 'Nada coincide' : 'Sin tareas'} texto="Crea una o pídesela al Asistente: el tablero lo comparten tú y la IA." accion="Nueva tarea" alAccion={() => setNueva(true)} />
      ) : vista === 'tablero' ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={ANCHO_COLUMNA + esp.e3} decelerationRate="fast" style={estilos.tablero} contentContainerStyle={estilos.columnas}>
          {columnas.map(({ estado, tareas: ts }) => (
            <View key={estado.id} style={[estilos.columna, { width: ANCHO_COLUMNA }]}>
              <View style={estilos.cabColumna}>
                <Texto v="micro" tono="tenue" style={estilos.flex}>
                  {estado.nombre}
                </Texto>
                <Chip texto={String(ts.length)} />
              </View>
              {ts.map((t) => (
                <TarjetaTarea key={t.id} t={t} nombreProyecto={proyecto ? undefined : nombreProyecto(t.proyectoId)} alPulsar={() => abrir(t)} alMantener={() => mover(t)} />
              ))}
              {!ts.length && (
                <Texto v="nota" tono="tenue" centro style={{ paddingVertical: esp.e4 }}>
                  Vacía
                </Texto>
              )}
            </View>
          ))}
        </ScrollView>
      ) : (
        columnas
          .filter((c) => c.tareas.length)
          .map(({ estado, tareas: ts }) => (
            <Seccion key={estado.id} titulo={`${estado.nombre} · ${ts.length}`}>
              <Grupo>
                {ts.map((t) => (
                  <Fila
                    key={t.id}
                    titulo={`#${t.numero} ${t.titulo}`}
                    detalle={[NOMBRE_PRIORIDAD[t.prioridad], proyecto ? '' : nombreProyecto(t.proyectoId), t.hito].filter(Boolean).join(' · ')}
                    derecha={<View style={[estilos.puntoPrio, { backgroundColor: COLOR_PRIORIDAD[t.prioridad] }]} />}
                    ir
                    alPulsar={() => abrir(t)}
                    alMantener={() => mover(t)}
                  />
                ))}
              </Grupo>
            </Seccion>
          ))
      )}
      <Texto v="nota" tono="tenue" centro>
        Mantén pulsada una tarea para moverla de estado.
      </Texto>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <NuevaTarea equipoId={id} visible={nueva} proyectos={proyectos} proyectoInicial={proyecto && proyecto !== '__sin__' ? proyecto : undefined} alCerrar={() => setNueva(false)} alCrear={(t) => (void tareas.refetch(), abrir(t))} />
    </Pantalla>
  );
}

/** Crear una tarea: título, descripción, prioridad, proyecto y criterios de aceptación (uno por línea). */
function NuevaTarea({ equipoId, visible, proyectos, proyectoInicial, alCerrar, alCrear }: { equipoId: string; visible: boolean; proyectos: { id: string; nombre: string }[]; proyectoInicial?: string; alCerrar: () => void; alCrear: (t: Tarea) => void }) {
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [prioridad, setPrioridad] = useState<Prioridad>('media');
  const [proyecto, setProyecto] = useState(proyectoInicial ?? '');
  const [criterios, setCriterios] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const crear = async () => {
    setError('');
    setOcupado(true);
    try {
      const t = await operar<Tarea>(equipoId, 'tareas', 'crear', {
        titulo: titulo.trim(),
        ...(descripcion.trim() ? { descripcion: descripcion.trim() } : {}),
        prioridad,
        ...(proyecto ? { proyectoId: proyecto } : {}),
        ...(criterios.trim() ? { criterios: criterios.split('\n').map((c) => c.trim()).filter(Boolean) } : {}),
      });
      notificar(`Tarea #${t.numero} creada.`);
      setTitulo('');
      setDescripcion('');
      setCriterios('');
      alCerrar();
      alCrear(t);
    } catch (e) {
      const m = mensajeError(e);
      if (m) setError(m);
    } finally {
      setOcupado(false);
    }
  };
  return (
    <Hoja visible={visible} alCerrar={alCerrar} titulo="Nueva tarea">
      <Campo etiqueta="Título" value={titulo} onChangeText={setTitulo} placeholder="Qué hay que hacer" autoFocus testID="tarea-titulo" />
      <Campo etiqueta="Descripción (opcional)" value={descripcion} onChangeText={setDescripcion} multiline style={{ minHeight: 80 }} />
      <Texto v="pie" peso="medio" tono="suave">
        Prioridad
      </Texto>
      <Segmentado opciones={PRIORIDADES.map((p) => ({ valor: p, etiqueta: NOMBRE_PRIORIDAD[p] }))} valor={prioridad} alCambiar={setPrioridad} />
      <Texto v="pie" peso="medio" tono="suave">
        Proyecto
      </Texto>
      <Pildoras opciones={[{ valor: '', etiqueta: 'Sin proyecto' }, ...proyectos.map((p) => ({ valor: p.id, etiqueta: p.nombre }))]} valor={proyecto} alCambiar={setProyecto} />
      <Campo etiqueta="Criterios de aceptación (uno por línea)" value={criterios} onChangeText={setCriterios} multiline style={{ minHeight: 80 }} ayuda="La tarea no se puede terminar mientras falte alguno." />
      {!!error && <Aviso texto={error} />}
      <Boton titulo="Crear tarea" variante="primario" onPress={() => void crear()} cargando={ocupado} disabled={!titulo.trim()} testID="tarea-crear" />
    </Hoja>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  cabeza: { gap: esp.e4 },
  // el tablero llega de borde a borde (sale del margen de la página) y sus columnas empiezan alineadas con el resto
  tablero: { marginHorizontal: -esp.e4 },
  columnas: { gap: esp.e3, paddingHorizontal: esp.e4, alignItems: 'flex-start' },
  columna: { gap: esp.e2, backgroundColor: colores.sutil, borderRadius: radio.lg, padding: esp.e2, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.bordeTenue },
  cabColumna: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: esp.e2, paddingVertical: 6 },
  tarjeta: { flexDirection: 'row', gap: esp.e3, padding: esp.e3, borderRadius: radio.base, backgroundColor: colores.elevado, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.borde },
  prioridad: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  puntoPrio: { width: 8, height: 8, borderRadius: 4 },
});
