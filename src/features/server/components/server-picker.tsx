import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Alert, Button, TextField, ThemedText } from '@/components/ui';
import { env } from '@/config/env';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ApiError } from '@/services/api';

import { probeServer } from '../server-api';
import { resolveServerUrl, useServerStore, type ServerMode } from '../server-store';
import { isSecureServer, normalizeServerUrl, validateServerUrl } from '../server-url';

const OPTIONS: { mode: ServerMode; label: string }[] = [
  { mode: 'local', label: 'Local' },
  { mode: 'production', label: 'Producción' },
  { mode: 'custom', label: 'Otra URL' },
];

type ServerPickerProps = { onDone: () => void };

/** Elige a qué API conectarse: local, producción o una URL escrita a mano. Prueba la conexión antes de guardar. */
export function ServerPicker({ onDone }: ServerPickerProps) {
  const theme = useTheme();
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
      <View style={[styles.segment, { backgroundColor: theme.backgroundElement }]}>
        {OPTIONS.map((o) => {
          const selected = o.mode === mode;
          return (
            <Pressable
              key={o.mode}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => {
                setMode(o.mode);
                setError('');
              }}
              style={[styles.segmentItem, selected && { backgroundColor: theme.background }]}>
              <ThemedText type="smallBold" style={{ color: selected ? Colors.primary : theme.textSecondary }}>
                {o.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      {mode === 'custom' ? (
        <TextField
          label="Dirección del servidor"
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
        />
      ) : (
        <ThemedText type="small" themeColor="textSecondary">
          {url ?? 'No configurado. Define EXPO_PUBLIC_API_URL_PRODUCTION en .env.'}
        </ThemedText>
      )}

      {mode === 'local' && (
        <ThemedText type="small" themeColor="textSecondary">
          En un teléfono físico usa la IP de tu PC en la red (ej. http://192.168.1.10:3000), no localhost. Puedes
          cambiarla en .env o elegir «Otra URL».
        </ThemedText>
      )}

      {!!url && !validateServerUrl(url) && !isSecureServer(normalizeServerUrl(url)) && (
        <Alert message="Este servidor no usa https y no está en tu red local: no se podrá iniciar sesión." />
      )}
      {!!error && <Alert message={error} />}

      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" onPress={onDone} style={styles.flex} disabled={testing} />
        <Button title="Usar este servidor" onPress={save} loading={testing} style={styles.flex} />
      </View>
      {env.appEnv !== 'production' && (
        <ThemedText type="small" themeColor="textSecondary">
          Al cambiar de servidor se prueba la conexión antes de guardarlo.
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: Spacing.three },
  segment: { flexDirection: 'row', borderRadius: 12, padding: Spacing.one, gap: Spacing.one },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: Spacing.two, borderRadius: 9 },
  actions: { flexDirection: 'row', gap: Spacing.two },
  flex: { flex: 1 },
});
