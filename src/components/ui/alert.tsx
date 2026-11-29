import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/ui/themed-text';
import { ThemedView } from '@/components/ui/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type AlertProps = { message: string; tone?: 'error' | 'info' };

export function Alert({ message, tone = 'error' }: AlertProps) {
  const theme = useTheme();
  const isError = tone === 'error';

  return (
    <ThemedView
      accessibilityRole="alert"
      type={isError ? 'dangerBackground' : 'backgroundElement'}
      style={styles.box}>
      <ThemedText type="small" style={{ color: isError ? theme.danger : theme.text }}>
        {message}
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  box: { padding: Spacing.three, borderRadius: 12 },
});
