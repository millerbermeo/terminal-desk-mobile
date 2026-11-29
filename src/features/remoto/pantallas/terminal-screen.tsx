import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Alert, Button, ThemedText, ThemedView } from '@/components/ui';
import { Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { herramienta, mensajeError, useHerramienta } from '../herramientas';
import { useEquipoListo } from '../hooks';

const TECLAS: { tecla: string; etiqueta: string }[] = [
  { tecla: 'ctrl+c', etiqueta: 'Ctrl+C' },
  { tecla: 'enter', etiqueta: '⏎' },
  { tecla: 'arriba', etiqueta: '↑' },
  { tecla: 'abajo', etiqueta: '↓' },
  { tecla: 'tab', etiqueta: 'Tab' },
  { tecla: 'escape', etiqueta: 'Esc' },
  { tecla: 'ctrl+d', etiqueta: 'Ctrl+D' },
];

/**
 * Una terminal del PC: su salida (se relee cada segundo, sin colores) y un campo para escribir comandos y teclas. La primera
 * vez que se escribe, el PC pide su contraseña y deja escribir 15 min desde este celular.
 */
export function TerminalScreen() {
  const { id, pty, titulo } = useLocalSearchParams<{ id: string; pty: string; titulo?: string }>();
  const { listo } = useEquipoListo(id);
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const salida = useHerramienta<string>(id, 'terminal_leer', { terminal: pty, lineas: 400 }, { activo: listo, cada: 1_000 });
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const alFinal = useRef(true);
  const contenido = typeof salida.data === 'string' ? salida.data : '';
  const cerrada = !!salida.error && /No hay una terminal abierta/.test(String((salida.error as Error).message));

  useEffect(() => {
    if (alFinal.current) requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: false }));
  }, [contenido]);

  const escribir = async (args: Record<string, unknown>) => {
    setError(undefined);
    setEnviando(true);
    try {
      await herramienta(id, 'terminal_escribir', { terminal: pty, ...args });
      alFinal.current = true;
      setTimeout(() => void salida.refetch(), 300);
      return true;
    } catch (e) {
      const m = mensajeError(e);
      if (m) setError(m);
      return false;
    } finally {
      setEnviando(false);
    }
  };

  const enviar = async () => {
    if (!texto) return void escribir({ tecla: 'enter' });
    if (await escribir({ texto })) setTexto('');
  };

  const cerrar = async () => {
    try {
      await herramienta(id, 'terminal_cerrar', { terminal: pty });
      router.back();
    } catch (e) {
      const m = mensajeError(e);
      if (m) setError(m);
    }
  };

  return (
    <ThemedView style={styles.root}>
      <Stack.Screen options={{ title: titulo || 'Terminal' }} />
      <KeyboardAvoidingView style={styles.root} behavior="padding" keyboardVerticalOffset={90}>
        <View style={styles.avisos}>
          <AvisoEquipo id={id} />
          {cerrada && <Alert message="Esta terminal ya está cerrada en el PC." tone="info" />}
          {!!error && <Alert message={error} />}
        </View>
        <ScrollView
          ref={scroll}
          style={[styles.pantalla, { backgroundColor: '#0B0B0C' }]}
          contentContainerStyle={styles.pantallaContenido}
          onScroll={({ nativeEvent: n }) => (alFinal.current = n.contentOffset.y + n.layoutMeasurement.height >= n.contentSize.height - 40)}
          scrollEventThrottle={100}>
          <ThemedText selectable style={[styles.mono, { color: '#E6E6E6', fontFamily: Fonts.mono }]} testID="terminal-salida">
            {contenido || (salida.isLoading ? 'Cargando…' : '(sin salida todavía)')}
          </ThemedText>
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filaTeclas} contentContainerStyle={styles.teclas} keyboardShouldPersistTaps="always">
          {TECLAS.map((k) => (
            <Pressable
              key={k.tecla}
              onPress={() => void escribir({ tecla: k.tecla })}
              disabled={!listo || cerrada}
              style={({ pressed }) => [styles.tecla, { backgroundColor: theme.backgroundElement, borderColor: theme.border }, pressed && { opacity: 0.6 }]}
              testID={`tecla-${k.tecla}`}>
              <ThemedText type="smallBold">{k.etiqueta}</ThemedText>
            </Pressable>
          ))}
          <Pressable onPress={() => void cerrar()} style={[styles.tecla, { borderColor: theme.danger }]} testID="terminal-cerrar">
            <ThemedText type="smallBold" style={{ color: theme.danger }}>
              Cerrar
            </ThemedText>
          </Pressable>
        </ScrollView>
        <View style={[styles.entrada, { borderTopColor: theme.border, paddingBottom: Spacing.two + insets.bottom }]}>
          <TextInput
            value={texto}
            onChangeText={setTexto}
            placeholder="Comando…"
            placeholderTextColor={theme.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={() => void enviar()}
            blurOnSubmit={false}
            returnKeyType="send"
            editable={listo && !cerrada}
            style={[styles.campo, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.border, fontFamily: Fonts.mono }]}
            testID="terminal-entrada"
          />
          <Button title="Enviar" onPress={() => void enviar()} loading={enviando} disabled={!listo || cerrada} testID="terminal-enviar" />
        </View>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  avisos: { paddingHorizontal: Spacing.three, gap: Spacing.two },
  pantalla: { flex: 1, margin: Spacing.two, borderRadius: 12 },
  pantallaContenido: { padding: Spacing.three },
  mono: { fontSize: 12, lineHeight: 17 },
  filaTeclas: { flexGrow: 0 },
  teclas: { gap: Spacing.two, paddingHorizontal: Spacing.two, paddingVertical: Spacing.one, alignItems: 'center' },
  tecla: { borderWidth: 1, borderRadius: 10, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two },
  entrada: { flexDirection: 'row', gap: Spacing.two, padding: Spacing.two, borderTopWidth: StyleSheet.hairlineWidth, alignItems: 'center' },
  campo: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 14 },
});
