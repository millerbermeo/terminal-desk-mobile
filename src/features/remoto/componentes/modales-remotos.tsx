import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';

import { Alert, Button, TextField, ThemedText, ThemedView } from '@/components/ui';
import { Spacing } from '@/constants/theme';

import { responderModal, useModales } from '../contrasena-store';

/** Pinta el modal pedido con `pedirContrasena` / `pedirTexto` (uno a la vez). Va una vez en el layout de la app. */
export function ModalesRemotos() {
  const actual = useModales((s) => s.actual);
  // Una petición nueva (otro `n`) vuelve a montar el contenido: el campo empieza con su valor inicial.
  return actual ? <Contenido key={actual.n} actual={actual} /> : null;
}

function Contenido({ actual }: { actual: NonNullable<ReturnType<typeof useModales.getState>['actual']> }) {
  const [valor, setValor] = useState(actual.tipo === 'texto' ? (actual.inicial ?? '') : '');
  const esContrasena = actual.tipo === 'contrasena';
  const listo = valor.trim().length > 0;
  const aceptar = () => listo && responderModal(esContrasena ? valor : valor.trim());

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => responderModal(undefined)}>
      <KeyboardAvoidingView behavior="padding" style={styles.fondo}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => responderModal(undefined)} accessibilityLabel="Cancelar" />
        <ThemedView style={styles.caja}>
          <ThemedText type="subtitle">{esContrasena ? 'Contraseña del PC' : actual.titulo}</ThemedText>
          {esContrasena && <ThemedText themeColor="textSecondary">{actual.aviso}</ThemedText>}
          <TextField
            label={esContrasena ? 'Contraseña del usuario del PC' : actual.etiqueta}
            value={valor}
            onChangeText={setValor}
            {...(esContrasena ? { secureTextEntry: true, revealable: true } : {})}
            placeholder={esContrasena ? undefined : actual.placeholder}
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            onSubmitEditing={aceptar}
            testID={esContrasena ? 'modal-contrasena' : 'modal-texto'}
          />
          {esContrasena && !!actual.error && <Alert message={actual.error} />}
          <View style={styles.acciones}>
            <Button title="Cancelar" variant="secondary" style={styles.flex} onPress={() => responderModal(undefined)} />
            <Button
              title={esContrasena ? 'Confirmar' : (actual.aceptar ?? 'Aceptar')}
              style={styles.flex}
              onPress={aceptar}
              disabled={!listo}
              testID="modal-aceptar"
            />
          </View>
        </ThemedView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, justifyContent: 'center', padding: Spacing.four, backgroundColor: 'rgba(0,0,0,0.45)' },
  caja: { borderRadius: 20, padding: Spacing.four, gap: Spacing.three, width: '100%', maxWidth: 480, alignSelf: 'center' },
  acciones: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
});
