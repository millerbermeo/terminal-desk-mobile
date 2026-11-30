import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import * as Clipboard from 'expo-clipboard';
import { randomUUID } from 'expo-crypto';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Aviso, Boton, BotonIcono, colores, degradados, esp, familias, haptica, Hoja, HojaAcciones, Icono, PantallaFija, Pulsable, radio, Texto, Vacio, type AccionHoja } from '@/diseno';
import { LIMITE_TEXTO_CHAT, type CifradoContacto, type ConversacionChat, type MensajeChat, type PaginaMensajes, type PerfilChat } from '@/escritorio/chat';
import { elegirArchivos, elegirFotos, subirParaModulo, tomarFoto, type ArchivoLocal } from '@/features/remoto/adjuntos';
import { AvisoEquipo } from '@/features/remoto/componentes/aviso-equipo';
import { notificar, pedirTexto } from '@/features/remoto/contrasena-store';
import { mensajeError } from '@/features/remoto/herramientas';
import { useAhora, useEquipoListo } from '@/features/remoto/hooks';
import { operar, useModulo } from '@/features/remoto/modulos';
import { haceCuanto } from '@/features/remoto/pantallas/equipos-screen';
import { plural } from '@/utils';

import { ArchivoChat, FotoChat, NotaVozChat } from './adjuntos-chat';
import { claveMensajes, ponerMensaje, useEscribiendo } from './datos';

const REACCIONES = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
const EDITABLE_MS = 15 * 60_000;
const hora = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const soloEmojis = (t: string) => t.length <= 12 && /^(\p{Extended_Pictographic}|\p{Emoji_Component}|\s)+$/u.test(t);

type Props = { m: MensajeChat; mio: boolean; equipoId: string; leidoPorOtro: number; entregadoAlOtro: number; alMantener: (m: MensajeChat) => void; alReintentar: (m: MensajeChat) => void };

/** Una burbuja: texto, adjunto, respuesta citada, reacciones, editado, hora y acuses (✓ enviado, ✓✓ recibido, ✓✓ en acento leído). */
const Burbuja = memo(function Burbuja({ m, mio, equipoId, leidoPorOtro, entregadoAlOtro, alMantener, alReintentar }: Props) {
  if (m.tipo === 'call') {
    const meta = m.meta as { video?: boolean; estado?: string; duracionS?: number };
    return (
      <View style={estilos.llamada}>
        <Icono nombre={meta.video ? 'video' : 'telefono'} tam={14} color={meta.estado === 'perdida' ? colores.error : colores.textoTenue} />
        <Texto v="nota" tono={meta.estado === 'perdida' ? 'error' : 'tenue'}>
          {meta.video ? 'Videollamada' : 'Llamada'} {meta.estado === 'completada' && meta.duracionS ? `· ${Math.ceil(meta.duracionS / 60)} min` : meta.estado === 'perdida' ? 'perdida' : meta.estado === 'rechazada' ? 'rechazada' : meta.estado === 'cancelada' ? 'cancelada' : ''} · {hora(m.creado)}
        </Texto>
      </View>
    );
  }
  const grande = m.tipo === 'text' && !m.eliminado && soloEmojis(m.texto);
  const visto = mio && !m.local && leidoPorOtro >= m.seq;
  const entregado = mio && !m.local && entregadoAlOtro >= m.seq;
  const contenido = (
    <>
      {!!m.respondeA && (
        <View style={[estilos.cita, { borderLeftColor: mio ? 'rgba(255,255,255,0.6)' : colores.acento }]}>
          <Texto v="nota" color={mio ? 'rgba(255,255,255,0.85)' : colores.textoSuave} numberOfLines={2}>
            {m.respondeA.eliminado ? 'Mensaje eliminado' : m.respondeA.texto || (m.respondeA.tipo === 'image' ? 'Foto' : m.respondeA.tipo === 'audio' ? 'Nota de voz' : 'Archivo')}
          </Texto>
        </View>
      )}
      {m.eliminado ? (
        <Texto v="pie" color={mio ? 'rgba(255,255,255,0.7)' : colores.textoTenue} style={{ fontStyle: 'italic' }}>
          Mensaje eliminado
        </Texto>
      ) : (
        <>
          {m.adjunto && m.tipo === 'image' && <FotoChat equipoId={equipoId} a={m.adjunto} />}
          {m.adjunto && m.tipo === 'audio' && <NotaVozChat equipoId={equipoId} a={m.adjunto} mio={mio} />}
          {m.adjunto && (m.tipo === 'file' || m.tipo === 'video') && <ArchivoChat equipoId={equipoId} a={m.adjunto} mio={mio} />}
          {!!m.texto && (
            <Text selectable style={[estilos.texto, grande && { fontSize: 40, lineHeight: 48 }, { color: mio ? '#fff' : colores.texto }]}>
              {m.texto}
            </Text>
          )}
        </>
      )}
      <View style={estilos.pie}>
        {m.cifrado === 'error' && <Texto v="nota" tono="error">no se pudo descifrar ·</Texto>}
        {m.cifrado === 'clave-nueva' && <Texto v="nota" tono="aviso">clave nueva ·</Texto>}
        {!!m.editado && !m.eliminado && (
          <Texto v="nota" color={mio ? 'rgba(255,255,255,0.7)' : colores.textoTenue}>
            editado ·
          </Texto>
        )}
        <Texto v="nota" color={mio ? 'rgba(255,255,255,0.75)' : colores.textoTenue}>
          {m.local === 'enviando' ? 'enviando…' : m.local === 'fallido' ? 'no se envió' : hora(m.creado)}
        </Texto>
        {mio && !m.local && <Text style={{ color: visto ? '#c7cbff' : 'rgba(255,255,255,0.75)', fontSize: 12 }}>{entregado || visto ? '✓✓' : '✓'}</Text>}
      </View>
    </>
  );
  return (
    <View style={[estilos.filaMsg, mio ? { justifyContent: 'flex-end' } : null]}>
      <View style={{ maxWidth: '82%', alignItems: mio ? 'flex-end' : 'flex-start' }}>
        <Pulsable onLongPress={() => alMantener(m)} onPress={m.local === 'fallido' ? () => alReintentar(m) : undefined} escala={0.98} delayLongPress={300}>
          {grande ? (
            <View>{contenido}</View>
          ) : mio ? (
            <View style={[estilos.burbuja, estilos.mia]}>
              <LinearGradient colors={degradados.primario} style={StyleSheet.absoluteFill} />
              {contenido}
            </View>
          ) : (
            <View style={[estilos.burbuja, estilos.suya]}>{contenido}</View>
          )}
        </Pulsable>
        {!!m.reacciones.length && (
          <View style={estilos.reacciones}>
            {m.reacciones.map((r) => (
              <View key={r.emoji} style={estilos.reaccion}>
                <Text style={{ fontSize: 13 }}>{r.emoji}</Text>
                {r.usuarios.length > 1 && <Texto v="nota" tono="suave">{r.usuarios.length}</Texto>}
              </View>
            ))}
          </View>
        )}
        {m.local === 'fallido' && (
          <Texto v="nota" tono="error">
            {m.error ?? 'No se envió'} · toca para reintentar
          </Texto>
        )}
      </View>
    </View>
  );
});

/** Una conversación del chat entre cuentas (el PC cifra y descifra; aquí se ve y se escribe en claro por el canal cifrado). */
export function MensajesScreen() {
  const { id, conv, nombre: nombreParam, usuario } = useLocalSearchParams<{ id: string; conv: string; nombre?: string; usuario?: string }>();
  const { listo } = useEquipoListo(id);
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const perfil = useModulo<PerfilChat>(id, 'chat', 'perfil', {}, { activo: listo });
  const conversaciones = useModulo<{ conversaciones: ConversacionChat[] }>(id, 'chat', 'conversaciones', {}, { activo: listo });
  const c = conversaciones.data?.conversaciones.find((x) => x.id === conv);
  const otroId = c?.otro.id ?? usuario;
  const nombre = c?.otro.nombre ?? nombreParam ?? 'Chat';
  const claveCifrado = useModulo<CifradoContacto>(id, 'chat', 'cifradoContacto', { usuarioId: otroId }, { activo: listo && !!otroId });
  const [texto, setTexto] = useState('');
  const [respondiendo, setRespondiendo] = useState<MensajeChat>();
  const [editando, setEditando] = useState<MensajeChat>();
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [info, setInfo] = useState(false);
  const [subiendo, setSubiendo] = useState<{ nombre: string; progreso: number }>();
  const escribiendo = useEscribiendo((s) => s.porConversacion[conv]);
  const ahora = useAhora(2_000);
  const ultimoAviso = useRef(0);

  const mensajes = useInfiniteQuery({
    queryKey: claveMensajes(id, conv),
    enabled: listo,
    initialPageParam: undefined as number | undefined,
    queryFn: ({ pageParam }) => operar<PaginaMensajes>(id, 'chat', 'mensajes', { conversacionId: conv, limite: 40, ...(pageParam ? { antes: pageParam } : {}) }),
    getNextPageParam: (p) => (p.hayMas && p.mensajes.length ? p.mensajes[0]!.seq : undefined),
  });
  const primera = mensajes.data?.pages[0];
  const todos = useMemo(() => {
    const vistos = new Set<string>();
    const l: MensajeChat[] = [];
    for (const p of mensajes.data?.pages ?? [])
      for (const m of p.mensajes) {
        if (vistos.has(m.id)) continue;
        vistos.add(m.id);
        l.push(m);
      }
    return l.sort((a, b) => (a.local && !b.local ? 1 : !a.local && b.local ? -1 : a.seq - b.seq));
  }, [mensajes.data]);
  const invertidos = useMemo(() => [...todos].reverse(), [todos]);
  const yo = perfil.data?.id;

  // Leído hasta el último del otro (al abrir y cuando llegan nuevos).
  const ultimoSeq = todos.filter((m) => !m.local).at(-1)?.seq ?? 0;
  useEffect(() => {
    if (listo && ultimoSeq) void operar(id, 'chat', 'leido', { conversacionId: conv, seq: ultimoSeq }).then(() => void qc.invalidateQueries({ queryKey: ['remoto', id, 'modulo', 'chat', 'noLeidos'] })).catch(() => undefined);
  }, [ultimoSeq, listo, id, conv, qc]);

  const avisarEscribiendo = (t: string) => {
    setTexto(t);
    if (Date.now() - ultimoAviso.current > 3000 && t) {
      ultimoAviso.current = Date.now();
      void operar(id, 'chat', 'tiempoReal', { orden: { t: 'escribiendo', conversacionId: conv, escribiendo: true } }).catch(() => undefined);
    }
  };

  const local = (base: Partial<MensajeChat>): MensajeChat => ({
    id: `local-${base.clienteId}`,
    conversacionId: conv,
    seq: Number.MAX_SAFE_INTEGER,
    emisorId: yo ?? '',
    tipo: 'text',
    texto: '',
    adjunto: null,
    respondeA: null,
    reacciones: [],
    meta: {},
    creado: new Date().toISOString(),
    editado: null,
    eliminado: false,
    clienteId: '',
    local: 'enviando',
    ...base,
  });

  const enviarTexto = async (contenido: string, clienteId = randomUUID(), respondeA = respondiendo) => {
    ponerMensaje(qc, id, local({ clienteId, texto: contenido, ...(respondeA ? { respondeA: { id: respondeA.id, emisorId: respondeA.emisorId, tipo: respondeA.tipo, texto: respondeA.texto, eliminado: respondeA.eliminado } } : {}) }));
    try {
      const m = await operar<MensajeChat>(id, 'chat', 'enviarTexto', { conversacionId: conv, texto: contenido, clienteId, ...(respondeA ? { respondeA: respondeA.id } : {}) });
      ponerMensaje(qc, id, m);
      haptica.toque();
    } catch (e) {
      ponerMensaje(qc, id, local({ clienteId, texto: contenido, local: 'fallido', error: mensajeError(e) }));
    }
  };
  const enviar = async () => {
    const t = texto.trim();
    if (!t) return;
    if (editando) {
      const m = editando;
      setEditando(undefined);
      setTexto('');
      try {
        ponerMensaje(qc, id, await operar<MensajeChat>(id, 'chat', 'editar', { mensajeId: m.id, texto: t }));
      } catch (e) {
        notificar(mensajeError(e) ?? 'No se pudo editar.', 'error');
      }
      return;
    }
    setTexto('');
    const r = respondiendo;
    setRespondiendo(undefined);
    void operar(id, 'chat', 'tiempoReal', { orden: { t: 'escribiendo', conversacionId: conv, escribiendo: false } }).catch(() => undefined);
    await enviarTexto(t, randomUUID(), r);
  };

  const enviarArchivo = async (archivo: ArchivoLocal, tipo: 'image' | 'audio' | 'file', extra: { duracionMs?: number; mime?: string } = {}) => {
    setSubiendo({ nombre: archivo.nombre, progreso: 0 });
    try {
      const s = await subirParaModulo(id, archivo, (progreso) => setSubiendo({ nombre: archivo.nombre, progreso }));
      const mime = extra.mime ?? (tipo === 'image' ? 'image/jpeg' : tipo === 'audio' ? 'audio/mp4' : 'application/octet-stream');
      const m = await operar<MensajeChat>(id, 'chat', 'enviarArchivo', { conversacionId: conv, tipo, nombre: archivo.nombre, mime, subida: s.id, clienteId: randomUUID(), ...(extra.duracionMs ? { duracionMs: extra.duracionMs } : {}), ...(respondiendo ? { respondeA: respondiendo.id } : {}) }, 120_000);
      ponerMensaje(qc, id, m);
      setRespondiendo(undefined);
      haptica.exito();
    } catch (e) {
      notificar(mensajeError(e) ?? 'No se pudo enviar el archivo.', 'error');
    } finally {
      setSubiendo(undefined);
    }
  };
  const adjuntar = () =>
    setHoja({
      titulo: 'Enviar',
      acciones: [
        { titulo: 'Fotos de la galería', icono: 'imagen', alPulsar: () => void elegirFotos().then((l) => l.reduce((p, a) => p.then(() => enviarArchivo(a, 'image')), Promise.resolve())).catch((e) => notificar(mensajeError(e) ?? '', 'error')) },
        { titulo: 'Tomar una foto', icono: 'camara', alPulsar: () => void tomarFoto().then((l) => l[0] && enviarArchivo(l[0], 'image')).catch((e) => notificar(mensajeError(e) ?? '', 'error')) },
        { titulo: 'Archivo', icono: 'archivoChat', alPulsar: () => void elegirArchivos().then((l) => l.reduce((p, a) => p.then(() => enviarArchivo(a, 'file')), Promise.resolve())).catch((e) => notificar(mensajeError(e) ?? '', 'error')) },
      ],
    });

  // --- Nota de voz (se graba en el celular y se envía cifrada desde el PC) ---
  const grabadora = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const estadoGrab = useAudioRecorderState(grabadora, 250);
  const grabar = async () => {
    try {
      const p = await requestRecordingPermissionsAsync();
      if (!p.granted) return notificar('Sin permiso para usar el micrófono.', 'error');
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await grabadora.prepareToRecordAsync();
      grabadora.record();
      haptica.toque();
    } catch (e) {
      notificar(mensajeError(e) ?? 'No se pudo grabar.', 'error');
    }
  };
  const terminarGrabacion = async (enviarla: boolean) => {
    const ms = estadoGrab.durationMillis;
    try {
      await grabadora.stop();
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
    } catch {
      // ya estaba parada
    }
    const uri = grabadora.uri;
    if (!enviarla || !uri) return;
    if (ms < 500) return notificar('La nota es demasiado corta.', 'info');
    await enviarArchivo({ uri, nombre: `nota-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.m4a` }, 'audio', { duracionMs: ms, mime: 'audio/mp4' });
  };

  const acciones = (m: MensajeChat): AccionHoja[] => {
    const mio = m.emisorId === yo;
    const editable = mio && m.tipo === 'text' && !m.eliminado && Date.now() - Date.parse(m.creado) < EDITABLE_MS;
    return [
      ...REACCIONES.map((e) => ({
        titulo: `${e}  ${m.reacciones.some((r) => r.emoji === e && r.usuarios.includes(yo ?? '')) ? '(quitar)' : ''}`,
        alPulsar: async () => {
          const ya = m.reacciones.some((r) => r.emoji === e && r.usuarios.includes(yo ?? ''));
          try {
            ponerMensaje(qc, id, await operar<MensajeChat>(id, 'chat', 'reaccionar', { mensajeId: m.id, emoji: ya ? null : e }));
          } catch (err) {
            notificar(mensajeError(err) ?? '', 'error');
          }
        },
      })),
      { titulo: 'Responder', icono: 'responder', alPulsar: () => setRespondiendo(m) },
      ...(m.texto ? [{ titulo: 'Copiar', icono: 'copiarChat' as const, alPulsar: () => void Clipboard.setStringAsync(m.texto).then(() => notificar('Copiado.')) }] : []),
      ...(editable ? [{ titulo: 'Editar', icono: 'editar' as const, alPulsar: () => (setEditando(m), setTexto(m.texto)) }] : []),
      ...(mio && !m.eliminado
        ? [
            {
              titulo: 'Eliminar para todos',
              icono: 'basuraChat' as const,
              peligro: true,
              alPulsar: async () => {
                try {
                  await operar(id, 'chat', 'eliminar', { mensajeId: m.id });
                  ponerMensaje(qc, id, { ...m, eliminado: true, texto: '' });
                } catch (e) {
                  notificar(mensajeError(e) ?? '', 'error');
                }
              },
            },
          ]
        : []),
    ];
  };

  const estadoOtro = escribiendo && escribiendo.hasta > ahora ? (escribiendo.audio ? 'grabando audio…' : 'escribiendo…') : c?.otro.enLinea ? 'en línea' : c?.otro.ultimaConexion ? `visto ${haceCuanto(c.otro.ultimaConexion)}` : '';
  const grabando = estadoGrab.isRecording;
  return (
    <PantallaFija titulo={nombre} subtitulo={estadoOtro} acciones={<BotonIcono icono="info" etiqueta="Información del contacto" onPress={() => setInfo(true)} />}>
      <View style={{ paddingHorizontal: esp.e3, gap: esp.e2 }}>
        <AvisoEquipo id={id} />
        {claveCifrado.data?.estado === 'nueva' && (
          <Aviso tono="aviso" texto={`La clave de cifrado de ${nombre} cambió. Comprueba el número de seguridad antes de seguir.`} accion="Aceptar" alAccion={() => void operar(id, 'chat', 'cifradoAceptarClave', { usuarioId: otroId }).then(() => void claveCifrado.refetch()).catch((e) => notificar(mensajeError(e) ?? '', 'error'))} />
        )}
        {claveCifrado.data?.estado === 'sin-claves' && <Aviso tono="info" texto={`${nombre} aún no activó el cifrado: todavía no se le puede escribir.`} />}
      </View>
      <FlatList
        data={invertidos}
        inverted
        keyExtractor={(m) => m.id}
        contentContainerStyle={estilos.lista}
        onEndReached={() => mensajes.hasNextPage && !mensajes.isFetchingNextPage && void mensajes.fetchNextPage()}
        onEndReachedThreshold={0.4}
        keyboardDismissMode="interactive"
        renderItem={({ item }) => <Burbuja m={item} mio={item.emisorId === yo} equipoId={id} leidoPorOtro={primera?.leidoPorOtro ?? 0} entregadoAlOtro={primera?.entregadoAlOtro ?? 0} alMantener={(m) => setHoja({ titulo: m.texto.slice(0, 80) || 'Mensaje', acciones: acciones(m) })} alReintentar={(m) => void enviarTexto(m.texto, m.clienteId)} />}
        ListEmptyComponent={!mensajes.isLoading ? <Vacio icono="burbujas" titulo={`Escríbele a ${nombre}`} texto="Los mensajes van cifrados de extremo a extremo." /> : undefined}
      />
      <View style={[estilos.compositor, { paddingBottom: Math.max(insets.bottom, esp.e2) }]}>
        {(respondiendo || editando) && (
          <View style={estilos.respuesta}>
            <Icono nombre={editando ? 'editar' : 'responder'} tam={15} color={colores.acento} />
            <Texto v="nota" tono="suave" numberOfLines={1} style={{ flex: 1 }}>
              {editando ? 'Editando: ' : 'Respondiendo: '}
              {(editando ?? respondiendo)!.texto || 'adjunto'}
            </Texto>
            <Pulsable
              onPress={() => {
                setRespondiendo(undefined);
                if (editando) {
                  setEditando(undefined);
                  setTexto('');
                }
              }}
              hitSlop={8}>
              <Icono nombre="cerrar" tam={15} color={colores.textoTenue} />
            </Pulsable>
          </View>
        )}
        {!!subiendo && (
          <Texto v="nota" tono="suave">
            Enviando {subiendo.nombre}… {Math.round(subiendo.progreso * 100)}%
          </Texto>
        )}
        {grabando ? (
          <View style={estilos.barra}>
            <BotonIcono icono="basuraChat" etiqueta="Descartar" color={colores.error} onPress={() => void terminarGrabacion(false)} />
            <View style={estilos.grabando}>
              <View style={estilos.puntoRojo} />
              <Texto v="pie" style={{ fontFamily: familias.monoMedio }}>
                {Math.floor(estadoGrab.durationMillis / 60000)}:{String(Math.floor((estadoGrab.durationMillis % 60000) / 1000)).padStart(2, '0')}
              </Texto>
              <Texto v="nota" tono="suave">
                Grabando nota de voz
              </Texto>
            </View>
            <Pulsable onPress={() => void terminarGrabacion(true)} style={estilos.enviar} accessibilityLabel="Enviar nota de voz" escala={0.9}>
              <Icono nombre="enviar" tam={18} color="#fff" />
            </Pulsable>
          </View>
        ) : (
          <View style={estilos.barra}>
            <BotonIcono icono="masChat" etiqueta="Adjuntar" onPress={adjuntar} disabled={!listo || !!subiendo} />
            <TextInput
              value={texto}
              onChangeText={avisarEscribiendo}
              placeholder="Mensaje"
              placeholderTextColor={colores.textoTenue}
              selectionColor={colores.acento}
              multiline
              maxLength={LIMITE_TEXTO_CHAT}
              editable={listo}
              style={estilos.entrada}
              testID="mensaje-entrada"
            />
            {texto.trim() ? (
              <Pulsable onPress={() => void enviar()} style={estilos.enviar} accessibilityLabel="Enviar" testID="mensaje-enviar" escala={0.9}>
                <Icono nombre={editando ? 'check' : 'enviar'} tam={18} color="#fff" />
              </Pulsable>
            ) : (
              <BotonIcono icono="mic" etiqueta="Grabar nota de voz" onPress={() => void grabar()} disabled={!listo || !!subiendo} testID="mensaje-grabar" />
            )}
          </View>
        )}
      </View>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <Hoja visible={info} alCerrar={() => setInfo(false)} titulo={nombre}>
        <Texto v="pie" tono="suave">
          {c?.otro.email}
        </Texto>
        <Texto v="micro" tono="tenue">
          Número de seguridad
        </Texto>
        <Texto v="codigo" selectable style={{ fontSize: 15, lineHeight: 24, letterSpacing: 1.5 }}>
          {claveCifrado.data?.numero?.replace(/(\d{5})/g, '$1 ') ?? '—'}
        </Texto>
        <Texto v="nota" tono="tenue">
          Compáralo con el de {nombre} (en persona o por otro medio). Si coincide, nadie se interpone en vuestros mensajes.
        </Texto>
        {claveCifrado.data && claveCifrado.data.estado !== 'sin-claves' && (
          <Boton
            titulo={claveCifrado.data.estado === 'verificada' ? 'Quitar «verificado»' : 'Marcar como verificado'}
            icono="escudoChat"
            onPress={() => void operar(id, 'chat', 'cifradoVerificar', { usuarioId: otroId, verificada: claveCifrado.data!.estado !== 'verificada' }).then(() => void claveCifrado.refetch()).catch((e) => notificar(mensajeError(e) ?? '', 'error'))}
          />
        )}
        <Boton
          titulo="Buscar en esta conversación"
          icono="buscarChat"
          onPress={async () => {
            const q = await pedirTexto({ titulo: 'Buscar', etiqueta: 'Texto', aceptar: 'Buscar' });
            if (!q) return;
            const r = await operar<{ resultados: { conversacionId: string; texto: string; creado: string }[] }>(id, 'chat', 'buscar', { q }).catch(() => ({ resultados: [] }));
            const aqui = r.resultados.filter((x) => x.conversacionId === conv);
            notificar(aqui.length ? `${plural(aqui.length, 'resultado')}. El más reciente: «${aqui[0]!.texto.slice(0, 80)}»` : 'Nada coincide.', 'info');
          }}
        />
        <Boton titulo="Bloquear" icono="bloquear" variante="peligroSuave" onPress={() => void operar(id, 'chat', 'bloquear', { usuarioId: otroId }).then(() => (notificar(`${nombre} bloqueado.`), setInfo(false))).catch((e) => notificar(mensajeError(e) ?? '', 'error'))} />
        <Texto v="nota" tono="tenue">
          Las llamadas de voz y video se hacen desde el PC.
        </Texto>
      </Hoja>
    </PantallaFija>
  );
}

const estilos = StyleSheet.create({
  lista: { padding: esp.e3, gap: 6, flexGrow: 1 },
  filaMsg: { flexDirection: 'row' },
  burbuja: { borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8, gap: 6, overflow: 'hidden' },
  mia: { borderBottomRightRadius: 5 },
  suya: { backgroundColor: colores.elevado, borderBottomLeftRadius: 5, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.borde },
  texto: { fontFamily: familias.regular, fontSize: 15.5, lineHeight: 21.5 },
  pie: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-end' },
  cita: { borderLeftWidth: 3, paddingLeft: 8, opacity: 0.95 },
  reacciones: { flexDirection: 'row', gap: 4, marginTop: -4 },
  reaccion: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: colores.popover, borderRadius: radio.pildora, paddingHorizontal: 7, paddingVertical: 2, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.borde },
  llamada: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 10, borderRadius: radio.pildora, backgroundColor: colores.sutil },
  compositor: { paddingHorizontal: esp.e3, paddingTop: esp.e2, gap: 6, backgroundColor: colores.materialGrueso, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colores.canto },
  respuesta: { flexDirection: 'row', alignItems: 'center', gap: esp.e2, paddingHorizontal: esp.e2 },
  barra: { flexDirection: 'row', alignItems: 'flex-end', gap: esp.e2 },
  entrada: { flex: 1, color: colores.texto, fontFamily: familias.regular, fontSize: 16, maxHeight: 130, minHeight: 40, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 9, borderRadius: 20, backgroundColor: colores.hundido, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.borde },
  enviar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colores.acentoFuerte, alignItems: 'center', justifyContent: 'center' },
  grabando: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: esp.e2, height: 40, paddingHorizontal: esp.e3, borderRadius: 20, backgroundColor: colores.errorSuave },
  puntoRojo: { width: 10, height: 10, borderRadius: 5, backgroundColor: colores.error },
});
