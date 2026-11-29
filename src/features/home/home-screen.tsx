import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, ThemedText, ThemedView } from '@/components/ui';
import { Colors, MaxContentWidth, Spacing } from '@/constants/theme';
import { FeatureCard } from '@/features/home/components/feature-card';
import { useLogout } from '@/features/auth/hooks/use-logout';
import { useAuthStore } from '@/stores/auth-store';
import { greeting } from '@/utils';

const FEATURES = [
  { title: 'Proyectos', description: 'Consulta tus proyectos y terminales desde el móvil.' },
  { title: 'Tareas', description: 'Revisa y actualiza el estado de tus tareas.' },
  { title: 'Asistente IA', description: 'Habla con el asistente estés donde estés.' },
];

export function HomeScreen() {
  const session = useAuthStore((s) => s.session);
  const logout = useLogout();

  return (
    <ThemedView style={styles.root}>
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <View style={styles.logo}>
              <ThemedText style={styles.logoText}>{'>_'}</ThemedText>
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              {greeting()}
            </ThemedText>
            <ThemedText type="subtitle">Odesk</ThemedText>
            <ThemedText themeColor="textSecondary">{session?.user.email}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              Servidor: {session?.serverUrl}
            </ThemedText>
          </View>

          <View style={styles.list}>
            {FEATURES.map((f) => (
              <FeatureCard key={f.title} {...f} />
            ))}
          </View>

          <Button title="Cerrar sesión" variant="secondary" loading={logout.isPending} onPress={() => logout.mutate()} />
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.five,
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
  list: { gap: Spacing.three },
});
