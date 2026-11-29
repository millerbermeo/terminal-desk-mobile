import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { ThemedText } from '@/components/ui/themed-text';
import { Colors, Spacing } from '@/constants/theme';

type ButtonProps = Omit<PressableProps, 'children'> & { title: string };

export function Button({ title, style, ...rest }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      style={(state) => [styles.base, state.pressed && styles.pressed, typeof style === 'function' ? style(state) : style]}
      {...rest}>
      <ThemedText type="smallBold" style={styles.label}>
        {title}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: Colors.primary,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
    borderRadius: 14,
    alignItems: 'center',
  },
  pressed: { opacity: 0.85 },
  label: { color: '#ffffff' },
});
