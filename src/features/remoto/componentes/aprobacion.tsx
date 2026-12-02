import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Aviso, Boton, Campo, colores, esp, familias, haptica, Icono, Pulsable, radio, Texto } from '@/diseno';

import { clienteRemoto, ErrorRemoto } from '../cliente';
import type { SolicitudPendiente } from '../protocolo';

type Props = {
  equipoId: string;
  nombreEquipo: string;
  solicitud: SolicitudPendiente;
  /** Un campo de la tarjeta tomó el foco: quien la contiene la desplaza para que el teclado no tape la contraseña ni los botones. */
  alEnfocar?: () => void;
};

/**
 * Aprobación pedida por el Asistente (como `ModalSolicitud` del escritorio). Aprobar exige la contraseña del usuario del PC (se
 * verifica en el PC, no en el servidor); rechazar no. Las preguntas con opciones se contestan aquí mismo.
 */
export function Aprobacion({ equipoId, nombreEquipo, solicitud, alEnfocar }: Props) {
  const [password, setPassword] = useState('');
  const [respuestas, setRespuestas] = useState<Record<string, string>>({});
  const [comentario, setComentario] = useState('');
  const [ocupado, setOcupado] = useState<'aprobar' | 'rechazar' | null>(null);
  const [error, setError] = useState('');

  const preguntas = solicitud.preguntas ?? [];
  const faltaRespuesta = preguntas.some((p) => !respuestas[p.pregunta]);
  const peligro = !!solicitud.destructivo || !!solicitud.sudo;
  const color = peligro ? colores.error : colores.aviso;

  const responder = async (aprobado: boolean) => {
    setError('');
    if (aprobado && !password) return setError(`Escribe la contraseña de ${nombreEquipo}.`);
    setOcupado(aprobado ? 'aprobar' : 'rechazar');
    try {
      await clienteRemoto.pedir(equipoId, 'responder', {
        solicitudId: solicitud.solicitudId,
        aprobado,
        ...(aprobado ? { password } : {}),
        ...(preguntas.length ? { respuestas } : {}),
        ...(comentario.trim() ? { comentario: comentario.trim() } : {}),
      });
      setPassword('');
      if (aprobado) haptica.exito();
    } catch (e) {
      haptica.error();
      setError(e instanceof ErrorRemoto || e instanceof Error ? e.message : 'No se pudo responder.');
    } finally {
      setOcupado(null);
    }
  };

  const titulo = solicitud.sudo
    ? 'Comando con sudo'
    : solicitud.credenciales
      ? 'Acceso a credenciales'
      : solicitud.clase === 'pregunta'
        ? 'El Asistente pregunta'
        : solicitud.destructivo
          ? 'Acción destructiva'
          : 'Aprobación pendiente';

  return (
    <View style={[estilos.tarjeta, { borderColor: peligro ? 'rgba(248,113,113,0.45)' : 'rgba(251,191,36,0.4)' }]} testID="aprobacion">
      <View style={estilos.cab}>
        <View style={[estilos.icono, { backgroundColor: peligro ? colores.errorSuave : colores.avisoSuave }]}>
          <Icono nombre={solicitud.sudo || solicitud.credenciales ? 'candado' : peligro ? 'alerta' : 'escudo'} tam={17} color={color} />
        </View>
        <View style={estilos.flex}>
          <Texto v="destacado" color={color}>
            {titulo}
          </Texto>
          {!!solicitud.herramienta && (
            <Texto v="nota" tono="tenue">
              {solicitud.herramienta}
            </Texto>
          )}
        </View>
      </View>
      {/* Con tope y scroll propio: la tarjeta va en el pie fijo del chat y un `Write` largo dejaba la contraseña y los botones fuera de la pantalla. */}
      <ScrollView style={estilos.contenido} nestedScrollEnabled>
        <Texto selectable>{solicitud.contenido}</Texto>
      </ScrollView>
      {!!solicitud.detalle && (
        <ScrollView style={estilos.detalle} nestedScrollEnabled>
          <Text selectable style={estilos.mono}>
            {solicitud.detalle}
          </Text>
        </ScrollView>
      )}
      {preguntas.map((p) => (
        <View key={p.pregunta} style={estilos.pregunta}>
          <Texto v="pie" peso="seminegrita">
            {p.pregunta}
          </Texto>
          {p.opciones.map((o) => {
            const elegida = respuestas[p.pregunta] === o.etiqueta;
            return (
              <Pulsable
                key={o.etiqueta}
                accessibilityRole="radio"
                accessibilityState={{ selected: elegida }}
                onPress={() => {
                  haptica.seleccion();
                  setRespuestas((r) => ({ ...r, [p.pregunta]: o.etiqueta }));
                }}
                style={[estilos.opcion, elegida && { borderColor: colores.acentoBorde, backgroundColor: colores.acentoSuave }]}>
                <Texto v="pie" peso="medio" tono={elegida ? 'claro' : 'texto'}>
                  {o.etiqueta}
                </Texto>
                {!!o.descripcion && (
                  <Texto v="nota" tono="suave">
                    {o.descripcion}
                  </Texto>
                )}
              </Pulsable>
            );
          })}
        </View>
      ))}
      <Campo etiqueta="Comentario para el Asistente (opcional)" value={comentario} onChangeText={setComentario} placeholder="Por qué, o qué hacer en su lugar" editable={!ocupado} onFocus={alEnfocar} />
      <Campo
        etiqueta={`Contraseña de ${nombreEquipo}`}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        revelable
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="Contraseña del usuario del PC"
        editable={!ocupado}
        onFocus={alEnfocar}
        ayuda="Solo para aprobar. Se comprueba en el PC."
        testID="aprobacion-password"
      />
      {!!error && <Aviso texto={error} />}
      <View style={estilos.acciones}>
        <Boton titulo="Rechazar" style={estilos.flex} onPress={() => void responder(false)} cargando={ocupado === 'rechazar'} disabled={!!ocupado} testID="aprobacion-rechazar" />
        <Boton titulo="Aprobar" variante={peligro ? 'peligro' : 'primario'} style={estilos.flex} onPress={() => void responder(true)} cargando={ocupado === 'aprobar'} disabled={!!ocupado || faltaRespuesta} testID="aprobacion-aprobar" />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { borderWidth: 1, borderRadius: radio.xl, padding: esp.e4, gap: esp.e3, backgroundColor: colores.popover },
  cab: { flexDirection: 'row', alignItems: 'center', gap: esp.e3 },
  icono: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  contenido: { maxHeight: 180 },
  detalle: { maxHeight: 150, borderRadius: radio.base, backgroundColor: colores.terminalFondo, padding: esp.e3 },
  mono: { fontFamily: familias.mono, fontSize: 12, lineHeight: 17, color: colores.terminalTexto },
  pregunta: { gap: 6 },
  opcion: { borderWidth: StyleSheet.hairlineWidth, borderColor: colores.borde, borderRadius: radio.base, padding: esp.e3, gap: 2, backgroundColor: colores.sutil },
  acciones: { flexDirection: 'row', gap: esp.e2 },
});
