import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Alert, Button, ThemedText, ThemedView } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';

import { pedirTexto } from '../contrasena-store';
import { AvisoEquipo } from '../componentes/aviso-equipo';
import { HojaAcciones, type AccionHoja } from '../componentes/hoja-acciones';
import { SelectorProyecto, useProyectos } from '../componentes/selector-proyecto';
import { VisorTexto } from '../componentes/visor-texto';
import { herramienta, mensajeError, useAccion, useHerramienta } from '../herramientas';
import { useEquipoListo } from '../hooks';

type Estado = { id: string; nombre: string; categoria: string };
type Tarea = { numero: number; titulo: string; estado: string; categoria?: string; prioridad: string; proyecto_id?: string; responsable?: unknown; hito?: string };

const PRIORIDAD: Record<string, string> = { urgente: '#FF453A', alta: '#FF9F0A', media: '#8E8E93', baja: '#636366' };

/** Tablero de tareas del PC: por estado, crear, mover de estado, comentar y ver el detalle. */
export function TareasScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const proyectos = useProyectos(id, listo);
  const [proyecto, setProyecto] = useState<string>();
  const estados = useHerramienta<Estado[]>(id, 'estados_tareas', {}, { activo: listo });
  const tareas = useHerramienta<{ total: number; tareas: Tarea[] }>(id, 'listar_tareas', { ...(proyecto ? { proyecto_id: proyecto } : { todos_los_proyectos: true }), limite: 200 }, { activo: listo, cada: 15_000 });
  const accion = useAccion(id);
  const [aviso, setAviso] = useState<{ texto: string; tono: 'error' | 'info' }>();
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [visor, setVisor] = useState<{ titulo: string; texto: string }>();

  const lista = useMemo(() => (typeof tareas.data === 'object' ? tareas.data.tareas : []), [tareas.data]);
  const ests = useMemo(() => (Array.isArray(estados.data) ? estados.data : []), [estados.data]);
  const columnas = useMemo(() => {
    const orden = ests.length ? ests : [...new Set(lista.map((t) => t.estado))].map((e) => ({ id: e, nombre: e, categoria: '' }));
    return orden.map((e) => ({ estado: e, tareas: lista.filter((t) => t.estado === e.id) })).filter((c) => c.tareas.length);
  }, [ests, lista]);
  const nombreProyecto = (pid?: string) => proyectos.find((p) => p.id === pid)?.nombre;

  const hacer = async (nombre: string, args: Record<string, unknown>, exito: string) => {
    setAviso(undefined);
    try {
      await accion.mutateAsync({ nombre, args });
      setAviso({ texto: exito, tono: 'info' });
      return true;
    } catch (e) {
      const m = mensajeError(e);
      if (m) setAviso({ texto: m, tono: 'error' });
      return false;
    }
  };

  /** Al bloquear, descartar o reabrir el tablero exige un motivo: se pide y se reintenta. */
  const cambiarEstado = async (t: Tarea, e: Estado) => {
    setAviso(undefined);
    try {
      await accion.mutateAsync({ nombre: 'cambiar_estado_tarea', args: { tarea: `#${t.numero}`, estado: e.id } });
      setAviso({ texto: `#${t.numero} → ${e.nombre}`, tono: 'info' });
    } catch (err) {
      const m = mensajeError(err) ?? '';
      if (!/^Indica por qué|motivo/i.test(m)) return m && setAviso({ texto: m, tono: 'error' });
      const motivo = await pedirTexto({ titulo: `Mover a «${e.nombre}»`, etiqueta: 'Motivo', placeholder: 'Por qué cambia', aceptar: 'Mover' });
      if (motivo) await hacer('cambiar_estado_tarea', { tarea: `#${t.numero}`, estado: e.id, motivo }, `#${t.numero} → ${e.nombre}`);
    }
  };

  const nueva = async () => {
    const titulo = await pedirTexto({ titulo: 'Nueva tarea', etiqueta: 'Título', placeholder: 'Qué hay que hacer', aceptar: 'Crear' });
    if (titulo) await hacer('crear_tarea', { titulo, ...(proyecto ? { proyecto_id: proyecto } : {}) }, `Tarea «${titulo}» creada.`);
  };

  const accionesTarea = (t: Tarea): AccionHoja[] => [
    {
      titulo: 'Ver detalle',
      alPulsar: async () => {
        try {
          const r = await herramienta<Record<string, unknown>>(id, 'obtener_tarea', { tarea: `#${t.numero}` });
          const d = typeof r === 'object' ? r : {};
          const texto = [
            `#${t.numero} ${t.titulo}`,
            `Estado: ${t.estado} · Prioridad: ${t.prioridad}`,
            d.descripcion ? `\n${String(d.descripcion)}` : '',
            Array.isArray(d.criterios) && d.criterios.length ? `\nCriterios:\n${d.criterios.map((c: { texto?: string; hecho?: boolean }) => `${c.hecho ? '☑' : '☐'} ${c.texto ?? ''}`).join('\n')}` : '',
            Array.isArray(d.subtareas) && d.subtareas.length ? `\nSubtareas:\n${d.subtareas.map((c: { texto?: string; hecho?: boolean }) => `${c.hecho ? '☑' : '☐'} ${c.texto ?? ''}`).join('\n')}` : '',
            Array.isArray(d.comentarios) && d.comentarios.length ? `\nComentarios:\n${d.comentarios.map((c: { texto?: string; autor?: string }) => `— ${c.autor ?? ''}: ${c.texto ?? ''}`).join('\n')}` : '',
          ].filter(Boolean).join('\n');
          setVisor({ titulo: `#${t.numero}`, texto: typeof r === 'string' ? r : texto });
        } catch (e) {
          const m = mensajeError(e);
          if (m) setAviso({ texto: m, tono: 'error' });
        }
      },
    },
    { titulo: 'Cambiar estado', alPulsar: () => setHoja({ titulo: `Mover #${t.numero} a…`, acciones: ests.filter((e) => e.id !== t.estado).map((e) => ({ titulo: e.nombre, alPulsar: () => void cambiarEstado(t, e) })) }) },
    {
      titulo: 'Comentar',
      alPulsar: async () => {
        const texto = await pedirTexto({ titulo: `Comentar #${t.numero}`, etiqueta: 'Comentario', aceptar: 'Comentar' });
        if (texto) await hacer('comentar_tarea', { tarea: `#${t.numero}`, texto }, 'Comentario añadido.');
      },
    },
  ];

  return (
    <ThemedView style={styles.root}>
      <Stack.Screen options={{ title: 'Tareas' }} />
      <ScrollView contentContainerStyle={styles.contenido} refreshControl={<RefreshControl refreshing={false} onRefresh={() => void tareas.refetch()} />}>
        <AvisoEquipo id={id} />
        <SelectorProyecto proyectos={proyectos} valor={proyecto} alCambiar={setProyecto} todos />
        {!!aviso && <Alert message={aviso.texto} tone={aviso.tono} />}
        {tareas.error && <Alert message={mensajeError(tareas.error) ?? 'Error'} />}
        <Button title="+ Tarea" onPress={() => void nueva()} disabled={!listo} testID="tarea-nueva" />
        {tareas.isLoading && listo && <ThemedText themeColor="textSecondary">Cargando…</ThemedText>}
        {!tareas.isLoading && listo && !lista.length && <ThemedText themeColor="textSecondary">No hay tareas{proyecto ? ' en este proyecto' : ''}.</ThemedText>}
        {columnas.map(({ estado, tareas: ts }) => (
          <View key={estado.id} style={styles.seccion}>
            <ThemedText type="smallBold">
              {estado.nombre}
              <ThemedText type="small" themeColor="textSecondary">{`  ${ts.length}`}</ThemedText>
            </ThemedText>
            {ts.map((t) => (
              <Pressable key={t.numero} onPress={() => setHoja({ titulo: `#${t.numero} ${t.titulo}`, acciones: accionesTarea(t) })} testID={`tarea-${t.numero}`}>
                {({ pressed }) => (
                  <ThemedView type="backgroundElement" style={[styles.tarjeta, pressed && { opacity: 0.8 }]}>
                    <View style={[styles.prioridad, { backgroundColor: PRIORIDAD[t.prioridad] ?? '#8E8E93' }]} />
                    <View style={styles.flex}>
                      <ThemedText type="smallBold" numberOfLines={2}>
                        <ThemedText type="small" themeColor="textSecondary">{`#${t.numero} `}</ThemedText>
                        {t.titulo}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                        {[t.prioridad, !proyecto && nombreProyecto(t.proyecto_id), t.hito].filter(Boolean).join(' · ')}
                      </ThemedText>
                    </View>
                    <ThemedText style={{ color: Colors.primary }}>•••</ThemedText>
                  </ThemedView>
                )}
              </Pressable>
            ))}
          </View>
        ))}
      </ScrollView>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <VisorTexto titulo={visor?.titulo ?? ''} texto={visor?.texto} alCerrar={() => setVisor(undefined)} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  contenido: { padding: Spacing.four, gap: Spacing.three, width: '100%', maxWidth: 720, alignSelf: 'center' },
  seccion: { gap: Spacing.two },
  tarjeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: 14 },
  prioridad: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
});
