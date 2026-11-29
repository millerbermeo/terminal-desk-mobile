import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Alert, Button, TextField, ThemedText, ThemedView } from '@/components/ui';
import { Spacing } from '@/constants/theme';

import { clienteRemoto } from '../cliente';

/** Vincular un escritorio: escanear el QR que muestra Odesk Code (o pegar el código). */
export function VincularScreen() {
  const [permiso, pedirPermiso] = useCameraPermissions();
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const usado = useRef(false);
  const camara = Platform.OS !== 'web';

  const vincular = async (texto: string) => {
    if (ocupado || !texto.trim()) return;
    setOcupado(true);
    setError('');
    try {
      const { equipoId } = await clienteRemoto.vincular(texto);
      router.replace({ pathname: '/equipo/[id]', params: { id: equipoId } });
    } catch (e) {
      usado.current = false;
      setError(e instanceof Error ? e.message : 'No se pudo vincular.');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <ThemedView style={styles.root}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
          <ThemedText themeColor="textSecondary">
            En el PC: Odesk Code → «Control desde el celular» → «Mostrar código QR». Usa la misma cuenta en los dos.
          </ThemedText>

          {camara &&
            (permiso?.granted ? (
              <View style={styles.camara}>
                <CameraView
                  style={StyleSheet.absoluteFill}
                  facing="back"
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={({ data }) => {
                    if (usado.current) return;
                    usado.current = true;
                    void vincular(data);
                  }}
                />
              </View>
            ) : (
              <Button title="Permitir la cámara para escanear" onPress={() => void pedirPermiso()} />
            ))}

          <ThemedText type="smallBold">{camara ? 'O pega el código' : 'Pega el código que muestra Odesk Code'}</ThemedText>
          <TextField
            label="Código de vinculación"
            value={codigo}
            onChangeText={setCodigo}
            placeholder="odesk://vincular?..."
            autoCapitalize="none"
            autoCorrect={false}
            multiline
            style={styles.codigo}
            testID="codigo-vinculacion"
          />
          {!!error && <Alert message={error} />}
          <Button title="Vincular" onPress={() => void vincular(codigo)} loading={ocupado} disabled={!codigo.trim()} testID="vincular" />
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  contenido: { padding: Spacing.four, gap: Spacing.three, width: '100%', maxWidth: 560, alignSelf: 'center' },
  camara: { width: '100%', aspectRatio: 1, borderRadius: 20, overflow: 'hidden', backgroundColor: '#000' },
  codigo: { minHeight: 80, textAlignVertical: 'top', paddingTop: Spacing.two },
});
