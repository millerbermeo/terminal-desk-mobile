import { useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert as AlertaNativa, FlatList, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert, Button, ThemedText, ThemedView } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { elegirArchivos, elegirFotos, MAX_ADJUNTOS, subirAdjunto, tomarFoto, type AdjuntoSubido, type ArchivoLocal } from '../adjuntos';
import { clienteRemoto, ErrorRemoto, useRemoto, type EjecucionVista } from '../cliente';
import { Aprobacion } from '../componentes/aprobacion';
import { HojaAcciones, type AccionHoja } from '../componentes/hoja-acciones';
import { TurnoVista, type AccionTurno } from '../componentes/turno-vista';
import { herramienta, mensajeError, pedirMetodo } from '../herramientas';
import { useEquipo, useVivas } from '../hooks';
import type { TurnoRemoto } from '../turnos';

type Transcripcion = { id: string; titulo: string; proyectoId?: string; turnos: TurnoRemoto[]; viva?: EjecucionVista };
type Item = { clave: string; turno: TurnoRemoto };
type Opciones = {
  modelos: { id: string; nombre?: string }[];
  ajustes: { modelo: string | null; autonomia: string; esfuerzo: string };
  comandos: { nombre: string; descripcion: string; uso?: string }[];
};
type Pendiente = { clave: string; archivo: ArchivoLocal; progreso: number; adjunto?: AdjuntoSubido; error?: string };

const AUTONOMIAS: Record<string, { etiqueta: string; detalle: string }> = {
  preguntar: { etiqueta: 'Preguntar', detalle: 'Pide permiso antes de editar o ejecutar' },
  ediciones: { etiqueta: 'Ediciones', detalle: 'Edita archivos solo; pregunta antes de ejecutar' },
  autonomo: { etiqueta: 'Autónomo', detalle: 'Edita y ejecuta sin preguntar (salvo lo catastrófico)' },
};
const ESFUERZOS: Record<string, string> = { auto: 'Auto', low: 'Bajo', medium: 'Medio', high: 'Alto', xhigh: 'Muy alto', max: 'Máximo' };
const nombreModelo = (id: string | null, modelos: Opciones['modelos']) =>
  id === null ? 'Modelo por defecto' : id === 'auto' ? 'Auto (router)' : (modelos.find((m) => m.id === id)?.nombre ?? id.replace(/^claude-/, ''));

/** Chat con el Asistente de un escritorio: lo mismo que el Asistente del PC (ajustes, adjuntos, comandos «/», preguntar ahora, deshacer…). */
export function ChatScreen() {
  const params = useLocalSearchParams<{ id: string; sesionId?: string; proyectoId?: string; grupoId?: string; titulo?: string }>();
  const id = params.id;
  const theme = useTheme();
  const [sesionId, setSesionId] = useState(params.sesionId || undefined);
  const proyectoId = params.proyectoId || undefined;
  const grupoId = proyectoId ? undefined : params.grupoId || undefined;
  const { enLinea, nombre, vinculado } = useEquipo(id);
  const conectado = useRemoto((s) => s.conexion === 'conectado');
  const listo = !!vinculado && enLinea && conectado;
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState<false | 'enviar' | 'lateral'>(false);
  const [error, setError] = useState('');
  const [pendientes, setPendientes] = useState<Pendiente[]>([]);
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [modoFlujo, setModoFlujo] = useState(false);
  const lista = useRef<FlatList<Item>>(null);

  useEffect(() => {
    if (!listo) return;
    return clienteRemoto.suscribir(id);
  }, [id, listo]);

  const opciones = useQuery({
    queryKey: ['remoto', id, 'opciones', proyectoId ?? 'global'],
    queryFn: () => clienteRemoto.pedir<Opciones>(id, 'opciones', proyectoId ? { proyectoId } : {}),
    enabled: listo,
  });

  const transcripcion = useQuery({
    queryKey: ['remoto', id, 'transcripcion', sesionId],
    queryFn: async () => {
      try {
        const t = await clienteRemoto.pedir<Transcripcion>(id, 'transcripcion', { sesionId });
        if (t.viva) clienteRemoto.sembrarEjecuciones(id, [t.viva]);
        return t;
      } catch (e) {
        // Una conversación recién empezada aún no está guardada (se guarda al terminar el turno): se muestra vacía.
        if (e instanceof ErrorRemoto && e.codigo === 'no-encontrado') return { id: sesionId ?? '', titulo: '', turnos: [] } as Transcripcion;
        throw e;
      }
    },
    enabled: listo && !!sesionId,
  });

  const vivas = useVivas(id, sesionId ?? '__ninguna__');
  const enCurso = vivas.filter((v) => v.turno.estado === 'en_curso');
  const solicitudes = vivas.flatMap((v) => v.pendientes);

  // Al terminar una ejecución, la transcripción guardada la sustituye; pero solo cuando de verdad ya la contiene (la interfaz del
  // PC guarda sus turnos un poco después): mientras tanto se sigue viendo el turno en vivo.
  const terminadas = vivas.filter((v) => v.turno.estado !== 'en_curso');
  const claveTerminadas = terminadas.map((v) => v.ejecucionId).join(',');
  useEffect(() => {
    if (!claveTerminadas) return;
    let vivo = true;
    let intento = 0;
    const revisar = async () => {
      const r = await transcripcion.refetch();
      if (!vivo) return;
      const guardados = r.data?.turnos ?? [];
      for (const v of terminadas) {
        if (guardados.some((g) => g.prompt === v.turno.prompt && g.estado !== 'en_curso')) clienteRemoto.olvidarEjecucion(id, v.ejecucionId);
      }
      if (++intento < 6 && terminadas.some((v) => !guardados.some((g) => g.prompt === v.turno.prompt))) t = setTimeout(revisar, 1500);
    };
    let t = setTimeout(revisar, 500);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claveTerminadas, id]);

  const items = useMemo<Item[]>(() => {
    const guardados = (transcripcion.data?.turnos ?? []).map((t, i) => ({ clave: `g${i}`, turno: t }));
    const vivos = vivas.map((v) => ({ clave: v.ejecucionId, turno: v.turno }));
    return [...guardados, ...vivos];
  }, [transcripcion.data, vivas]);

  useEffect(() => {
    const t = setTimeout(() => lista.current?.scrollToEnd({ animated: true }), 80);
    return () => clearTimeout(t);
  }, [items]);

  // --- Adjuntos ---
  const subiendo = pendientes.some((p) => !p.adjunto && !p.error);
  const adjuntar = async (elegir: () => Promise<ArchivoLocal[]>) => {
    setError('');
    let elegidos: ArchivoLocal[];
    try {
      elegidos = (await elegir()).slice(0, MAX_ADJUNTOS - pendientes.length);
    } catch (e) {
      return setError(mensajeError(e) ?? '');
    }
    for (const archivo of elegidos) {
      const clave = `${Date.now()}-${Math.random()}`;
      setPendientes((l) => [...l, { clave, archivo, progreso: 0 }]);
      const cambiar = (c: Partial<Pendiente>) => setPendientes((l) => l.map((p) => (p.clave === clave ? { ...p, ...c } : p)));
      try {
        const adjunto = await subirAdjunto(id, archivo, (progreso) => cambiar({ progreso }));
        cambiar({ adjunto, progreso: 1 });
      } catch (e) {
        cambiar({ error: mensajeError(e) ?? 'No se pudo subir' });
      }
    }
  };
  const menuAdjuntar = () =>
    setHoja({
      titulo: `Adjuntar (máx. ${MAX_ADJUNTOS})`,
      acciones: [
        { titulo: 'Fotos de la galería', alPulsar: () => void adjuntar(elegirFotos) },
        { titulo: 'Tomar una foto', alPulsar: () => void adjuntar(tomarFoto) },
        { titulo: 'Archivo (PDF, texto, código…)', alPulsar: () => void adjuntar(elegirArchivos) },
      ],
    });

  // --- Enviar, preguntar ahora, detener ---
  const listos = pendientes.filter((p) => p.adjunto).map((p) => p.adjunto!.id);
  const mandar = async (prompt: string, extra: { modo?: 'flujo'; adjuntos?: string[] } = {}) => {
    const r = await clienteRemoto.pedir<{ ejecucionId: string; sesionId: string }>(id, 'enviar', {
      prompt,
      ...(proyectoId ? { proyectoId } : {}),
      ...(grupoId ? { grupoId } : {}),
      ...(sesionId ? { sesionId } : {}),
      ...extra,
    });
    clienteRemoto.anotarEjecucion(id, { ...r, prompt: prompt || 'Revisa los archivos adjuntos.', ...(proyectoId ? { proyectoId } : {}) });
    if (!sesionId && r.sesionId) {
      setSesionId(r.sesionId);
      router.setParams({ sesionId: r.sesionId });
    }
  };

  const enviar = async () => {
    const prompt = texto.trim();
    if ((!prompt && !listos.length) || enviando || subiendo) return;
    setEnviando('enviar');
    setError('');
    try {
      await mandar(prompt, { ...(modoFlujo && proyectoId && !prompt.startsWith('/') ? { modo: 'flujo' as const } : {}), ...(listos.length ? { adjuntos: listos } : {}) });
      setTexto('');
      setPendientes([]);
    } catch (e) {
      setError(mensajeError(e) ?? 'No se pudo enviar.');
    } finally {
      setEnviando(false);
    }
  };

  const preguntarAhora = async () => {
    const prompt = texto.trim();
    const viva = enCurso[0];
    if (!prompt || !viva || enviando) return;
    setEnviando('lateral');
    setError('');
    try {
      const r = await clienteRemoto.pedir<{ ejecucionId: string; sesionId: string }>(id, 'lateral', { ejecucionId: viva.ejecucionId, prompt, ...(listos.length ? { adjuntos: listos } : {}) });
      clienteRemoto.anotarEjecucion(id, { ...r, sesionId: sesionId ?? r.sesionId, prompt });
      setTexto('');
      setPendientes([]);
    } catch (e) {
      setError(mensajeError(e) ?? 'No se pudo preguntar.');
    } finally {
      setEnviando(false);
    }
  };

  const detener = async () => {
    for (const v of enCurso) await clienteRemoto.pedir(id, 'cancelar', { ejecucionId: v.ejecucionId }).catch((e: Error) => setError(e.message));
  };

  // --- Acciones de un turno ---
  const alAccion = useCallback(
    async (accion: AccionTurno, turno: TurnoRemoto, mensaje?: string) => {
      setError('');
      if (accion === 'sugerencia' && mensaje) {
        try {
          await mandar(mensaje);
        } catch (e) {
          setError(mensajeError(e) ?? 'No se pudo enviar.');
        }
        return;
      }
      if (accion === 'copiar') {
        const respuesta = turno.bloques.flatMap((b) => (b.t === 'texto' ? [b.texto] : [])).join('\n\n');
        await Clipboard.setStringAsync(respuesta);
        return;
      }
      if (accion === 'reenviar') {
        try {
          await mandar(turno.prompt);
        } catch (e) {
          setError(mensajeError(e) ?? 'No se pudo enviar.');
        }
        return;
      }
      if (!sesionId || !turno.mensajeId) return;
      try {
        const vista = await clienteRemoto.pedir<{ puede: boolean; archivos: string[]; error?: string }>(id, 'deshacer', { sesionId, mensajeId: turno.mensajeId });
        if (!vista.puede || !vista.archivos.length) return setError(vista.error ?? 'No hay cambios de archivos que deshacer en ese mensaje.');
        const ok = await new Promise<boolean>((r) =>
          AlertaNativa.alert(
            'Deshacer cambios',
            `Volverán a como estaban antes de ese mensaje:\n\n${vista.archivos.slice(0, 15).join('\n')}${vista.archivos.length > 15 ? `\n… y ${vista.archivos.length - 15} más` : ''}\n\nLo que hizo con comandos (Bash) no se deshace.`,
            [
              { text: 'Cancelar', style: 'cancel', onPress: () => r(false) },
              { text: 'Deshacer', style: 'destructive', onPress: () => r(true) },
            ],
            { cancelable: true, onDismiss: () => r(false) },
          ),
        );
        if (!ok) return;
        const hecho = await pedirMetodo<{ puede: boolean; archivos: string[]; error?: string }>(id, 'deshacer', { sesionId, mensajeId: turno.mensajeId, confirmar: true }, 60_000);
        if (hecho.error) setError(hecho.error);
        else AlertaNativa.alert('Cambios deshechos', `${hecho.archivos.length} archivo(s) devueltos a como estaban.`);
      } catch (e) {
        const m = mensajeError(e);
        if (m) setError(m);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, sesionId, proyectoId, grupoId],
  );

  // --- Ajustes del Asistente (modelo, autonomía, esfuerzo) ---
  const op = opciones.data;
  const fijar = async (cambio: Record<string, string | null>) => {
    setError('');
    try {
      await herramienta(id, 'ajustes_fijar', { ...(proyectoId ? { proyecto_id: proyectoId } : {}), ...cambio });
      void opciones.refetch();
    } catch (e) {
      const m = mensajeError(e);
      if (m) setError(m);
    }
  };
  const menuModelo = () =>
    op &&
    setHoja({
      titulo: 'Modelo',
      acciones: [
        { titulo: 'Por defecto', detalle: 'El Sonnet más avanzado', alPulsar: () => void fijar({ modelo: null }) },
        { titulo: 'Auto (router)', detalle: 'Elige según la complejidad', alPulsar: () => void fijar({ modelo: 'auto' }) },
        ...op.modelos.map((m) => ({ titulo: m.nombre ?? m.id, ...(m.nombre ? { detalle: m.id } : {}), alPulsar: () => void fijar({ modelo: m.id }) })),
      ],
    });
  const menuAutonomia = () =>
    setHoja({
      titulo: proyectoId ? 'Autonomía en este proyecto' : 'Autonomía (chat general)',
      acciones: Object.entries(AUTONOMIAS).map(([k, v]) => ({ titulo: v.etiqueta, detalle: v.detalle, peligro: k === 'autonomo', alPulsar: () => void fijar({ autonomia: k }) })),
    });
  const menuEsfuerzo = () =>
    setHoja({ titulo: 'Esfuerzo de razonamiento', acciones: Object.entries(ESFUERZOS).map(([k, v]) => ({ titulo: v, alPulsar: () => void fijar({ esfuerzo: k }) })) });

  // --- Comandos «/» ---
  const sugerencias = useMemo(() => {
    const m = /^\/([\w-]*)$/.exec(texto);
    if (!m || !op) return [];
    return op.comandos.filter((c) => c.nombre.startsWith(m[1]!.toLowerCase())).slice(0, 30);
  }, [texto, op]);

  const titulo = transcripcion.data?.titulo ?? params.titulo ?? (sesionId ? 'Conversación' : grupoId ? 'Chat del grupo' : 'Nueva conversación');
  const chip = (etiqueta: string, alPulsar: () => void, testID: string, activo = false) => (
    <Pressable onPress={alPulsar} disabled={!listo} style={[styles.chip, { borderColor: activo ? Colors.primary : theme.border, backgroundColor: activo ? Colors.primary : 'transparent' }]} testID={testID}>
      <ThemedText type="small" style={{ color: activo ? '#fff' : theme.text }} numberOfLines={1}>
        {etiqueta}
      </ThemedText>
    </Pressable>
  );

  return (
    <ThemedView style={styles.root}>
      <Stack.Screen options={{ title: titulo }} />
      <SafeAreaView style={styles.root} edges={['bottom', 'left', 'right']}>
        <KeyboardAvoidingView style={styles.root} behavior="padding" keyboardVerticalOffset={90}>
          <FlatList
            ref={lista}
            data={items}
            keyExtractor={(i) => i.clave}
            contentContainerStyle={styles.lista}
            renderItem={({ item }) => <TurnoVista turno={item.turno} alAccion={alAccion} />}
            ListHeaderComponent={
              <View style={styles.cabecera}>
                {!listo && <Alert message={!vinculado ? 'Este celular no está vinculado a este equipo.' : 'El equipo no está conectado.'} />}
                {transcripcion.isLoading && <ThemedText themeColor="textSecondary">Cargando conversación…</ThemedText>}
                {transcripcion.error && <Alert message={(transcripcion.error as Error).message} />}
              </View>
            }
            ListEmptyComponent={
              !transcripcion.isLoading ? (
                <ThemedText themeColor="textSecondary" style={styles.vacio}>
                  {grupoId ? 'Pregunta a todos los proyectos del grupo a la vez.' : `Escribe lo que quieres que haga el Asistente en ${nombre}. Escribe «/» para ver los comandos.`}
                </ThemedText>
              ) : undefined
            }
          />

          <View style={[styles.pie, { borderTopColor: theme.border }]}>
            {solicitudes.map((s) => (
              <Aprobacion key={s.solicitudId} equipoId={id} nombreEquipo={nombre} solicitud={s} />
            ))}
            {!!error && <Alert message={error} />}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
              {chip(op ? nombreModelo(op.ajustes.modelo, op.modelos) : 'Modelo', menuModelo, 'chip-modelo')}
              {chip(op ? (AUTONOMIAS[op.ajustes.autonomia]?.etiqueta ?? op.ajustes.autonomia) : 'Autonomía', menuAutonomia, 'chip-autonomia')}
              {chip(op ? `Esfuerzo: ${ESFUERZOS[op.ajustes.esfuerzo] ?? op.ajustes.esfuerzo}` : 'Esfuerzo', menuEsfuerzo, 'chip-esfuerzo')}
              {!!proyectoId && chip(modoFlujo ? 'Modo: Flujo' : 'Modo: Chat', () => setModoFlujo((v) => !v), 'chip-modo', modoFlujo)}
            </ScrollView>

            {pendientes.length > 0 && (
              <View style={styles.adjuntos}>
                {pendientes.map((p) => (
                  <View key={p.clave} style={[styles.adjunto, { borderColor: p.error ? theme.danger : theme.border }]}>
                    <ThemedText type="small" numberOfLines={1} style={styles.flexCorto}>
                      {p.error ? `⚠ ${p.archivo.nombre}` : p.adjunto ? `📎 ${p.archivo.nombre}` : `${Math.round(p.progreso * 100)}% ${p.archivo.nombre}`}
                    </ThemedText>
                    <Pressable onPress={() => setPendientes((l) => l.filter((x) => x.clave !== p.clave))} hitSlop={8} accessibilityLabel={`Quitar ${p.archivo.nombre}`}>
                      <ThemedText type="small" themeColor="textSecondary">
                        ✕
                      </ThemedText>
                    </Pressable>
                  </View>
                ))}
                {pendientes.find((p) => p.error) && <ThemedText type="small" style={{ color: theme.danger }}>{pendientes.find((p) => p.error)!.error}</ThemedText>}
              </View>
            )}

            {sugerencias.length > 0 && (
              <ScrollView style={[styles.sugerencias, { borderColor: theme.border, backgroundColor: theme.backgroundElement }]} keyboardShouldPersistTaps="always" nestedScrollEnabled>
                {sugerencias.map((c) => (
                  <Pressable key={c.nombre} onPress={() => setTexto(`/${c.nombre} `)} style={styles.sugerencia} testID={`sugerencia-${c.nombre}`}>
                    <ThemedText type="smallBold">/{c.nombre}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                      {c.descripcion}
                    </ThemedText>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            <View style={styles.fila}>
              <Pressable onPress={menuAdjuntar} disabled={!listo || pendientes.length >= MAX_ADJUNTOS} style={[styles.clip, { borderColor: theme.border }]} accessibilityLabel="Adjuntar" testID="chat-adjuntar">
                <ThemedText style={{ fontSize: 20 }}>＋</ThemedText>
              </Pressable>
              <TextInput
                value={texto}
                onChangeText={setTexto}
                placeholder={enCurso.length ? 'Pregunta sobre la tarea o encola otro mensaje…' : modoFlujo ? 'Describe la funcionalidad (flujo)…' : 'Pídele algo al Asistente…'}
                placeholderTextColor={theme.textSecondary}
                multiline
                editable={listo && !enviando}
                style={[styles.entrada, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
                testID="chat-entrada"
              />
            </View>
            <View style={styles.botones}>
              {enCurso.length > 0 && <Button title="Detener" variant="secondary" onPress={() => void detener()} testID="chat-detener" />}
              {enCurso.length > 0 && (
                <Button title="Preguntar ahora" variant="secondary" onPress={() => void preguntarAhora()} loading={enviando === 'lateral'} disabled={!listo || !texto.trim() || subiendo} testID="chat-lateral" />
              )}
              <Button
                title={enCurso.length ? 'Encolar' : 'Enviar'}
                onPress={() => void enviar()}
                loading={enviando === 'enviar'}
                disabled={!listo || subiendo || (!texto.trim() && !listos.length)}
                testID="chat-enviar"
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flexCorto: { flexShrink: 1 },
  lista: { padding: Spacing.three, gap: Spacing.four, width: '100%', maxWidth: 820, alignSelf: 'center' },
  cabecera: { gap: Spacing.two },
  vacio: { textAlign: 'center', marginTop: Spacing.five },
  pie: { padding: Spacing.three, gap: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth, width: '100%', maxWidth: 820, alignSelf: 'center' },
  chips: { gap: Spacing.two },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: 6, maxWidth: 220 },
  adjuntos: { gap: Spacing.one },
  adjunto: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderWidth: 1, borderRadius: 10, paddingHorizontal: Spacing.two, paddingVertical: Spacing.one },
  sugerencias: { borderWidth: 1, borderRadius: 12, maxHeight: 168, flexGrow: 0 },
  sugerencia: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  fila: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-end' },
  clip: { width: 44, height: 48, borderWidth: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  entrada: { flex: 1, minHeight: 48, maxHeight: 160, borderWidth: 1, borderRadius: 14, paddingHorizontal: Spacing.three, paddingTop: Spacing.two, paddingBottom: Spacing.two, fontSize: 16 },
  botones: { flexDirection: 'row', gap: Spacing.two, justifyContent: 'flex-end', flexWrap: 'wrap' },
});
