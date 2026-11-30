import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Aviso, BotonIcono, colores, esp, familias, haptica, HojaAcciones, Icono, PantallaFija, Pulsable, radio, Texto, type AccionHoja } from '@/diseno';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { notificar } from '../contrasena-store';
import { herramienta, mensajeError, useHerramienta } from '../herramientas';
import { useEquipoListo } from '../hooks';

const TECLAS: { tecla: string; etiqueta: string }[] = [
  { tecla: 'ctrl+c', etiqueta: 'Ctrl C' },
  { tecla: 'enter', etiqueta: 'Enter' },
  { tecla: 'arriba', etiqueta: '↑' },
  { tecla: 'abajo', etiqueta: '↓' },
  { tecla: 'tab', etiqueta: 'Tab' },
  { tecla: 'escape', etiqueta: 'Esc' },
  { tecla: 'ctrl+d', etiqueta: 'Ctrl D' },
];

/**
 * Una terminal del PC: su salida (se relee cada segundo, sin colores) y una barra para escribir comandos y teclas. La primera vez
 * que se escribe, el PC pide su contraseña y deja escribir 15 min desde este celular.
 */
export function TerminalScreen() {
  const { id, pty, titulo } = useLocalSearchParams<{ id: string; pty: string; titulo?: string }>();
  const { listo, nombre } = useEquipoListo(id);
  const insets = useSafeAreaInsets();
  const salida = useHerramienta<string>(id, 'terminal_leer', { terminal: pty, lineas: 600 }, { activo: listo, cada: 1_000 });
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const [letra, setLetra] = useState(12);
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const alFinal = useRef(true);
  const contenido = typeof salida.data === 'string' ? salida.data : '';
  const cerrada = !!salida.error && /No hay una terminal abierta/.test(String((salida.error as Error).message));

  useEffect(() => {
    if (alFinal.current) requestAnimationFrame(() => scroll.current?.scrollToEnd({ animated: false }));
  }, [contenido]);

  const escribir = async (args: Record<string, unknown>) => {
    setError(undefined);
    setEnviando(true);
    try {
      await herramienta(id, 'terminal_escribir', { terminal: pty, ...args });
      alFinal.current = true;
      setTimeout(() => void salida.refetch(), 250);
      return true;
    } catch (e) {
      const m = mensajeError(e);
      if (m) setError(m);
      return false;
    } finally {
      setEnviando(false);
    }
  };

  const enviar = async () => {
    if (!texto) return void escribir({ tecla: 'enter' });
    if (await escribir({ texto })) setTexto('');
  };

  const menu = () =>
    setHoja({
      titulo: titulo || 'Terminal',
      acciones: [
        {
          titulo: 'Copiar la salida',
          icono: 'copiar',
          alPulsar: () => {
            void Clipboard.setStringAsync(contenido);
            haptica.exito();
            notificar('Salida copiada.');
          },
        },
        { titulo: 'Letra más grande', icono: 'mas', alPulsar: () => setLetra((l) => Math.min(l + 1, 18)) },
        { titulo: 'Letra más pequeña', icono: 'menos', alPulsar: () => setLetra((l) => Math.max(l - 1, 9)) },
        {
          titulo: 'Escribir sin pulsar Enter',
          detalle: 'Manda lo del campo tal cual (para responder a un programa)',
          icono: 'teclado',
          alPulsar: () => void escribir({ texto, enter: false }).then((ok) => ok && setTexto('')),
        },
        {
          titulo: 'Cerrar la terminal',
          detalle: 'Termina su proceso en el PC',
          icono: 'cerrar',
          peligro: true,
          alPulsar: async () => {
            try {
              await herramienta(id, 'terminal_cerrar', { terminal: pty });
              router.back();
            } catch (e) {
              const m = mensajeError(e);
              if (m) setError(m);
            }
          },
        },
      ],
    });

  return (
    <PantallaFija titulo={titulo || 'Terminal'} subtitulo={nombre} acciones={<BotonIcono icono="puntos" etiqueta="Opciones de la terminal" onPress={menu} testID="terminal-menu" />}>
      <View style={estilos.avisos}>
        <AvisoEquipo id={id} />
        {cerrada && <Aviso texto="Esta terminal ya está cerrada en el PC." tono="info" />}
        {!!error && <Aviso texto={error} alCerrar={() => setError(undefined)} />}
      </View>
      <ScrollView
        ref={scroll}
        style={estilos.pantalla}
        contentContainerStyle={estilos.pantallaContenido}
        onScroll={({ nativeEvent: n }) => (alFinal.current = n.contentOffset.y + n.layoutMeasurement.height >= n.contentSize.height - 40)}
        scrollEventThrottle={100}>
        <Text selectable style={[estilos.mono, { fontSize: letra, lineHeight: Math.round(letra * 1.42) }]} testID="terminal-salida">
          {contenido || (salida.isLoading ? 'Cargando…' : '(sin salida todavía)')}
        </Text>
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={estilos.filaTeclas} contentContainerStyle={estilos.teclas} keyboardShouldPersistTaps="always">
        {TECLAS.map((k) => (
          <Pulsable key={k.tecla} onPress={() => void escribir({ tecla: k.tecla })} disabled={!listo || cerrada} style={estilos.tecla} escala={0.92} testID={`tecla-${k.tecla}`}>
            <Texto v="pie" peso="seminegrita" style={{ fontFamily: familias.monoMedio }}>
              {k.etiqueta}
            </Texto>
          </Pulsable>
        ))}
      </ScrollView>
      <View style={[estilos.entrada, { paddingBottom: Math.max(insets.bottom, esp.e2) }]}>
        <Icono nombre="chevron" tam={16} color={colores.acento} />
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder="Comando…"
          placeholderTextColor={colores.textoTenue}
          selectionColor={colores.acento}
          autoCapitalize="none"
          autoCorrect={false}
          onSubmitEditing={() => void enviar()}
          submitBehavior="submit"
          returnKeyType="send"
          editable={listo && !cerrada}
          style={estilos.campo}
          testID="terminal-entrada"
        />
        <Pulsable onPress={() => void enviar()} disabled={!listo || cerrada || enviando} style={estilos.enviar} accessibilityLabel="Enviar" testID="terminal-enviar" escala={0.9}>
          <Icono nombre="flechaArriba" tam={18} color="#fff" grosor={2.4} />
        </Pulsable>
      </View>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
    </PantallaFija>
  );
}

const estilos = StyleSheet.create({
  avisos: { paddingHorizontal: esp.e3, gap: esp.e2, paddingTop: esp.e1 },
  pantalla: { flex: 1, margin: esp.e2, borderRadius: radio.lg, backgroundColor: colores.terminalFondo, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.borde },
  pantallaContenido: { padding: esp.e3 },
  mono: { fontFamily: familias.terminal, color: colores.terminalTexto },
  filaTeclas: { flexGrow: 0 },
  teclas: { gap: esp.e2, paddingHorizontal: esp.e2, paddingVertical: 4, alignItems: 'center' },
  tecla: { minWidth: 46, height: 36, paddingHorizontal: esp.e3, borderRadius: radio.base, backgroundColor: colores.hover, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.borde, alignItems: 'center', justifyContent: 'center' },
  entrada: { flexDirection: 'row', gap: esp.e2, paddingHorizontal: esp.e3, paddingTop: esp.e2, alignItems: 'center', backgroundColor: colores.materialGrueso, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colores.canto },
  campo: { flex: 1, color: colores.texto, fontFamily: familias.terminal, fontSize: 15, height: 44, borderRadius: radio.lg, paddingHorizontal: esp.e3, backgroundColor: colores.hundido, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.borde },
  enviar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colores.acentoFuerte, alignItems: 'center', justifyContent: 'center' },
});
