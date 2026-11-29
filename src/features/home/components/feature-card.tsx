import { StyleSheet } from 'react-native';

import { ThemedText, ThemedView } from '@/components/ui';
import { Spacing } from '@/constants/theme';

type FeatureCardProps = { title: string; description: string };

export function FeatureCard({ title, description }: FeatureCardProps) {
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <ThemedText type="smallBold">{title}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {description}
      </ThemedText>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.three, borderRadius: 16, gap: Spacing.one },
});
