import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert, Button, ThemedText, ThemedView } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { clienteRemoto, ErrorRemoto, useRemoto, type EjecucionVista } from '../cliente';
import { Aprobacion } from '../componentes/aprobacion';
import { TurnoVista } from '../componentes/turno-vista';
import { useEquipo, useVivas } from '../hooks';
import type { TurnoRemoto } from '../turnos';

type Transcripcion = { id: string; titulo: string; proyectoId?: string; turnos: TurnoRemoto[]; viva?: EjecucionVista };

type Item = { clave: string; turno: TurnoRemoto };

/** Chat con el Asistente de un escritorio: transcripción guardada + lo que está pasando ahora, enviar, detener y aprobar. */
export function ChatScreen() {
  const params = useLocalSearchParams<{ id: string; sesionId?: string; proyectoId?: string; titulo?: string }>();
  const id = params.id;
  const theme = useTheme();
  const [sesionId, setSesionId] = useState(params.sesionId || undefined);
  const proyectoId = params.proyectoId || undefined;
  const { enLinea, nombre, vinculado } = useEquipo(id);
  const conectado = useRemoto((s) => s.conexion === 'conectado');
  const listo = !!vinculado && enLinea && conectado;
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const lista = useRef<FlatList<Item>>(null);

  useEffect(() => {
    if (!listo) return;
    clienteRemoto.suscribir(id);
    return () => clienteRemoto.suscribir(undefined);
  }, [id, listo]);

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
  const pendientes = vivas.flatMap((v) => v.pendientes);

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

  const enviar = async () => {
    const prompt = texto.trim();
    if (!prompt || enviando) return;
    setEnviando(true);
    setError('');
    try {
      const r = await clienteRemoto.pedir<{ ejecucionId: string; sesionId: string }>(id, 'enviar', {
        prompt,
        ...(proyectoId ? { proyectoId } : {}),
        ...(sesionId ? { sesionId } : {}),
      });
      clienteRemoto.anotarEjecucion(id, { ...r, prompt, ...(proyectoId ? { proyectoId } : {}) });
      setTexto('');
      if (!sesionId) {
        setSesionId(r.sesionId);
        router.setParams({ sesionId: r.sesionId });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar.');
    } finally {
      setEnviando(false);
    }
  };

  const detener = async () => {
    for (const v of enCurso) await clienteRemoto.pedir(id, 'cancelar', { ejecucionId: v.ejecucionId }).catch((e: Error) => setError(e.message));
  };

  const titulo = transcripcion.data?.titulo ?? params.titulo ?? (sesionId ? 'Conversación' : 'Nueva conversación');

  return (
    <ThemedView style={styles.root}>
      <Stack.Screen options={{ title: titulo }} />
      <SafeAreaView style={styles.root} edges={['bottom', 'left', 'right']}>
        <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
          <FlatList
            ref={lista}
            data={items}
            keyExtractor={(i) => i.clave}
            contentContainerStyle={styles.lista}
            renderItem={({ item }) => <TurnoVista turno={item.turno} />}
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
                  Escribe lo que quieres que haga el Asistente en {nombre}.
                </ThemedText>
              ) : undefined
            }
          />

          <View style={[styles.pie, { borderTopColor: theme.border }]}>
            {pendientes.map((s) => (
              <Aprobacion key={s.solicitudId} equipoId={id} nombreEquipo={nombre} solicitud={s} />
            ))}
            {!!error && <Alert message={error} />}
            <View style={styles.compositor}>
              <TextInput
                value={texto}
                onChangeText={setTexto}
                placeholder={enCurso.length ? 'Se encolará tras la tarea en marcha…' : 'Pídele algo al Asistente…'}
                placeholderTextColor={theme.textSecondary}
                multiline
                editable={listo && !enviando}
                style={[styles.entrada, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
                testID="chat-entrada"
              />
              <View style={styles.botones}>
                {enCurso.length > 0 && <Button title="Detener" variant="secondary" onPress={() => void detener()} testID="chat-detener" />}
                <Button title="Enviar" onPress={() => void enviar()} loading={enviando} disabled={!listo || !texto.trim()} testID="chat-enviar" />
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  lista: { padding: Spacing.three, gap: Spacing.four, width: '100%', maxWidth: 820, alignSelf: 'center' },
  cabecera: { gap: Spacing.two },
  vacio: { textAlign: 'center', marginTop: Spacing.five },
  pie: { padding: Spacing.three, gap: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth, width: '100%', maxWidth: 820, alignSelf: 'center' },
  compositor: { gap: Spacing.two },
  entrada: { minHeight: 48, maxHeight: 160, borderWidth: 1, borderRadius: 14, paddingHorizontal: Spacing.three, paddingTop: Spacing.two, paddingBottom: Spacing.two, fontSize: 16 },
  botones: { flexDirection: 'row', gap: Spacing.two, justifyContent: 'flex-end' },
});
