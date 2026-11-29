import * as Clipboard from 'expo-clipboard';
import { memo, useState, type ReactNode } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/ui';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/**
 * Markdown de las respuestas del Asistente, el subconjunto que usa en la práctica: bloques de código (con «Copiar»), títulos,
 * listas, citas, negrita, cursiva, código en línea y enlaces http(s). Sin HTML. Puro y tolerante: lo que no entiende sale como texto.
 */

export type BloqueMd =
  | { t: 'codigo'; lenguaje: string; texto: string }
  | { t: 'titulo'; nivel: number; texto: string }
  | { t: 'lista'; ordenada: boolean; items: string[] }
  | { t: 'cita'; texto: string }
  | { t: 'parrafo'; texto: string }
  | { t: 'separador' };

export function analizarMarkdown(md: string): BloqueMd[] {
  const lineas = md.replace(/\r\n?/g, '\n').split('\n');
  const out: BloqueMd[] = [];
  let i = 0;
  while (i < lineas.length) {
    const l = lineas[i]!;
    const valla = /^\s*(```|~~~)\s*([\w+#.-]*)\s*$/.exec(l);
    if (valla) {
      const cierre = valla[1]!;
      const cuerpo: string[] = [];
      i++;
      while (i < lineas.length && !lineas[i]!.trim().startsWith(cierre)) cuerpo.push(lineas[i++]!);
      i++; // cierre (o fin del texto, en streaming)
      out.push({ t: 'codigo', lenguaje: valla[2] ?? '', texto: cuerpo.join('\n') });
      continue;
    }
    if (!l.trim()) {
      i++;
      continue;
    }
    const titulo = /^(#{1,6})\s+(.*)$/.exec(l);
    if (titulo) {
      out.push({ t: 'titulo', nivel: titulo[1]!.length, texto: titulo[2]!.replace(/\s+#+\s*$/, '') });
      i++;
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) {
      out.push({ t: 'separador' });
      i++;
      continue;
    }
    const item = /^\s*([-*+]|\d+[.)])\s+(.*)$/.exec(l);
    if (item) {
      const ordenada = /\d/.test(item[1]!);
      const items: string[] = [];
      while (i < lineas.length) {
        const m = /^\s*([-*+]|\d+[.)])\s+(.*)$/.exec(lineas[i]!);
        if (m && /\d/.test(m[1]!) === ordenada) items.push(m[2]!);
        else if (items.length && /^\s{2,}\S/.test(lineas[i]!)) items[items.length - 1] += ` ${lineas[i]!.trim()}`;
        else break;
        i++;
      }
      out.push({ t: 'lista', ordenada, items });
      continue;
    }
    if (/^\s*>/.test(l)) {
      const cita: string[] = [];
      while (i < lineas.length && /^\s*>/.test(lineas[i]!)) cita.push(lineas[i++]!.replace(/^\s*>\s?/, ''));
      out.push({ t: 'cita', texto: cita.join('\n') });
      continue;
    }
    const parrafo: string[] = [];
    while (i < lineas.length && lineas[i]!.trim() && !/^\s*(```|~~~|#{1,6}\s|>|[-*+]\s|\d+[.)]\s)/.test(lineas[i]!)) parrafo.push(lineas[i++]!);
    if (!parrafo.length) parrafo.push(lineas[i++]!);
    out.push({ t: 'parrafo', texto: parrafo.join('\n') });
  }
  return out;
}

/** Negrita, cursiva, código en línea y enlaces dentro de una línea. */
function enLinea(texto: string, color: string, clave = ''): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*|__[^_]+__)|(\*[^*\s][^*]*\*|_[^_\s][^_]*_)|(\[[^\]]+\]\((https?:\/\/[^)\s]+)\))/g;
  let ultimo = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(texto))) {
    if (m.index > ultimo) out.push(texto.slice(ultimo, m.index));
    const k = `${clave}-${n++}`;
    if (m[1]) out.push(<ThemedText key={k} style={[styles.codigoLinea, { fontFamily: Fonts.mono }]}>{m[1].slice(1, -1)}</ThemedText>);
    else if (m[2]) out.push(<ThemedText key={k} style={styles.negrita}>{enLinea(m[2].slice(2, -2), color, k)}</ThemedText>);
    else if (m[3]) out.push(<ThemedText key={k} style={styles.cursiva}>{m[3].slice(1, -1)}</ThemedText>);
    else if (m[4]) {
      const etiqueta = /^\[([^\]]+)\]/.exec(m[4])![1]!;
      const url = m[5]!;
      out.push(
        <ThemedText key={k} style={{ color: Colors.primary }} onPress={() => void Linking.openURL(url)}>
          {etiqueta}
        </ThemedText>,
      );
    }
    ultimo = m.index + m[0].length;
  }
  if (ultimo < texto.length) out.push(texto.slice(ultimo));
  return out;
}

/** ```acciones con [{ etiqueta, mensaje }]: botones que envían ese mensaje (igual que en el PC). */
export function parsearAcciones(codigo: string): { etiqueta: string; mensaje: string }[] | null {
  let datos: unknown;
  try {
    datos = JSON.parse(codigo);
  } catch {
    return null;
  }
  if (!Array.isArray(datos) || !datos.length) return null;
  const out: { etiqueta: string; mensaje: string }[] = [];
  for (const x of datos.slice(0, 6)) {
    const { etiqueta, mensaje } = (x ?? {}) as Record<string, unknown>;
    if (typeof etiqueta !== 'string' || typeof mensaje !== 'string' || !etiqueta.trim() || !mensaje.trim() || etiqueta.length > 60 || mensaje.length > 500) return null;
    out.push({ etiqueta: etiqueta.trim(), mensaje: mensaje.trim() });
  }
  return out;
}

function BloqueCodigo({ lenguaje, texto }: { lenguaje: string; texto: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <View style={styles.codigo}>
      <View style={styles.codigoCabecera}>
        <ThemedText type="small" style={styles.codigoLenguaje}>
          {lenguaje || 'código'}
        </ThemedText>
        <Pressable
          hitSlop={8}
          onPress={() => {
            void Clipboard.setStringAsync(texto);
            setCopiado(true);
            setTimeout(() => setCopiado(false), 1500);
          }}
          accessibilityLabel="Copiar código">
          <ThemedText type="small" style={{ color: Colors.primary }}>
            {copiado ? 'Copiado ✓' : 'Copiar'}
          </ThemedText>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <ThemedText selectable style={[styles.codigoTexto, { fontFamily: Fonts.mono }]}>
          {texto}
        </ThemedText>
      </ScrollView>
    </View>
  );
}

export const Markdown = memo(function Markdown({ texto, alAccion }: { texto: string; alAccion?: (mensaje: string) => void }) {
  const theme = useTheme();
  const bloques = analizarMarkdown(texto);
  return (
    <View style={styles.raiz}>
      {bloques.map((b, i) => {
        switch (b.t) {
          case 'codigo': {
            const acciones = b.lenguaje === 'acciones' ? parsearAcciones(b.texto) : null;
            if (acciones)
              return (
                <View key={i} style={styles.acciones}>
                  {acciones.map((a) => (
                    <Pressable key={a.etiqueta} onPress={() => alAccion?.(a.mensaje)} disabled={!alAccion} style={[styles.accion, { borderColor: Colors.primary }]} testID={`accion-${a.etiqueta}`}>
                      <ThemedText type="small" style={{ color: Colors.primary }}>
                        {a.etiqueta}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              );
            return <BloqueCodigo key={i} lenguaje={b.lenguaje} texto={b.texto} />;
          }
          case 'titulo':
            return (
              <ThemedText key={i} selectable style={[styles.titulo, { fontSize: b.nivel <= 1 ? 20 : b.nivel === 2 ? 18 : 16 }]}>
                {enLinea(b.texto, theme.text, `t${i}`)}
              </ThemedText>
            );
          case 'lista':
            return (
              <View key={i} style={styles.lista}>
                {b.items.map((it, j) => (
                  <View key={j} style={styles.item}>
                    <ThemedText style={styles.vineta}>{b.ordenada ? `${j + 1}.` : '•'}</ThemedText>
                    <ThemedText selectable style={[styles.texto, styles.flex]}>
                      {enLinea(it, theme.text, `l${i}-${j}`)}
                    </ThemedText>
                  </View>
                ))}
              </View>
            );
          case 'cita':
            return (
              <View key={i} style={[styles.cita, { borderLeftColor: theme.border }]}>
                <ThemedText selectable themeColor="textSecondary" style={styles.texto}>
                  {enLinea(b.texto, theme.textSecondary, `c${i}`)}
                </ThemedText>
              </View>
            );
          case 'separador':
            return <View key={i} style={[styles.separador, { backgroundColor: theme.border }]} />;
          default:
            return (
              <ThemedText key={i} selectable style={styles.texto}>
                {enLinea(b.texto, theme.text, `p${i}`)}
              </ThemedText>
            );
        }
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  raiz: { gap: Spacing.two },
  flex: { flex: 1 },
  texto: { fontSize: 15, lineHeight: 22 },
  titulo: { fontWeight: '700', lineHeight: 26 },
  negrita: { fontWeight: '700' },
  cursiva: { fontStyle: 'italic' },
  codigoLinea: { fontSize: 13, backgroundColor: 'rgba(127,127,127,0.18)' },
  lista: { gap: 4 },
  item: { flexDirection: 'row', gap: Spacing.two },
  vineta: { width: 20, fontSize: 15, lineHeight: 22 },
  cita: { borderLeftWidth: 3, paddingLeft: Spacing.two },
  separador: { height: StyleSheet.hairlineWidth, marginVertical: Spacing.one },
  codigo: { backgroundColor: '#0B0B0C', borderRadius: 10, overflow: 'hidden' },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  accion: { borderWidth: 1, borderRadius: 999, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  codigoCabecera: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: Spacing.three, paddingTop: Spacing.two },
  codigoLenguaje: { color: '#9A9A9F' },
  codigoTexto: { color: '#E6E6E6', fontSize: 12.5, lineHeight: 18, padding: Spacing.three },
});
