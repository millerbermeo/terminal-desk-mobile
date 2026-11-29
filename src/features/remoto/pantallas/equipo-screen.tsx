import { useQuery } from '@tanstack/react-query';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Alert, Button, ThemedText, ThemedView } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/services/api';

import { clienteRemoto, useRemoto, type EjecucionVista } from '../cliente';
import { PuntoEstado } from '../componentes/punto-estado';
import { useEquipo, useVivas } from '../hooks';
import { useVinculos } from '../vinculos-store';

type Proyecto = { id: string; nombre: string; carpeta: string };
type Conversacion = { id: string; titulo: string; proyectoId?: string; actualizada: string; turnos: number };

const fecha = (iso: string) => {
  const d = new Date(iso);
  return Date.now() - d.getTime() < 86_400_000 ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString();
};

const ACCESOS = [
  { ruta: '/equipo/[id]/proyectos', icono: '▦', titulo: 'Proyectos', detalle: 'Grupos y proyectos' },
  { ruta: '/equipo/[id]/servicios', icono: '⚡', titulo: 'Servicios', detalle: 'Arrancar y ver salida' },
  { ruta: '/equipo/[id]/terminales', icono: '>_', titulo: 'Terminales', detalle: 'Ver y escribir' },
  { ruta: '/equipo/[id]/tareas', icono: '☑', titulo: 'Tareas', detalle: 'Tablero' },
  { ruta: '/equipo/[id]/git', icono: '⎇', titulo: 'Git', detalle: 'Cambios y commits' },
  { ruta: '/equipo/[id]/herramientas', icono: '⋯', titulo: 'Todo', detalle: 'Cuenta, consumo, chat…' },
] as const;

/** Un escritorio: lo que está haciendo ahora el Asistente, sus proyectos y sus conversaciones. */
export function EquipoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { vinculado, enLinea, nombre } = useEquipo(id);
  const conectado = useRemoto((s) => s.conexion === 'conectado');
  const vivas = useVivas(id);
  const [proyecto, setProyecto] = useState<string | undefined>();
  const [desvinculando, setDesvinculando] = useState(false);
  const listo = !!vinculado && enLinea && conectado;

  // En vivo: solo de este escritorio mientras se mira.
  useEffect(() => {
    if (!listo) return;
    const soltar = clienteRemoto.suscribir(id);
    void clienteRemoto
      .pedir<EjecucionVista[]>(id, 'ejecuciones')
      .then((l) => clienteRemoto.sembrarEjecuciones(id, l))
      .catch(() => undefined);
    return soltar;
  }, [id, listo]);

  const proyectos = useQuery({ queryKey: ['remoto', id, 'proyectos'], queryFn: () => clienteRemoto.pedir<Proyecto[]>(id, 'proyectos'), enabled: listo });
  const conversaciones = useQuery({
    queryKey: ['remoto', id, 'conversaciones'],
    queryFn: () => clienteRemoto.pedir<Conversacion[]>(id, 'conversaciones', { limite: 60 }),
    enabled: listo,
  });
  // Al volver a esta pantalla (p. ej. desde un chat) se releen: puede haber conversaciones nuevas.
  const { refetch: releerConversaciones } = conversaciones;
  useFocusEffect(
    useCallback(() => {
      if (listo) void releerConversaciones();
    }, [listo, releerConversaciones]),
  );
  // Cuando termina una ejecución, su conversación cambió (o es nueva).
  const terminadas = vivas.filter((v) => v.turno.estado !== 'en_curso').length;
  useEffect(() => {
    if (listo && terminadas) {
      const t = setTimeout(() => void releerConversaciones(), 1500);
      return () => clearTimeout(t);
    }
  }, [terminadas, listo, releerConversaciones]);
  const nombres = useMemo(() => new Map((proyectos.data ?? []).map((p) => [p.id, p.nombre])), [proyectos.data]);
  const lista = (conversaciones.data ?? []).filter((c) => !proyecto || c.proyectoId === proyecto);
  const enCurso = vivas.filter((v) => v.turno.estado === 'en_curso');

  const abrirChat = (params: { sesionId?: string; proyectoId?: string; titulo?: string }) =>
    router.push({ pathname: '/equipo/[id]/chat', params: { id, ...params } });

  const desvincular = async () => {
    setDesvinculando(true);
    try {
      if (vinculado?.vinculoId) await api.delete(`/remoto/vinculos/${vinculado.vinculoId}`).catch(() => undefined);
      useVinculos.getState().olvidarEquipo(id);
      clienteRemoto.refrescarEquipos();
      router.back();
    } finally {
      setDesvinculando(false);
    }
  };

  return (
    <ThemedView style={styles.root}>
      <Stack.Screen options={{ title: nombre }} />
      <ScrollView
        contentContainerStyle={styles.contenido}
        refreshControl={
          <RefreshControl
            refreshing={conversaciones.isFetching && !conversaciones.isLoading}
            onRefresh={() => {
              void proyectos.refetch();
              void conversaciones.refetch();
            }}
          />
        }>
        <View style={styles.fila}>
          <PuntoEstado enLinea={enLinea} />
          <ThemedText type="small" themeColor="textSecondary">
            {enLinea ? 'Odesk Code abierto en este equipo' : 'Este equipo no tiene Odesk Code abierto (o está sin conexión)'}
          </ThemedText>
        </View>

        {!vinculado && (
          <Alert message="Este celular no está vinculado a este equipo." />
        )}

        {listo && (
          <>
            <View style={styles.accesos}>
              {ACCESOS.map((a) => (
                <Pressable
                  key={a.ruta}
                  style={styles.acceso}
                  onPress={() => router.push({ pathname: a.ruta, params: { id } })}
                  accessibilityRole="button"
                  testID={`ir-${a.ruta.split('/').pop()}`}>
                  {({ pressed }) => (
                    <ThemedView type="backgroundElement" style={[styles.accesoCaja, pressed && { opacity: 0.8 }]}>
                      <ThemedText style={styles.accesoIcono}>{a.icono}</ThemedText>
                      <ThemedText type="smallBold">{a.titulo}</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {a.detalle}
                      </ThemedText>
                    </ThemedView>
                  )}
                </Pressable>
              ))}
            </View>

            {enCurso.length > 0 && (
              <View style={styles.seccion}>
                <ThemedText type="smallBold">En curso</ThemedText>
                {enCurso.map((v) => (
                  <Pressable key={v.ejecucionId} onPress={() => abrirChat({ ...(v.sesionId ? { sesionId: v.sesionId } : {}), ...(v.proyectoId ? { proyectoId: v.proyectoId } : {}) })}>
                    <ThemedView type="backgroundElement" style={[styles.tarjeta, v.pendientes.length ? { borderColor: '#FF9F0A', borderWidth: 1.5 } : null]}>
                      <View style={styles.flex}>
                        <ThemedText type="smallBold" numberOfLines={1}>
                          {v.prompt || 'Asistente'}
                        </ThemedText>
                        <ThemedText type="small" themeColor="textSecondary">
                          {v.proyectoId ? nombres.get(v.proyectoId) ?? 'Proyecto' : 'Chat general'} · {v.origen === 'celular' ? 'desde el celular' : 'desde el PC'}
                          {v.pendientes.length ? ' · ⏳ espera tu aprobación' : ''}
                        </ThemedText>
                      </View>
                      <ThemedText style={{ color: Colors.primary }}>›</ThemedText>
                    </ThemedView>
                  </Pressable>
                ))}
              </View>
            )}

            <View style={styles.seccion}>
              <ThemedText type="smallBold">Proyectos</ThemedText>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {[{ id: '', nombre: 'Todos' }, ...(proyectos.data ?? [])].map((p) => {
                  const sel = (proyecto ?? '') === p.id;
                  return (
                    <Pressable
                      key={p.id || 'todos'}
                      onPress={() => setProyecto(p.id || undefined)}
                      style={[styles.chip, { borderColor: sel ? Colors.primary : theme.border, backgroundColor: sel ? Colors.primary : 'transparent' }]}
                      testID={`proyecto-${p.id || 'todos'}`}>
                      <ThemedText type="small" style={{ color: sel ? '#fff' : theme.text }}>
                        {p.nombre}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <Button
                title={proyecto ? `Nueva conversación en ${nombres.get(proyecto) ?? 'el proyecto'}` : 'Nueva conversación (chat general)'}
                onPress={() => abrirChat(proyecto ? { proyectoId: proyecto } : {})}
                testID="nueva-conversacion"
              />
            </View>

            <View style={styles.seccion}>
              <ThemedText type="smallBold">Conversaciones</ThemedText>
              {conversaciones.isLoading && <ThemedText themeColor="textSecondary">Cargando…</ThemedText>}
              {conversaciones.error && <Alert message={(conversaciones.error as Error).message} />}
              {!conversaciones.isLoading && lista.length === 0 && (
                <ThemedText type="small" themeColor="textSecondary">
                  No hay conversaciones todavía.
                </ThemedText>
              )}
              {lista.map((c) => (
                <Pressable key={c.id} onPress={() => abrirChat({ sesionId: c.id, ...(c.proyectoId ? { proyectoId: c.proyectoId } : {}), titulo: c.titulo })} testID={`conversacion-${c.id}`}>
                  {({ pressed }) => (
                    <ThemedView type="backgroundElement" style={[styles.tarjeta, pressed && { opacity: 0.8 }]}>
                      <View style={styles.flex}>
                        <ThemedText type="smallBold" numberOfLines={1}>
                          {c.titulo}
                        </ThemedText>
                        <ThemedText type="small" themeColor="textSecondary">
                          {c.proyectoId ? nombres.get(c.proyectoId) ?? 'Proyecto' : 'Chat general'} · {c.turnos} mensajes · {fecha(c.actualizada)}
                        </ThemedText>
                      </View>
                    </ThemedView>
                  )}
                </Pressable>
              ))}
            </View>
          </>
        )}

        {vinculado && (
          <Button title="Desvincular este equipo" variant="ghost" onPress={() => void desvincular()} loading={desvinculando} style={styles.desvincular} />
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  contenido: { padding: Spacing.four, gap: Spacing.four, width: '100%', maxWidth: 720, alignSelf: 'center' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  seccion: { gap: Spacing.two },
  tarjeta: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderRadius: 14 },
  chips: { gap: Spacing.two, paddingVertical: Spacing.one },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  desvincular: { marginTop: Spacing.four },
  accesos: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  acceso: { width: '31.5%', flexGrow: 1 },
  accesoCaja: { borderRadius: 14, padding: Spacing.three, gap: 2, minHeight: 104 },
  accesoIcono: { fontSize: 20, lineHeight: 26 },
});
