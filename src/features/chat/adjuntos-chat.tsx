import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BotonIcono, colores, esp, Icono, Progreso, Pulsable, radio, Texto } from '@/diseno';
import type { AdjuntoChat } from '@/escritorio/chat';
import { notificar } from '@/features/remoto/contrasena-store';
import { mensajeError } from '@/features/remoto/herramientas';
import { bajar, enCache, operar, type Descarga } from '@/features/remoto/modulos';

const nombreCache = (a: AdjuntoChat) => `chat-${a.id}-${a.nombre}`;

/** Baja un adjunto del chat del PC (descifrado allí) a la caché del celular y devuelve su URI. */
export async function bajarAdjunto(equipoId: string, a: AdjuntoChat, alProgreso?: (f: number) => void): Promise<string> {
  const ya = await enCache(nombreCache(a));
  if (ya) return ya;
  const r = await operar<{ descarga: Descarga; mime: string; nombre: string }>(equipoId, 'chat', 'descargar', { adjuntoId: a.id }, 60_000);
  return bajar(equipoId, r.descarga, nombreCache(a), alProgreso);
}

const tamano = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(0)} KB` : `${(b / 1048576).toFixed(1)} MB`);
const duracion = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

/** Foto del chat: se baja al verla (una vez) y al tocarla se abre a pantalla completa. */
export function FotoChat({ equipoId, a }: { equipoId: string; a: AdjuntoChat }) {
  const [uri, setUri] = useState<string>();
  const [progreso, setProgreso] = useState(0);
  const [error, setError] = useState(false);
  const [grande, setGrande] = useState(false);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    let vivo = true;
    // Fotos de hasta 8 MB se bajan solas; las más grandes, al tocarlas.
    if (a.tamano <= 8 * 1048576)
      void bajarAdjunto(equipoId, a, (f) => vivo && setProgreso(f))
        .then((u) => vivo && setUri(u))
        .catch(() => vivo && setError(true));
    return () => {
      vivo = false;
    };
  }, [equipoId, a]);
  return (
    <>
      <Pulsable onPress={() => (uri ? setGrande(true) : void bajarAdjunto(equipoId, a, setProgreso).then(setUri).catch((e) => notificar(mensajeError(e) ?? 'No se pudo bajar.', 'error')))} escala={0.98} style={estilos.foto}>
        {uri ? (
          <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={180} />
        ) : (
          <View style={estilos.centro}>
            {error ? <Icono nombre="imagen" tam={28} color={colores.textoTenue} /> : <ActivityIndicator color={colores.acento} />}
            {!error && progreso > 0 && <Texto v="nota" tono="suave">{Math.round(progreso * 100)}%</Texto>}
          </View>
        )}
      </Pulsable>
      <Modal visible={grande} transparent animationType="fade" onRequestClose={() => setGrande(false)} statusBarTranslucent navigationBarTranslucent>
        <View style={estilos.visor}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setGrande(false)} />
          {uri && <Image source={{ uri }} style={estilos.imagenGrande} contentFit="contain" />}
          <View style={[estilos.barraVisor, { top: insets.top + esp.e2 }]}>
            <BotonIcono icono="cerrar" etiqueta="Cerrar" onPress={() => setGrande(false)} />
            <Texto v="pie" numberOfLines={1} style={{ flex: 1 }}>
              {a.nombre}
            </Texto>
            <BotonIcono icono="descargar" etiqueta="Compartir o guardar" onPress={() => uri && void Sharing.shareAsync(uri, { mimeType: a.mime })} />
          </View>
        </View>
      </Modal>
    </>
  );
}

/** Nota de voz: se baja al darle a reproducir; una a la vez. */
export function NotaVozChat({ equipoId, a, mio }: { equipoId: string; a: AdjuntoChat; mio: boolean }) {
  const [uri, setUri] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const player = useAudioPlayer(uri ? { uri } : null);
  const estado = useAudioPlayerStatus(player);
  const total = (estado.duration || (a.duracionMs ?? 0) / 1000) * 1000;
  const tocar = async () => {
    if (!uri) {
      setCargando(true);
      try {
        setUri(await bajarAdjunto(equipoId, a));
      } catch (e) {
        notificar(mensajeError(e) ?? 'No se pudo bajar el audio.', 'error');
      } finally {
        setCargando(false);
      }
      return;
    }
    if (estado.playing) player.pause();
    else {
      if (estado.didJustFinish || (estado.duration && estado.currentTime >= estado.duration - 0.05)) void player.seekTo(0);
      player.play();
    }
  };
  // Recién bajada: empieza a sonar sola.
  useEffect(() => {
    if (uri && estado.isLoaded && !estado.playing && estado.currentTime === 0) player.play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uri, estado.isLoaded]);
  return (
    <View style={estilos.nota}>
      <Pulsable onPress={() => void tocar()} style={[estilos.play, { backgroundColor: mio ? 'rgba(255,255,255,0.22)' : colores.acentoSuave }]} accessibilityLabel={estado.playing ? 'Pausar' : 'Reproducir'} escala={0.9}>
        {cargando ? <ActivityIndicator size="small" color={mio ? '#fff' : colores.acento} /> : <Icono nombre={estado.playing ? 'pausa' : 'play'} tam={18} color={mio ? '#fff' : colores.acento} />}
      </Pulsable>
      <View style={{ flex: 1, gap: 4 }}>
        <Progreso valor={total ? (estado.currentTime * 1000) / total : 0} color={mio ? '#ffffff' : colores.acento} />
        <Texto v="nota" color={mio ? 'rgba(255,255,255,0.85)' : colores.textoSuave}>
          {estado.playing || estado.currentTime > 0 ? duracion(estado.currentTime * 1000) : duracion(a.duracionMs ?? total)}
        </Texto>
      </View>
    </View>
  );
}

/** Archivo o video: se baja y se abre con las apps del celular (compartir / guardar). */
export function ArchivoChat({ equipoId, a, mio }: { equipoId: string; a: AdjuntoChat; mio: boolean }) {
  const [progreso, setProgreso] = useState<number>();
  const abrir = async () => {
    setProgreso(0);
    try {
      const uri = await bajarAdjunto(equipoId, a, setProgreso);
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: a.mime, dialogTitle: a.nombre });
      else notificar('Este celular no puede abrir archivos desde la app.', 'error');
    } catch (e) {
      notificar(mensajeError(e) ?? 'No se pudo bajar.', 'error');
    } finally {
      setProgreso(undefined);
    }
  };
  return (
    <Pulsable onPress={() => void abrir()} style={[estilos.archivo, { backgroundColor: mio ? 'rgba(255,255,255,0.14)' : colores.sutil }]} escala={0.98}>
      <Icono nombre={a.mime.startsWith('video/') ? 'video' : 'archivoChat'} tam={22} color={mio ? '#fff' : colores.acento} />
      <View style={{ flex: 1 }}>
        <Texto v="pie" peso="medio" color={mio ? '#fff' : colores.texto} numberOfLines={1}>
          {a.nombre}
        </Texto>
        <Texto v="nota" color={mio ? 'rgba(255,255,255,0.8)' : colores.textoTenue}>
          {progreso !== undefined ? `Bajando… ${Math.round(progreso * 100)}%` : `${tamano(a.tamano)} · tocar para abrir`}
        </Texto>
      </View>
      <Icono nombre="descargar" tam={18} color={mio ? '#fff' : colores.textoSuave} />
    </Pulsable>
  );
}

const estilos = StyleSheet.create({
  foto: { width: 230, height: 230, borderRadius: radio.lg, overflow: 'hidden', backgroundColor: colores.hundido },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6 },
  visor: { flex: 1, backgroundColor: 'rgba(0,0,0,0.96)', justifyContent: 'center' },
  imagenGrande: { width: '100%', height: '80%' },
  barraVisor: { position: 'absolute', left: esp.e3, right: esp.e3, flexDirection: 'row', alignItems: 'center', gap: esp.e3 },
  nota: { flexDirection: 'row', alignItems: 'center', gap: esp.e3, width: 220, paddingVertical: 2 },
  play: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  archivo: { flexDirection: 'row', alignItems: 'center', gap: esp.e3, padding: esp.e3, borderRadius: radio.base, width: 240 },
});
