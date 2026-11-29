import * as Clipboard from 'expo-clipboard';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText, ThemedView } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Muestra un texto largo (diff, detalle, resultado) a pantalla completa, con copiar. En los diffs colorea + y −. */
export function VisorTexto({ titulo, texto, alCerrar, diff }: { titulo: string; texto?: string; alCerrar: () => void; diff?: boolean }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  if (texto === undefined) return null;
  return (
    <Modal animationType="slide" visible onRequestClose={alCerrar}>
      <ThemedView style={[styles.raiz, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={[styles.cabecera, { borderBottomColor: theme.border }]}>
          <Pressable onPress={alCerrar} hitSlop={10} accessibilityLabel="Cerrar" testID="visor-cerrar">
            <ThemedText style={{ color: Colors.primary }}>Cerrar</ThemedText>
          </Pressable>
          <ThemedText type="smallBold" numberOfLines={1} style={styles.titulo}>
            {titulo}
          </ThemedText>
          <Pressable onPress={() => void Clipboard.setStringAsync(texto)} hitSlop={10} accessibilityLabel="Copiar">
            <ThemedText style={{ color: Colors.primary }}>Copiar</ThemedText>
          </Pressable>
        </View>
        <ScrollView style={styles.flex} contentContainerStyle={styles.contenido}>
          <ScrollView horizontal>
            <ThemedText selectable style={[styles.mono, { fontFamily: Fonts.mono }]}>
              {diff
                ? texto.split('\n').map((l, i) => (
                    <ThemedText
                      key={i}
                      style={{ color: l.startsWith('+') && !l.startsWith('+++') ? '#30D158' : l.startsWith('-') && !l.startsWith('---') ? '#FF453A' : l.startsWith('@@') ? Colors.primary : theme.text }}>
                      {l + '\n'}
                    </ThemedText>
                  ))
                : texto}
            </ThemedText>
          </ScrollView>
        </ScrollView>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1 },
  flex: { flex: 1 },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.three, borderBottomWidth: StyleSheet.hairlineWidth },
  titulo: { flex: 1, textAlign: 'center' },
  contenido: { padding: Spacing.three },
  mono: { fontSize: 12, lineHeight: 17 },
});
