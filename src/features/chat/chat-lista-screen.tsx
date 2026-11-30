import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { Aviso, Boton, BotonIcono, Campo, colores, esp, Esqueletos, Fila, Grupo, HojaAcciones, Icono, Insignia, Opcion, Pantalla, Pulsable, Punto, Segmentado, Tarjeta, Texto, Vacio, type AccionHoja } from '@/diseno';
import type { ContactoChat, ConversacionChat, EstadoCifrado, PerfilChat, ResultadoBusqueda } from '@/escritorio/chat';
import { AvisoEquipo } from '@/features/remoto/componentes/aviso-equipo';
import { notificar, pedirTexto } from '@/features/remoto/contrasena-store';
import { mensajeError } from '@/features/remoto/herramientas';
import { useEquipoListo } from '@/features/remoto/hooks';
import { operar, useModulo, useOperar } from '@/features/remoto/modulos';
import { fechaCorta } from '@/features/remoto/pantallas/asistente-screen';
import { useIdEquipo } from '@/features/remoto/equipo-actual';

const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const COLORES_AVATAR = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#ef4444', '#84cc16'];

export function Avatar({ nombre, tam = 44, enLinea }: { nombre: string; tam?: number; enLinea?: boolean }) {
  const c = COLORES_AVATAR[[...nombre].reduce((a, ch) => a + ch.charCodeAt(0), 0) % COLORES_AVATAR.length]!;
  return (
    <View style={{ width: tam, height: tam }}>
      <View style={[estilos.avatar, { width: tam, height: tam, borderRadius: tam / 2, backgroundColor: `${c}33`, borderColor: `${c}66` }]}>
        <Texto v={tam > 40 ? 'destacado' : 'pie'} peso="seminegrita" color={c}>
          {(nombre.trim()[0] ?? '?').toUpperCase()}
        </Texto>
      </View>
      {enLinea && (
        <View style={estilos.enLinea}>
          <Punto color={colores.ok} tam={10} />
        </View>
      )}
    </View>
  );
}

export function textoUltimo(u: ConversacionChat['ultimo']): string {
  if (!u) return 'Sin mensajes';
  if (u.tipo === 'image') return 'Foto';
  if (u.tipo === 'audio') return 'Nota de voz';
  if (u.tipo === 'video') return 'Video';
  if (u.tipo === 'file') return 'Archivo';
  if (u.tipo === 'call') return 'Llamada';
  return u.texto;
}

const FRASE_MIN = 12;

/** Problema de la frase antes de mandarla al PC (allí se vuelve a comprobar): las mismas reglas que el escritorio. */
function problemaFrase(frase: string, repetida: string): string {
  if ([...frase.normalize('NFKC')].length < FRASE_MIN) return `Usa al menos ${FRASE_MIN} caracteres (mejor varias palabras).`;
  if (new Set(frase.toLowerCase()).size < 5) return 'La frase es demasiado simple.';
  if (frase !== repetida) return 'Las dos frases no coinciden.';
  return '';
}

/**
 * El cifrado de extremo a extremo del chat vive en el PC: aquí se crean sus claves (primera vez), se abren con la frase de
 * seguridad o, si se olvidó, se crean unas nuevas sabiendo lo que se pierde. Como `ConfigurarCifrado` del escritorio: al crear
 * se repite la frase y se confirma que no se puede recuperar.
 */
export function ConfigurarCifrado({ equipoId, estado, alListo }: { equipoId: string; estado: EstadoCifrado; alListo: () => void }) {
  const [modo, setModo] = useState<'normal' | 'olvido'>('normal');
  const [frase, setFrase] = useState('');
  const [repetida, setRepetida] = useState('');
  const [entendido, setEntendido] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const crear = estado.estado === 'sin-claves' || modo === 'olvido';
  const enviar = async () => {
    setError('');
    if (crear) {
      const p = problemaFrase(frase, repetida);
      if (p) return setError(p);
      if (!entendido) return setError('Confirma que guardarás la frase en un lugar seguro.');
    }
    const op = modo === 'olvido' ? 'cifradoRestablecer' : crear ? 'cifradoCrear' : 'cifradoDesbloquear';
    setOcupado(true);
    try {
      await operar(equipoId, 'chat', op, { frase }, 90_000);
      Keyboard.dismiss();
      notificar(op === 'cifradoCrear' ? 'Cifrado activado.' : op === 'cifradoDesbloquear' ? 'Claves abiertas en el PC.' : 'Claves nuevas creadas.');
      setFrase('');
      setRepetida('');
      setEntendido(false);
      setModo('normal');
      alListo();
    } catch (e) {
      const m = mensajeError(e);
      if (m) setError(m);
    } finally {
      setOcupado(false);
    }
  };
  const cambiarModo = () => {
    setModo((m) => (m === 'olvido' ? 'normal' : 'olvido'));
    setError('');
    setFrase('');
    setRepetida('');
    setEntendido(false);
  };
  return (
    <Tarjeta tono={modo === 'olvido' ? 'aviso' : 'acento'}>
      <View style={estilos.fila}>
        <Icono nombre={modo === 'olvido' ? 'alerta' : 'candado'} tam={20} color={modo === 'olvido' ? colores.aviso : colores.acento} />
        <Texto v="destacado" style={{ flex: 1 }}>
          {modo === 'olvido' ? 'Crear claves nuevas' : crear ? 'Activa el cifrado de extremo a extremo' : 'Abre tus chats cifrados'}
        </Texto>
      </View>
      <Texto v="pie" tono="suave">
        {modo === 'olvido'
          ? 'Sin tu frase nadie puede abrir tus claves actuales, tampoco nosotros. Si creas unas nuevas, los mensajes cifrados anteriores dejarán de poder leerse en los equipos que no tengan tu clave, y tus contactos verán que tu clave de seguridad cambió.'
          : crear
            ? 'Tus mensajes, archivos y notas de voz se cifran en el PC y solo los puede abrir la otra persona. El servidor guarda una copia de tu clave cerrada con una frase de seguridad que solo tú conoces: la necesitarás para leer tus chats en otro equipo.'
            : estado.cambioEnOtroEquipo
              ? 'Tu clave de cifrado cambió desde otro equipo. Escribe tu frase de seguridad para usar la nueva en este PC.'
              : 'Escribe tu frase de seguridad para abrir tus claves en este PC.'}
      </Texto>
      <Campo value={frase} onChangeText={setFrase} placeholder={crear ? 'Frase de seguridad nueva' : 'Frase de seguridad'} secureTextEntry revelable autoCapitalize="none" autoCorrect={false} maxLength={200} testID="chat-frase" />
      {crear && (
        <>
          <Campo value={repetida} onChangeText={setRepetida} placeholder="Repite la frase" secureTextEntry revelable autoCapitalize="none" autoCorrect={false} maxLength={200} testID="chat-frase-2" />
          <Opcion titulo="Entiendo que si la olvido no hay forma de recuperarla." valor={entendido} alCambiar={setEntendido} testID="chat-frase-entendido" />
        </>
      )}
      {!estado.llaveroSeguro && (
        <Texto v="nota" tono="tenue">
          Ese PC no tiene un llavero seguro del sistema: la clave no se guarda en disco y habrá que escribir la frase cada vez que se abra Odesk Code.
        </Texto>
      )}
      {!!error && <Aviso texto={error} />}
      <Boton
        titulo={modo === 'olvido' ? 'Crear claves nuevas' : crear ? 'Activar cifrado' : 'Abrir claves'}
        variante={modo === 'olvido' ? 'peligro' : 'primario'}
        disabled={!frase}
        cargando={ocupado}
        onPress={() => void enviar()}
        testID="chat-frase-aceptar"
      />
      {estado.estado === 'bloqueado' && (
        <Pulsable onPress={cambiarModo} disabled={ocupado} hitSlop={8}>
          <Texto v="nota" tono={modo === 'olvido' ? 'claro' : 'error'} centro>
            {modo === 'olvido' ? 'Volver: recuerdo mi frase' : 'Olvidé mi frase'}
          </Texto>
        </Pulsable>
      )}
    </Tarjeta>
  );
}

/** Pestaña Chat: conversaciones con otras cuentas (mensajes, archivos y notas de voz; las llamadas se contestan en el PC). */
export function ChatListaScreen() {
  const id = useIdEquipo();
  const { listo, nombre } = useEquipoListo(id);
  const cifrado = useModulo<EstadoCifrado>(id, 'chat', 'cifrado', {}, { activo: listo });
  const estado = useModulo<{ conexion: string }>(id, 'chat', 'estado', {}, { activo: listo, cada: 20_000 });
  const perfil = useModulo<PerfilChat>(id, 'chat', 'perfil', {}, { activo: listo });
  const conversaciones = useModulo<{ conversaciones: ConversacionChat[] }>(id, 'chat', 'conversaciones', {}, { activo: listo, cada: 30_000, mantener: true });
  const contactos = useModulo<{ contactos: ContactoChat[]; bloqueados: unknown[] }>(id, 'chat', 'contactos', {}, { activo: listo });
  const accion = useOperar(id);
  const [filtro, setFiltro] = useState<'todos' | 'noLeidos' | 'archivados'>('todos');
  const [buscar, setBuscar] = useState('');
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const busqueda = useModulo<{ resultados: ResultadoBusqueda[] }>(id, 'chat', 'buscar', { q: buscar.trim() }, { activo: listo && buscar.trim().length > 1 });

  const lista = useMemo(() => {
    const q = sinAcentos(buscar.trim());
    return (conversaciones.data?.conversaciones ?? [])
      .filter((c) => (filtro === 'archivados' ? c.archivada : !c.archivada) && (filtro !== 'noLeidos' || c.noLeidos > 0))
      .filter((c) => !q || sinAcentos(`${c.otro.nombre} ${c.otro.email}`).includes(q))
      .sort((a, b) => Date.parse(b.actividad) - Date.parse(a.actividad));
  }, [conversaciones.data, filtro, buscar]);
  const solicitudes = (contactos.data?.contactos ?? []).filter((c) => c.estado === 'recibida').length;
  const nombreDe = (uid: string) => (conversaciones.data?.conversaciones ?? []).find((c) => c.otro.id === uid)?.otro.nombre;

  const abrir = (c: ConversacionChat) => router.push({ pathname: '/equipo/[id]/mensajes', params: { id, conv: c.id, nombre: c.otro.nombre, usuario: c.otro.id } });
  const nuevo = () => {
    const aceptados = (contactos.data?.contactos ?? []).filter((c) => c.estado === 'aceptado');
    setHoja({
      titulo: 'Nuevo chat',
      acciones: [
        ...aceptados.map((c) => ({
          titulo: c.usuario.nombre,
          detalle: c.usuario.email,
          icono: 'usuario' as const,
          alPulsar: async () => {
            try {
              const r = await operar<{ id: string }>(id, 'chat', 'abrirConversacion', { usuarioId: c.usuario.id });
              router.push({ pathname: '/equipo/[id]/mensajes', params: { id, conv: r.id, nombre: c.usuario.nombre, usuario: c.usuario.id } });
            } catch (e) {
              const m = mensajeError(e);
              if (m) notificar(m, 'error');
            }
          },
        })),
        { titulo: 'Añadir un contacto', detalle: 'Por correo: le llega una solicitud', icono: 'personaMas', alPulsar: () => router.push({ pathname: '/equipo/[id]/contactos', params: { id } }) },
      ],
    });
  };
  const ajustes = (c: ConversacionChat): AccionHoja[] => [
    { titulo: c.silenciada ? 'Activar avisos' : 'Silenciar', icono: c.silenciada ? 'campanaChat' : 'campanaNo', alPulsar: () => void accion.mutateAsync({ modulo: 'chat', op: 'ajustes', entrada: { conversacionId: c.id, silenciada: !c.silenciada } }).catch((e) => notificar(mensajeError(e) ?? '', 'error')) },
    { titulo: c.archivada ? 'Desarchivar' : 'Archivar', icono: 'archivar', alPulsar: () => void accion.mutateAsync({ modulo: 'chat', op: 'ajustes', entrada: { conversacionId: c.id, archivada: !c.archivada } }).catch((e) => notificar(mensajeError(e) ?? '', 'error')) },
    { titulo: 'Vaciar la conversación', detalle: 'Solo para ti', icono: 'escoba', peligro: true, alPulsar: () => void accion.mutateAsync({ modulo: 'chat', op: 'vaciar', entrada: { conversacionId: c.id } }).then(() => notificar('Conversación vaciada.')).catch((e) => { const m = mensajeError(e); if (m) notificar(m, 'error'); }) },
  ];

  const conexion = estado.data?.conexion;
  return (
    <Pantalla
      titulo="Chat"
      subtitulo={`${perfil.data?.nombre ?? 'Tú'} · en ${nombre}`}
      conPestanas
      atras={false}
      acciones={
        <>
          <View>
            <BotonIcono icono="contactos" etiqueta="Contactos" onPress={() => router.push({ pathname: '/equipo/[id]/contactos', params: { id } })} testID="chat-contactos" />
            {solicitudes > 0 && (
              <View style={estilos.insignia}>
                <Insignia valor={solicitudes} tono="error" />
              </View>
            )}
          </View>
          <BotonIcono icono="editar" etiqueta="Nuevo chat" onPress={nuevo} disabled={!listo} testID="chat-nuevo" />
        </>
      }
      refrescando={conversaciones.isRefetching}
      alRefrescar={() => {
        void conversaciones.refetch();
        void contactos.refetch();
        void cifrado.refetch();
      }}
      testID="pantalla-chat">
      <AvisoEquipo id={id} />
      {conexion && conexion !== 'conectado' && <Aviso tono="aviso" texto={conexion === 'conectando' ? 'El PC se está conectando al chat…' : 'El PC no está conectado al chat del servidor.'} />}
      {cifrado.data && cifrado.data.estado !== 'listo' && <ConfigurarCifrado equipoId={id} estado={cifrado.data} alListo={() => (void cifrado.refetch(), void conversaciones.refetch())} />}

      <View style={{ gap: esp.e3 }}>
        <Campo icono="buscar" placeholder="Buscar chats y mensajes" value={buscar} onChangeText={setBuscar} autoCorrect={false} testID="chat-buscar" />
        <Segmentado
          opciones={[
            { valor: 'todos', etiqueta: 'Todos' },
            { valor: 'noLeidos', etiqueta: 'No leídos' },
            { valor: 'archivados', etiqueta: 'Archivados' },
          ]}
          valor={filtro}
          alCambiar={setFiltro}
        />
      </View>

      {conversaciones.isLoading && listo ? (
        <Esqueletos n={6} alto={64} />
      ) : !lista.length && !buscar ? (
        <Vacio icono="burbujas" titulo={filtro === 'todos' ? 'Sin conversaciones' : 'Nada por aquí'} texto="Escribe a tus contactos de Odesk: mensajes, fotos, archivos y notas de voz cifrados de extremo a extremo." accion="Nuevo chat" alAccion={nuevo} />
      ) : (
        <Grupo>
          {lista.map((c) => {
            const mio = c.ultimo?.emisorId === perfil.data?.id;
            const leido = mio && c.ultimo && c.leidoPorOtro >= c.ultimo.seq;
            return (
              <Pulsable key={c.id} resaltar escala={1} onPress={() => abrir(c)} onLongPress={() => setHoja({ titulo: c.otro.nombre, acciones: ajustes(c) })} testID={`chat-${c.id}`}>
                <View style={estilos.conv}>
                  <Avatar nombre={c.otro.nombre} enLinea={c.otro.enLinea} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={estilos.fila}>
                      <Texto v="destacado" peso={c.noLeidos ? 'seminegrita' : 'medio'} numberOfLines={1} style={{ flex: 1 }}>
                        {c.otro.nombre}
                      </Texto>
                      <Texto v="nota" tono={c.noLeidos ? 'acento' : 'tenue'}>
                        {c.ultimo ? fechaCorta(c.ultimo.creado) : ''}
                      </Texto>
                    </View>
                    <View style={estilos.fila}>
                      {mio && <Icono nombre="check" tam={14} color={leido ? colores.acento : colores.textoTenue} />}
                      <Texto v="pie" tono={c.noLeidos ? 'texto' : 'suave'} numberOfLines={1} style={{ flex: 1 }}>
                        {textoUltimo(c.ultimo)}
                      </Texto>
                      {c.silenciada && <Icono nombre="campanaNo" tam={14} color={colores.textoTenue} />}
                      {c.noLeidos > 0 && <Insignia valor={c.noLeidos} />}
                    </View>
                  </View>
                </View>
              </Pulsable>
            );
          })}
        </Grupo>
      )}

      {buscar.trim().length > 1 && (busqueda.data?.resultados.length ?? 0) > 0 && (
        <Grupo>
          {busqueda.data!.resultados.slice(0, 30).map((r) => (
            <Fila key={r.id} icono="buscarChat" titulo={r.texto} detalle={`${nombreDe(r.emisorId) ?? (r.emisorId === perfil.data?.id ? 'Tú' : 'Contacto')} · ${fechaCorta(r.creado)}`} alPulsar={() => router.push({ pathname: '/equipo/[id]/mensajes', params: { id, conv: r.conversacionId } })} />
          ))}
        </Grupo>
      )}

      {perfil.data && (
        <Tarjeta>
          <View style={estilos.perfil}>
            <Avatar nombre={perfil.data.nombre} tam={36} />
            <View style={{ flex: 1 }}>
              <Texto v="pie" peso="medio" numberOfLines={1}>
                {perfil.data.nombre}
              </Texto>
              <Texto v="nota" tono="tenue" numberOfLines={1}>
                {perfil.data.email}
              </Texto>
            </View>
            <BotonIcono
              icono="lapiz"
              etiqueta="Cambiar mi nombre"
              fondo={false}
              onPress={async () => {
                const n = await pedirTexto({ titulo: 'Tu nombre en el chat', etiqueta: 'Nombre (vacío = el de tu correo)', inicial: perfil.data?.nombrePropio ?? '', aceptar: 'Guardar' });
                if (n !== undefined) await accion.mutateAsync({ modulo: 'chat', op: 'guardarPerfil', entrada: { nombre: n.trim() || null } }).catch((e) => notificar(mensajeError(e) ?? '', 'error'));
              }}
            />
          </View>
          {/* como el escritorio (Contactos → tu perfil): un ajuste con su texto, no un chip que cambia al tocarlo */}
          <Opcion
            titulo="Mostrar cuándo estoy en línea y mi última conexión"
            valor={perfil.data.mostrarPresencia}
            alCambiar={(mostrarPresencia) => void accion.mutateAsync({ modulo: 'chat', op: 'guardarPerfil', entrada: { mostrarPresencia } }).catch((e) => notificar(mensajeError(e) ?? '', 'error'))}
            testID="chat-presencia"
          />
        </Tarjeta>
      )}
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  conv: { flexDirection: 'row', alignItems: 'center', gap: esp.e3, paddingHorizontal: esp.e4, paddingVertical: 12 },
  avatar: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  enLinea: { position: 'absolute', right: 0, bottom: 0, borderWidth: 2, borderColor: colores.fondo, borderRadius: 8 },
  insignia: { position: 'absolute', top: -6, right: -6 },
  perfil: { flexDirection: 'row', alignItems: 'center', gap: esp.e3 },
});
