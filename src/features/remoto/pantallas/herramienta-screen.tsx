import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Alert, Button, ThemedText, ThemedView } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { SelectorProyecto, useProyectos } from '../componentes/selector-proyecto';
import { herramienta, mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { useHerramientas, type EsquemaPropiedad } from './herramientas-screen';

const tipoDe = (p: EsquemaPropiedad): string => (Array.isArray(p.type) ? (p.type.find((t) => t !== 'null') ?? 'string') : (p.type ?? 'string'));

/** Convierte lo escrito en el formulario al tipo del esquema. Lanza con un mensaje claro si no encaja. */
function valorDe(nombre: string, p: EsquemaPropiedad, crudo: string): unknown {
  const t = tipoDe(p);
  const v = crudo.trim();
  if (t === 'number' || t === 'integer') {
    const n = Number(v);
    if (!Number.isFinite(n)) throw new Error(`«${nombre}» tiene que ser un número.`);
    return t === 'integer' ? Math.trunc(n) : n;
  }
  if (t === 'boolean') return v === 'true';
  if (t === 'array') {
    if (v.startsWith('[')) return JSON.parse(v);
    return v.split(',').map((x) => x.trim()).filter(Boolean);
  }
  if (t === 'object') {
    try {
      return JSON.parse(v);
    } catch {
      throw new Error(`«${nombre}» tiene que ser JSON (p. ej. {"clave": "valor"}).`);
    }
  }
  return crudo;
}

/** Una herramienta de Odesk Code: formulario generado desde su esquema y el resultado. */
export function HerramientaScreen() {
  const { id, nombre } = useLocalSearchParams<{ id: string; nombre: string }>();
  const { listo } = useEquipoListo(id);
  const theme = useTheme();
  const lista = useHerramientas(id, listo);
  const def = lista.data?.find((h) => h.nombre === nombre);
  const proyectos = useProyectos(id, listo);
  const [valores, setValores] = useState<Record<string, string>>({});
  const [resultado, setResultado] = useState<{ texto: string; error?: boolean }>();
  const [ocupado, setOcupado] = useState(false);
  const props = Object.entries(def?.esquema?.properties ?? {});
  const requeridos = new Set(def?.esquema?.required ?? []);

  const ejecutar = async () => {
    if (!def) return;
    setResultado(undefined);
    let args: Record<string, unknown>;
    try {
      args = Object.fromEntries(props.filter(([k]) => (valores[k] ?? '').trim() !== '').map(([k, p]) => [k, valorDe(k, p, valores[k]!)]));
      const falta = [...requeridos].find((k) => !(k in args));
      if (falta) throw new Error(`Falta «${falta}».`);
    } catch (e) {
      return setResultado({ texto: (e as Error).message, error: true });
    }
    setOcupado(true);
    try {
      const r = await herramienta(id, def.nombre, args, 120_000);
      setResultado({ texto: typeof r === 'string' ? r : JSON.stringify(r, null, 2) });
    } catch (e) {
      const m = mensajeError(e);
      if (m) setResultado({ texto: m, error: true });
    } finally {
      setOcupado(false);
    }
  };

  const campo = (k: string, p: EsquemaPropiedad) => {
    const t = tipoDe(p);
    const v = valores[k] ?? '';
    const poner = (x: string) => setValores((o) => ({ ...o, [k]: x }));
    let control;
    if (k === 'proyecto_id' && proyectos.length) control = <SelectorProyecto proyectos={proyectos} valor={v || undefined} alCambiar={(x) => poner(x ?? '')} todos />;
    else if (p.enum || t === 'boolean') {
      const opciones = p.enum ?? ['true', 'false'];
      control = (
        <View style={styles.opciones}>
          {opciones.map((o) => (
            <Pressable key={o} onPress={() => poner(v === o ? '' : o)} style={[styles.opcion, { borderColor: v === o ? Colors.primary : theme.border, backgroundColor: v === o ? Colors.primary : 'transparent' }]}>
              <ThemedText type="small" style={{ color: v === o ? '#fff' : theme.text }}>
                {t === 'boolean' ? (o === 'true' ? 'Sí' : 'No') : o}
              </ThemedText>
            </Pressable>
          ))}
        </View>
      );
    } else
      control = (
        <TextInput
          value={v}
          onChangeText={poner}
          placeholder={t === 'array' ? 'valores separados por comas' : t === 'object' ? '{ … } (JSON)' : t}
          placeholderTextColor={theme.textSecondary}
          keyboardType={t === 'number' || t === 'integer' ? 'numeric' : 'default'}
          autoCapitalize="none"
          autoCorrect={false}
          multiline={t === 'object' || k === 'texto' || k === 'mensaje' || k === 'plantilla' || k === 'cuerpo'}
          style={[styles.entrada, { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.border }]}
          testID={`campo-${k}`}
        />
      );
    return (
      <View key={k} style={styles.campo}>
        <ThemedText type="smallBold">
          {k}
          {requeridos.has(k) ? <ThemedText style={{ color: theme.danger }}> *</ThemedText> : null}
        </ThemedText>
        {!!p.description && (
          <ThemedText type="small" themeColor="textSecondary">
            {p.description}
          </ThemedText>
        )}
        {control}
      </View>
    );
  };

  return (
    <ThemedView style={styles.root}>
      <Stack.Screen options={{ title: nombre }} />
      <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
        <AvisoEquipo id={id} />
        {!def && !lista.isLoading && <Alert message="Esa herramienta no está disponible." />}
        {def && (
          <>
            <ThemedText themeColor="textSecondary">{def.descripcion}</ThemedText>
            {props.map(([k, p]) => campo(k, p))}
            <Button title="Ejecutar en el PC" onPress={() => void ejecutar()} loading={ocupado} disabled={!listo} testID="herramienta-ejecutar" />
          </>
        )}
        {resultado && (
          <ThemedView type={resultado.error ? 'dangerBackground' : 'backgroundElement'} style={styles.resultado}>
            <ScrollView horizontal>
              <ThemedText selectable style={[styles.mono, { fontFamily: Fonts.mono, color: resultado.error ? theme.danger : theme.text }]} testID="herramienta-resultado">
                {resultado.texto}
              </ThemedText>
            </ScrollView>
          </ThemedView>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  contenido: { padding: Spacing.four, gap: Spacing.three, width: '100%', maxWidth: 720, alignSelf: 'center' },
  campo: { gap: Spacing.one },
  entrada: { borderWidth: 1, borderRadius: 12, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 15, minHeight: 44 },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  opcion: { borderWidth: 1, borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  resultado: { borderRadius: 12, padding: Spacing.three },
  mono: { fontSize: 12, lineHeight: 17 },
});
