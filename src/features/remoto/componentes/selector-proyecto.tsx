import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { useHerramienta } from '../herramientas';

export type ProyectoBasico = { id: string; nombre: string };

/** Lista de proyectos del PC (para elegir uno). */
export function useProyectos(equipoId: string, activo: boolean) {
  const q = useHerramienta<{ proyectos: ProyectoBasico[] }>(equipoId, 'odesk_proyectos', {}, { activo });
  return typeof q.data === 'object' ? q.data.proyectos : [];
}

/** Fila de «chips» para elegir proyecto. Con `todos`, la primera opción es «Todos» (`undefined`). */
export function SelectorProyecto({ proyectos, valor, alCambiar, todos }: { proyectos: ProyectoBasico[]; valor?: string; alCambiar: (id: string | undefined) => void; todos?: boolean }) {
  const theme = useTheme();
  const opciones = [...(todos ? [{ id: '', nombre: 'Todos' }] : []), ...proyectos];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {opciones.map((p) => {
        const sel = (valor ?? '') === p.id;
        return (
          <Pressable
            key={p.id || 'todos'}
            onPress={() => alCambiar(p.id || undefined)}
            style={[styles.chip, { borderColor: sel ? Colors.primary : theme.border, backgroundColor: sel ? Colors.primary : 'transparent' }]}
            testID={`selector-${p.id || 'todos'}`}>
            <ThemedText type="small" style={{ color: sel ? '#fff' : theme.text }}>
              {p.nombre}
            </ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chips: { gap: Spacing.two, paddingVertical: Spacing.one },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
});
