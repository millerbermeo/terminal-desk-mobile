import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Aviso, Boton, Campo, Dialogo, esp, haptica, medida, Pulsable } from '@/diseno';

import { quitarAviso, responderModal, useAvisosBreves, useModales } from '../contrasena-store';

/** Pinta el modal pedido (`pedirContrasena`, `pedirTexto`, `pedirConfirmacion`) y los avisos breves. Va una vez en el layout. */
export function ModalesRemotos() {
  const actual = useModales((s) => s.actual);
  return (
    <>
      {/* Una petición nueva (otro `n`) vuelve a montar el contenido: el campo empieza con su valor inicial. */}
      {actual && <Contenido key={actual.n} actual={actual} />}
      <CapaAvisos />
    </>
  );
}

function Contenido({ actual }: { actual: NonNullable<ReturnType<typeof useModales.getState>['actual']> }) {
  const [valor, setValor] = useState(actual.tipo === 'texto' ? (actual.inicial ?? '') : '');
  if (actual.tipo === 'confirmar') {
    return (
      <Dialogo visible alCerrar={() => responderModal(undefined)} titulo={actual.titulo} texto={actual.texto} icono={actual.peligro ? 'alerta' : 'info'}>
        <View style={estilos.acciones}>
          <Boton titulo="Cancelar" style={estilos.flex} onPress={() => responderModal(undefined)} />
          <Boton
            titulo={actual.aceptar ?? 'Aceptar'}
            variante={actual.peligro ? 'peligro' : 'primario'}
            style={estilos.flex}
            onPress={() => {
              if (actual.peligro) haptica.aviso();
              responderModal('si');
            }}
            testID="modal-aceptar"
          />
        </View>
      </Dialogo>
    );
  }
  const esContrasena = actual.tipo === 'contrasena';
  const listo = valor.trim().length > 0;
  const aceptar = () => listo && responderModal(esContrasena ? valor : valor.trim());
  return (
    <Dialogo visible alCerrar={() => responderModal(undefined)} titulo={esContrasena ? 'Contraseña del PC' : actual.titulo} texto={esContrasena ? actual.aviso : undefined} icono={esContrasena ? 'candado' : undefined}>
      <Campo
        etiqueta={esContrasena ? 'Contraseña del usuario del PC' : actual.etiqueta}
        value={valor}
        onChangeText={setValor}
        {...(esContrasena ? { secureTextEntry: true, revelable: true } : {})}
        placeholder={esContrasena ? undefined : actual.placeholder}
        ayuda={esContrasena ? 'Se comprueba en el PC; no se guarda en el celular.' : actual.ayuda}
        error={esContrasena ? actual.error : undefined}
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        multiline={!esContrasena && actual.multilinea}
        mono={!esContrasena && actual.mono}
        style={!esContrasena && actual.multilinea ? { minHeight: 110 } : undefined}
        onSubmitEditing={actual.tipo === 'texto' && actual.multilinea ? undefined : aceptar}
        testID={esContrasena ? 'modal-contrasena' : 'modal-texto'}
      />
      <View style={estilos.acciones}>
        <Boton titulo="Cancelar" style={estilos.flex} onPress={() => responderModal(undefined)} />
        <Boton titulo={esContrasena ? 'Confirmar' : (actual.aceptar ?? 'Aceptar')} variante="primario" style={estilos.flex} onPress={aceptar} disabled={!listo} testID="modal-aceptar" />
      </View>
    </Dialogo>
  );
}

/** Avisos breves: suben desde abajo (sobre la barra de pestañas) y se van solos; tocarlos los cierra. */
function CapaAvisos() {
  const lista = useAvisosBreves((s) => s.lista);
  const insets = useSafeAreaInsets();
  if (!lista.length) return null;
  return (
    <View style={[estilos.capa, { bottom: insets.bottom + medida.pestanas + esp.e2 }]} pointerEvents="box-none">
      {lista.map((a) => (
        <Animated.View key={a.id} entering={FadeInDown.springify().damping(18)} exiting={FadeOutDown.duration(180)} layout={LinearTransition.springify().damping(20)}>
          <Pulsable onPress={() => quitarAviso(a.id)} escala={0.97} style={estilos.aviso}>
            {/* breve de verdad: la explicación va en la primera línea; el detalle de git o del PC no cabe en un aviso que se va solo */}
            <Aviso texto={a.texto} tono={a.tono} lineas={4} />
          </Pulsable>
        </Animated.View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  acciones: { flexDirection: 'row', gap: esp.e2, marginTop: esp.e1 },
  flex: { flex: 1 },
  capa: { position: 'absolute', left: esp.e4, right: esp.e4, gap: esp.e2, alignItems: 'stretch' },
  aviso: { borderRadius: 12, overflow: 'hidden', backgroundColor: '#16181f', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
});
