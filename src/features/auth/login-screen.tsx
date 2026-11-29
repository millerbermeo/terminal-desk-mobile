import { zodResolver } from '@hookform/resolvers/zod';
import * as Haptics from 'expo-haptics';
import { useRef, useState, type ComponentRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Alert, Button, TextField, ThemedText, ThemedView } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { ServerPicker } from '@/features/server/components/server-picker';
import { useServerStore, useServerUrl } from '@/features/server/server-store';
import { useTheme } from '@/hooks/use-theme';
import { useAuthStore } from '@/stores/auth-store';

import { loginSchema, type LoginInput } from './auth-schemas';
import { useLogin } from './hooks/use-login';

const MODE_LABEL = { local: 'Local', production: 'Producción', custom: 'Personalizado' } as const;

export function LoginScreen() {
  const theme = useTheme();
  const serverUrl = useServerUrl();
  const serverMode = useServerStore((s) => s.mode);
  const lastEmail = useAuthStore((s) => s.lastEmail);
  const [pickingServer, setPickingServer] = useState(!serverUrl);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const login = useLogin();

  const { control, handleSubmit, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: lastEmail, password: '' },
    mode: 'onTouched',
  });

  const onSubmit = handleSubmit((values) => {
    login.mutate(values, {
      onSuccess: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined),
      onError: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined),
    });
  });

  return (
    <ThemedView style={styles.root}>
      <SafeAreaView style={styles.root}>
        <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.header}>
              <View style={styles.logo}>
                <ThemedText style={styles.logoText}>{'>_'}</ThemedText>
              </View>
              <ThemedText type="subtitle">Inicia sesión</ThemedText>
              <ThemedText themeColor="textSecondary">Entra con tu cuenta de Odesk.</ThemedText>
            </View>

            <ThemedView type="backgroundElement" style={styles.serverCard}>
              {pickingServer ? (
                <ServerPicker onDone={() => setPickingServer(false)} />
              ) : (
                <View style={styles.serverRow}>
                  <View style={styles.flex}>
                    <ThemedText type="small" themeColor="textSecondary">
                      Servidor · {MODE_LABEL[serverMode]}
                    </ThemedText>
                    <ThemedText type="smallBold" numberOfLines={1}>
                      {serverUrl ?? 'Sin configurar'}
                    </ThemedText>
                  </View>
                  <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setPickingServer(true)}>
                    <ThemedText type="smallBold" style={{ color: Colors.primary }}>
                      Cambiar
                    </ThemedText>
                  </Pressable>
                </View>
              )}
            </ThemedView>

            {!pickingServer && (
              <View style={styles.form}>
                <Controller
                  control={control}
                  name="email"
                  render={({ field, fieldState }) => (
                    <TextField
                      label="Correo"
                      value={field.value}
                      onChangeText={field.onChange}
                      onBlur={field.onBlur}
                      error={fieldState.error?.message}
                      placeholder="tu@correo.com"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                      keyboardType="email-address"
                      textContentType="username"
                      returnKeyType="next"
                      onSubmitEditing={() => passwordRef.current?.focus()}
                      editable={!login.isPending}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="password"
                  render={({ field, fieldState }) => (
                    <TextField
                      ref={passwordRef}
                      label="Contraseña"
                      value={field.value}
                      onChangeText={field.onChange}
                      onBlur={field.onBlur}
                      error={fieldState.error?.message}
                      placeholder="••••••••"
                      secureTextEntry
                      revealable
                      autoCapitalize="none"
                      autoComplete="current-password"
                      textContentType="password"
                      returnKeyType="go"
                      onSubmitEditing={() => onSubmit()}
                      editable={!login.isPending}
                    />
                  )}
                />

                {login.error && <Alert message={login.error.message} />}

                <Button
                  title="Entrar"
                  onPress={() => onSubmit()}
                  loading={login.isPending}
                  disabled={formState.isSubmitting || !serverUrl}
                />
                <ThemedText type="small" style={[styles.footnote, { color: theme.textSecondary }]}>
                  ¿No tienes cuenta? Créala desde la app de escritorio.
                </ThemedText>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.four,
    justifyContent: 'center',
  },
  header: { gap: Spacing.two },
  logo: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  logoText: { color: '#ffffff', fontWeight: 700, fontSize: 20 },
  serverCard: { padding: Spacing.three, borderRadius: 16 },
  serverRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  form: { gap: Spacing.three },
  footnote: { textAlign: 'center' },
});

