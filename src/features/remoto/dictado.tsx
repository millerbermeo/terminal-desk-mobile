import AsyncStorage from '@react-native-async-storage/async-storage';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState, type RecordingOptions } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { BotonIcono, colores, esp, familias, haptica, Icono, Pulsable, Texto } from '@/diseno';

import { subirParaModulo } from './adjuntos';
import { notificar } from './contrasena-store';
import { mensajeError } from './herramientas';
import { operar } from './modulos';

/**
 * Dictado por voz del chat del Asistente, como el 🎤 del escritorio: se graba en el celular, el PC lo transcribe con su Whisper local
 * (sin claves ni servidor) y el texto queda en el campo para editarlo. Nunca se envía solo.
 */

/** Los mismos idiomas que `IDIOMAS_VOZ` del escritorio (`shared/voz.ts`). «Detectar» deja que el modelo lo adivine. */
export const IDIOMAS_DICTADO = { es: 'Español', en: 'English', pt: 'Português', fr: 'Français', de: 'Deutsch', it: 'Italiano', auto: 'Detectar' } as const;
export type IdiomaDictado = keyof typeof IDIOMAS_DICTADO;
const CLAVE_IDIOMA = 'odesk.dictado.idioma';
const esIdioma = (v: unknown): v is IdiomaDictado => typeof v === 'string' && Object.hasOwn(IDIOMAS_DICTADO, v);

/** Mismos límites que el escritorio (`LIMITES_GRABACION`): 3 min como máximo y menos de 0,7 s es un toque sin querer. */
export const MAX_DICTADO_MS = 180_000;
const MIN_DICTADO_MS = 700;

/** AAC mono a 64 kbps: voz nítida y 3 min caben en ~1,5 MB (se sube al PC por trozos). */
const OPCIONES: RecordingOptions = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64_000, isMeteringEnabled: true };

type ResultadoVoz = { ok: true; texto: string } | { ok: false; codigo: string; mensaje: string };
type EstadoVoz = { ok: true; maxSegundos: number; modeloListo: boolean } | { ok: false; mensaje: string };
export type FaseDictado = 'inactivo' | 'grabando' | 'procesando';

export const formatoTiempo = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor((ms % 60_000) / 1000)).padStart(2, '0')}`;

/** Grabadora del chat: una por pantalla. Al salir de la pantalla se descarta lo que estuviera grabando o transcribiendo. */
export function useDictado(equipoId: string, alTexto: (texto: string) => void) {
  const grabadora = useAudioRecorder(OPCIONES);
  const estado = useAudioRecorderState(grabadora, 250);
  const [fase, setFase] = useState<FaseDictado>('inactivo');
  const [descargaModelo, setDescargaModelo] = useState(false);
  const [idioma, setIdioma] = useState<IdiomaDictado>('es');
  // Cada dictado tiene su número: un resultado que llega tras cancelar (o tras salir de la pantalla) se descarta.
  const turno = useRef(0);
  const alTextoRef = useRef(alTexto);
  useEffect(() => {
    alTextoRef.current = alTexto;
  });

  useEffect(() => {
    void AsyncStorage.getItem(CLAVE_IDIOMA)
      .then((v) => esIdioma(v) && setIdioma(v))
      .catch(() => undefined);
  }, []);
  const fijarIdioma = useCallback((i: IdiomaDictado) => {
    setIdioma(i);
    void AsyncStorage.setItem(CLAVE_IDIOMA, i).catch(() => undefined);
  }, []);

  const parar = useCallback(async () => {
    try {
      await grabadora.stop();
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    } catch {
      // ya estaba parada
    }
  }, [grabadora]);

  const iniciar = async () => {
    if (fase !== 'inactivo') return;
    try {
      const p = await requestRecordingPermissionsAsync();
      if (!p.granted) return notificar('Sin permiso para usar el micrófono.', 'error');
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await grabadora.prepareToRecordAsync();
      grabadora.record();
      turno.current++;
      setFase('grabando');
      haptica.toque();
    } catch (e) {
      notificar(mensajeError(e) ?? 'No se pudo usar el micrófono.', 'error');
    }
  };

  const cancelar = async () => {
    turno.current++;
    const grababa = fase === 'grabando';
    setFase('inactivo');
    if (grababa) await parar();
  };

  const terminar = async () => {
    if (fase !== 'grabando') return;
    const t = ++turno.current;
    const ms = estado.durationMillis;
    await parar();
    const uri = grabadora.uri;
    if (!uri || ms < MIN_DICTADO_MS) {
      setFase('inactivo');
      return notificar('La grabación es demasiado corta.', 'info');
    }
    setFase('procesando');
    setDescargaModelo(false);
    haptica.toque();
    // Solo para avisar si esta vez se descarga el modelo (~130 MB, una sola vez en el PC).
    void operar<EstadoVoz>(equipoId, 'voz', 'estado')
      .then((e) => turno.current === t && setDescargaModelo(e.ok && !e.modeloListo))
      .catch(() => undefined);
    try {
      const s = await subirParaModulo(equipoId, { uri, nombre: 'dictado.m4a' });
      if (turno.current !== t) return;
      // La primera vez el PC descarga el modelo de voz: puede tardar unos minutos.
      const r = await operar<ResultadoVoz>(equipoId, 'voz', 'transcribir', { subida: s.id, idioma }, 300_000);
      if (turno.current !== t) return;
      if (r.ok) {
        alTextoRef.current(r.texto);
        haptica.exito();
      } else {
        notificar(r.mensaje, 'error');
      }
    } catch (e) {
      if (turno.current !== t) return;
      notificar(mensajeError(e) ?? 'No se pudo transcribir.', 'error');
    } finally {
      if (turno.current === t) setFase('inactivo');
    }
  };

  // Se para sola al llegar al máximo, como en el escritorio.
  const llegoAlMaximo = fase === 'grabando' && estado.durationMillis >= MAX_DICTADO_MS;
  const terminarRef = useRef(terminar);
  useEffect(() => {
    terminarRef.current = terminar;
  });
  useEffect(() => {
    if (llegoAlMaximo) void terminarRef.current();
  }, [llegoAlMaximo]);

  // Al salir de la pantalla: el micrófono nunca queda abierto y un resultado pendiente se ignora.
  const faseRef = useRef(fase);
  useEffect(() => {
    faseRef.current = fase;
  }, [fase]);
  useEffect(
    () => () => {
      turno.current++;
      if (faseRef.current === 'grabando') void parar();
    },
    [parar],
  );

  // `metering` llega en dB (de -160 a 0): de -60 dB hacia arriba se reparte en 0–1 para el indicador.
  const nivel = estado.metering === undefined ? 0 : Math.min(1, Math.max(0, (estado.metering + 60) / 60));
  return { fase, ms: estado.durationMillis, nivel, descargaModelo, idioma, fijarIdioma, iniciar, terminar, cancelar };
}

export type ControlDictado = ReturnType<typeof useDictado>;

/** Barra encima del campo mientras se graba o se transcribe. En reposo no pinta nada. */
export function BarraDictado({ d }: { d: ControlDictado }) {
  if (d.fase === 'inactivo') return null;
  if (d.fase === 'procesando') {
    return (
      <View style={estilos.barra} accessibilityRole="progressbar" testID="dictado-procesando">
        <View style={[estilos.pastilla, { backgroundColor: colores.acentoSuave }]}>
          <ActivityIndicator size="small" color={colores.acento} />
          <Texto v="nota" tono="claro" numberOfLines={2} style={{ flex: 1 }}>
            {d.descargaModelo ? 'El PC descarga el modelo de voz (solo la primera vez, ~130 MB) y transcribe…' : 'Transcribiendo en el PC…'}
          </Texto>
        </View>
        <BotonIcono icono="cerrar" etiqueta="Cancelar el dictado" onPress={() => void d.cancelar()} testID="dictado-cancelar" />
      </View>
    );
  }
  const queda = MAX_DICTADO_MS - d.ms;
  return (
    <View style={estilos.barra} testID="dictado-grabando">
      <BotonIcono icono="basuraChat" etiqueta="Descartar el dictado" color={colores.error} onPress={() => void d.cancelar()} testID="dictado-cancelar" />
      <View style={estilos.pastilla}>
        <View style={estilos.punto} />
        <Texto v="pie" style={{ fontFamily: familias.monoMedio, color: queda < 15_000 ? colores.aviso : colores.texto }}>
          {formatoTiempo(d.ms)} / {formatoTiempo(MAX_DICTADO_MS)}
        </Texto>
        <View style={estilos.nivel} accessibilityLabel="Nivel del micrófono">
          {[0.15, 0.3, 0.45, 0.6, 0.75].map((u) => (
            <View key={u} style={[estilos.palito, { height: 6 + u * 14 }, d.nivel >= u && { backgroundColor: colores.error }]} />
          ))}
        </View>
        <Texto v="nota" tono="suave" numberOfLines={1} style={{ flexShrink: 1 }}>
          Dictando
        </Texto>
      </View>
      <Pulsable onPress={() => void d.terminar()} style={estilos.terminar} accessibilityLabel="Terminar y transcribir" testID="dictado-terminar" escala={0.9}>
        <Icono nombre="check" tam={19} color="#fff" grosor={2.4} />
      </Pulsable>
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: { flexDirection: 'row', alignItems: 'center', gap: esp.e2 },
  pastilla: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: esp.e2, minHeight: 40, paddingHorizontal: esp.e3, paddingVertical: 6, borderRadius: 20, backgroundColor: colores.errorSuave },
  punto: { width: 10, height: 10, borderRadius: 5, backgroundColor: colores.error },
  nivel: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 20 },
  palito: { width: 3, borderRadius: 1.5, backgroundColor: colores.hover },
  terminar: { width: 38, height: 38, borderRadius: 19, backgroundColor: colores.acentoFuerte, alignItems: 'center', justifyContent: 'center' },
});
