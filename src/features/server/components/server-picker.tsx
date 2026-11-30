import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Aviso, Boton, Campo, esp, Segmentado, Texto } from '@/diseno';
import { ApiError } from '@/services/api';

import { probeServer } from '../server-api';
import { resolveServerUrl, useServerStore, type ServerMode } from '../server-store';
import { isSecureServer, normalizeServerUrl, validateServerUrl } from '../server-url';

/** Elige a qué API conectarse: local, producción o una URL escrita a mano. Prueba la conexión antes de guardar. */
export function ServerPicker({ onDone }: { onDone: () => void }) {
  const store = useServerStore();
  const [mode, setMode] = useState<ServerMode>(store.mode);
  const [customUrl, setCustomUrl] = useState(store.customUrl);
  const [error, setError] = useState('');
  const [testing, setTesting] = useState(false);
  const url = resolveServerUrl(mode, customUrl);

  const save = async () => {
    setError('');
    if (mode === 'custom') {
      const invalid = validateServerUrl(customUrl);
      if (invalid) return setError(invalid);
    }
    if (!url) return setError('Producción no está configurada (EXPO_PUBLIC_API_URL_PRODUCTION).');
    setTesting(true);
    try {
      await probeServer(url);
      store.setServer(mode, mode === 'custom' ? customUrl : undefined);
      onDone();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo conectar con el servidor.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <View style={styles.root}>
      <Texto v="destacado">Servidor</Texto>
      <Segmentado
        opciones={[
          { valor: 'local', etiqueta: 'Local' },
          { valor: 'production', etiqueta: 'Producción' },
          { valor: 'custom', etiqueta: 'Otra URL' },
        ]}
        valor={mode}
        alCambiar={(m) => {
          setMode(m);
          setError('');
        }}
      />
      {mode === 'custom' ? (
        <Campo
          etiqueta="Dirección del servidor"
          value={customUrl}
          onChangeText={(v) => {
            setCustomUrl(v);
            setError('');
          }}
          placeholder="https://api.midominio.com"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="done"
          onSubmitEditing={save}
          mono
        />
      ) : (
        <Texto v="codigo" tono="suave">
          {url ?? 'No configurado. Define EXPO_PUBLIC_API_URL_PRODUCTION en .env.'}
        </Texto>
      )}
      {mode === 'local' && (
        <Texto v="nota" tono="tenue">
          En un teléfono físico usa la IP de tu PC en la red (p. ej. http://192.168.1.10:3000) o conecta el celular por USB con «adb reverse tcp:3000 tcp:3000».
        </Texto>
      )}
      {!!url && !validateServerUrl(url) && !isSecureServer(normalizeServerUrl(url)) && <Aviso texto="Este servidor no usa https y no está en tu red local: no se podrá iniciar sesión." />}
      {!!error && <Aviso texto={error} />}
      <View style={styles.actions}>
        <Boton titulo="Cancelar" onPress={onDone} style={styles.flex} disabled={testing} />
        <Boton titulo="Usar" variante="primario" onPress={save} cargando={testing} style={styles.flex} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: esp.e3 },
  actions: { flexDirection: 'row', gap: esp.e2 },
  flex: { flex: 1 },
});
