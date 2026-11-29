import { Modal, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText, ThemedView } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface AccionHoja {
  titulo: string;
  detalle?: string;
  peligro?: boolean;
  alPulsar: () => void;
}

/** Menú de acciones que sube desde abajo. `acciones` vacío o `undefined` = cerrado. */
export function HojaAcciones({ titulo, acciones, alCerrar }: { titulo?: string; acciones?: AccionHoja[]; alCerrar: () => void }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  if (!acciones?.length) return null;
  return (
    <Modal transparent animationType="slide" visible onRequestClose={alCerrar}>
      <Pressable style={styles.fondo} onPress={alCerrar} accessibilityLabel="Cerrar" />
      <ThemedView style={[styles.hoja, { paddingBottom: insets.bottom + Spacing.three }]}>
        {!!titulo && (
          <ThemedText type="smallBold" themeColor="textSecondary" style={styles.titulo} numberOfLines={2}>
            {titulo}
          </ThemedText>
        )}
        <ScrollView>
          {acciones.map((a) => (
            <Pressable
              key={a.titulo}
              accessibilityRole="button"
              onPress={() => {
                alCerrar();
                a.alPulsar();
              }}
              style={({ pressed }) => [styles.fila, { borderTopColor: theme.border }, pressed && { backgroundColor: theme.backgroundSelected }]}>
              <ThemedText style={a.peligro ? { color: theme.danger } : undefined}>{a.titulo}</ThemedText>
              {!!a.detalle && (
                <ThemedText type="small" themeColor="textSecondary">
                  {a.detalle}
                </ThemedText>
              )}
            </Pressable>
          ))}
          <Pressable accessibilityRole="button" onPress={alCerrar} style={[styles.fila, { borderTopColor: theme.border }]}>
            <ThemedText themeColor="textSecondary">Cancelar</ThemedText>
          </Pressable>
        </ScrollView>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  hoja: { borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: Spacing.three, maxHeight: '75%' },
  titulo: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.two },
  fila: { paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderTopWidth: StyleSheet.hairlineWidth, gap: 2 },
});
