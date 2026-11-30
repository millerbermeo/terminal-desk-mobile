import * as Clipboard from 'expo-clipboard';
import { memo, useState, type ReactNode } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colores, esp, familias, haptica, Icono, Pulsable, radio, Texto } from '@/diseno';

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
function enLinea(texto: string, clave = ''): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*|__[^_]+__)|(\*[^*\s][^*]*\*|_[^_\s][^_]*_)|(\[[^\]]+\]\(((?:https?:\/\/|mailto:)[^)\s]+)\))/g;
  let ultimo = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(texto))) {
    if (m.index > ultimo) out.push(texto.slice(ultimo, m.index));
    const k = `${clave}-${n++}`;
    if (m[1]) out.push(<Text key={k} style={estilos.codigoLinea}>{m[1].slice(1, -1)}</Text>);
    else if (m[2]) out.push(<Text key={k} style={estilos.negrita}>{enLinea(m[2].slice(2, -2), k)}</Text>);
    else if (m[3]) out.push(<Text key={k} style={estilos.cursiva}>{m[3].slice(1, -1)}</Text>);
    else if (m[4]) {
      const etiqueta = /^\[([^\]]+)\]/.exec(m[4])![1]!;
      const url = m[5]!;
      out.push(
        <Text key={k} style={estilos.enlace} onPress={() => void Linking.openURL(url)}>
          {etiqueta}
        </Text>,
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

const SHELL = new Set(['bash', 'sh', 'shell', 'zsh', 'console', 'terminal', 'powershell', 'ps1', 'cmd', 'fish']);
const PROSA = new Set(['text', 'txt', 'markdown', 'md', 'plain']);

/**
 * Comandos de un bloque de shell, sin prompts, salida ni comentarios (como `comandosDeBloque` del escritorio): lo que se escribiría
 * en la terminal.
 */
export function comandosDeBloque(texto: string): string[] {
  return texto
    .split('\n')
    .map((l) => l.replace(/^\s*(\$|>|PS [^>]*>|#)\s+/, (p) => (p.trim() === '#' ? '#' : '')))
    .filter((l) => l.trim() && !l.trim().startsWith('#'))
    .map((l) => l.trimEnd());
}

function BloqueCodigo({ lenguaje, texto, alEjecutar }: { lenguaje: string; texto: string; alEjecutar?: (comando: string) => void }) {
  const [copiado, setCopiado] = useState(false);
  const prosa = PROSA.has(lenguaje.toLowerCase());
  const shell = SHELL.has(lenguaje.toLowerCase());
  const mermaid = lenguaje.toLowerCase() === 'mermaid';
  const contenido = <Text selectable style={[estilos.codigoTexto, prosa && { fontFamily: familias.regular, fontSize: 14, lineHeight: 21 }]}>{texto}</Text>;
  return (
    <View style={estilos.codigo}>
      <View style={estilos.codigoCabecera}>
        <Texto v="nota" tono="tenue" style={{ flex: 1 }}>
          {mermaid ? 'diagrama (mermaid) · ábrelo en el PC para verlo dibujado' : lenguaje || 'código'}
        </Texto>
        {shell && !!alEjecutar && (
          <Pulsable
            hitSlop={8}
            onPress={() => {
              const cmds = comandosDeBloque(texto);
              if (cmds.length) alEjecutar(cmds.join('\n'));
            }}
            accessibilityLabel="Ejecutar en terminal"
            style={estilos.codigoBoton}>
            <Icono nombre="terminal" tam={14} color={colores.acento} />
            <Texto v="nota" tono="acento" peso="medio">
              Ejecutar
            </Texto>
          </Pulsable>
        )}
        <Pulsable
          hitSlop={8}
          onPress={() => {
            void Clipboard.setStringAsync(texto);
            haptica.exito();
            setCopiado(true);
            setTimeout(() => setCopiado(false), 1500);
          }}
          accessibilityLabel="Copiar código"
          style={estilos.codigoBoton}>
          <Icono nombre={copiado ? 'check' : 'copiar'} tam={14} color={colores.acento} />
          <Texto v="nota" tono="acento" peso="medio">
            {copiado ? 'Copiado' : 'Copiar'}
          </Texto>
        </Pulsable>
      </View>
      {prosa ? (
        <View style={{ padding: esp.e3 }}>{contenido}</View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: esp.e3 }}>
          {contenido}
        </ScrollView>
      )}
    </View>
  );
}

/** Respuesta del Asistente con formato. `alAccion` = botones de ```acciones; `alEjecutar` = «Ejecutar» en los bloques de shell. */
export const Markdown = memo(function Markdown({ texto, alAccion, alEjecutar }: { texto: string; alAccion?: (mensaje: string) => void; alEjecutar?: (comando: string) => void }) {
  const bloques = analizarMarkdown(texto);
  return (
    <View style={estilos.raiz}>
      {bloques.map((b, i) => {
        switch (b.t) {
          case 'codigo': {
            const acciones = b.lenguaje === 'acciones' ? parsearAcciones(b.texto) : null;
            if (acciones)
              return (
                <View key={i} style={estilos.acciones}>
                  {acciones.map((a) => (
                    <Pulsable key={a.etiqueta} onPress={() => alAccion?.(a.mensaje)} disabled={!alAccion} style={estilos.accion} testID={`accion-${a.etiqueta}`}>
                      <Texto v="pie" peso="medio" tono="claro">
                        {a.etiqueta}
                      </Texto>
                    </Pulsable>
                  ))}
                </View>
              );
            return <BloqueCodigo key={i} lenguaje={b.lenguaje} texto={b.texto} alEjecutar={alEjecutar} />;
          }
          case 'titulo':
            return (
              <Text key={i} selectable style={[estilos.titulo, { fontSize: b.nivel <= 1 ? 20 : b.nivel === 2 ? 18 : 16, letterSpacing: b.nivel <= 1 ? -0.4 : -0.2 }]}>
                {enLinea(b.texto, `t${i}`)}
              </Text>
            );
          case 'lista':
            return (
              <View key={i} style={estilos.lista}>
                {b.items.map((it, j) => (
                  <View key={j} style={estilos.item}>
                    <Text style={[estilos.texto, estilos.vineta]}>{b.ordenada ? `${j + 1}.` : '•'}</Text>
                    <Text selectable style={[estilos.texto, estilos.flex]}>
                      {enLinea(it, `l${i}-${j}`)}
                    </Text>
                  </View>
                ))}
              </View>
            );
          case 'cita':
            return (
              <View key={i} style={estilos.cita}>
                <Text selectable style={[estilos.texto, { color: colores.textoSuave }]}>
                  {enLinea(b.texto, `c${i}`)}
                </Text>
              </View>
            );
          case 'separador':
            return <View key={i} style={estilos.separador} />;
          default:
            return (
              <Text key={i} selectable style={estilos.texto}>
                {enLinea(b.texto, `p${i}`)}
              </Text>
            );
        }
      })}
    </View>
  );
});

const estilos = StyleSheet.create({
  raiz: { gap: 10 },
  flex: { flex: 1 },
  texto: { fontFamily: familias.regular, fontSize: 15.5, lineHeight: 23.5, color: colores.texto, letterSpacing: -0.1 },
  titulo: { fontFamily: familias.seminegrita, lineHeight: 26, color: colores.texto, marginTop: 4 },
  negrita: { fontFamily: familias.seminegrita },
  cursiva: { fontStyle: 'italic' },
  enlace: { color: colores.acento, textDecorationLine: 'underline' },
  codigoLinea: { fontFamily: familias.mono, fontSize: 13.5, color: colores.acentoClaro, backgroundColor: colores.acentoSuave },
  lista: { gap: 5 },
  item: { flexDirection: 'row', gap: esp.e2 },
  vineta: { width: 20, color: colores.textoSuave },
  cita: { borderLeftWidth: 3, borderLeftColor: colores.acentoBorde, paddingLeft: esp.e3 },
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: colores.borde, marginVertical: esp.e1 },
  codigo: { backgroundColor: colores.terminalFondo, borderRadius: radio.base, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colores.borde },
  codigoCabecera: { flexDirection: 'row', alignItems: 'center', gap: esp.e3, paddingHorizontal: esp.e3, paddingTop: esp.e2, paddingBottom: 2 },
  codigoBoton: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  codigoTexto: { fontFamily: familias.mono, color: colores.terminalTexto, fontSize: 12.5, lineHeight: 18.5 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', gap: esp.e2 },
  accion: { borderWidth: StyleSheet.hairlineWidth, borderColor: colores.acentoBorde, backgroundColor: colores.acentoSuave, borderRadius: radio.pildora, paddingHorizontal: 14, paddingVertical: 8 },
});
