import { Children, isValidElement, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Switch, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Boton, haptica, Pulsable, Texto } from './base';
import { Icono, type NombreIcono } from './iconos';
import { colores, esp, medida, muelle, radio } from './tokens';

// ---------------------------------------------------------------- tarjeta y grupos

/** Superficie elevada (tarjeta del escritorio): fondo sutil, borde tenue y canto de luz arriba. */
export function Tarjeta({ children, style, tono }: { children: ReactNode; style?: StyleProp<ViewStyle>; tono?: 'acento' | 'aviso' | 'error' | 'ok' }) {
  const t = tono ? { acento: [colores.acentoSuave, colores.acentoBorde], aviso: [colores.avisoSuave, 'rgba(251,191,36,0.3)'], error: [colores.errorSuave, 'rgba(248,113,113,0.32)'], ok: [colores.okSuave, 'rgba(52,211,153,0.3)'] }[tono] : undefined;
  return <View style={[estilos.tarjeta, t && { backgroundColor: t[0], borderColor: t[1] }, style]}>{children}</View>;
}

/** Cabecera de sección: etiqueta en mayúsculas (como `nav-etiqueta`) y una acción opcional a la derecha. */
export function Seccion({ titulo, accion, alAccion, children, style }: { titulo?: string; accion?: string; alAccion?: () => void; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[estilos.seccion, style]}>
      {(!!titulo || !!accion) && (
        <View style={estilos.seccionCab}>
          {!!titulo && (
            <Texto v="micro" tono="tenue" style={estilos.flex}>
              {titulo}
            </Texto>
          )}
          {!!accion && (
            <Pulsable onPress={alAccion} hitSlop={10} escala={0.95}>
              <Texto v="pie" peso="medio" tono="acento">
                {accion}
              </Texto>
            </Pulsable>
          )}
        </View>
      )}
      {children}
    </View>
  );
}

/** Lista agrupada: las filas comparten una superficie y se separan con líneas finas (no con tarjetas sueltas). */
export function Grupo({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const hijos = Children.toArray(children).filter((c) => isValidElement(c));
  return (
    <View style={[estilos.grupo, style]}>
      {hijos.map((h, i) => (
        <View key={(isValidElement(h) && h.key) || i}>
          {i > 0 && <View style={estilos.separador} />}
          {h}
        </View>
      ))}
    </View>
  );
}

export type FilaProps = {
  titulo: string;
  detalle?: string;
  icono?: NombreIcono;
  /** Color del icono y de su loseta. */
  tinte?: string;
  valor?: string;
  insignia?: number | string;
  /** Muestra «›»: lleva a otra pantalla. */
  ir?: boolean;
  peligro?: boolean;
  alPulsar?: () => void;
  alMantener?: () => void;
  derecha?: ReactNode;
  lineasDetalle?: number;
  mono?: boolean;
  testID?: string;
  deshabilitada?: boolean;
};

/** Fila de lista: loseta con icono, título, detalle y a la derecha valor, insignia, control o «›». Altura mínima táctil. */
export function Fila({ titulo, detalle, icono, tinte = colores.acento, valor, insignia, ir, peligro, alPulsar, alMantener, derecha, lineasDetalle = 2, mono, testID, deshabilitada }: FilaProps) {
  const contenido = (
    <View style={estilos.fila}>
      {!!icono && (
        <View style={[estilos.loseta, { backgroundColor: `${peligro ? colores.error : tinte}22` }]}>
          <Icono nombre={icono} tam={18} color={peligro ? colores.error : tinte} />
        </View>
      )}
      <View style={estilos.flex}>
        <Texto v="destacado" peso="medio" tono={peligro ? 'error' : 'texto'} numberOfLines={2}>
          {titulo}
        </Texto>
        {!!detalle && (
          <Texto v={mono ? 'codigo' : 'nota'} tono="suave" numberOfLines={lineasDetalle}>
            {detalle}
          </Texto>
        )}
      </View>
      {!!valor && (
        <Texto v="pie" tono="tenue" numberOfLines={1} style={estilos.valor}>
          {valor}
        </Texto>
      )}
      {insignia !== undefined && insignia !== 0 && <Insignia valor={insignia} />}
      {derecha}
      {ir && <Icono nombre="chevron" tam={17} color={colores.textoTenue} />}
    </View>
  );
  if (!alPulsar && !alMantener) return contenido;
  return (
    <Pulsable onPress={alPulsar} onLongPress={alMantener} resaltar escala={1} testID={testID} disabled={deshabilitada} accessibilityRole="button">
      {contenido}
    </Pulsable>
  );
}

// ---------------------------------------------------------------- controles

export function Insignia({ valor, tono = 'acento' }: { valor: number | string; tono?: 'acento' | 'aviso' | 'error' | 'ok' | 'neutro' }) {
  const c = { acento: [colores.acentoFuerte, '#fff'], aviso: [colores.aviso, '#1a1305'], error: [colores.error, '#1b0707'], ok: [colores.ok, '#03140d'], neutro: [colores.hover, colores.textoSuave] }[tono];
  return (
    <View style={[estilos.insignia, { backgroundColor: c[0] }]}>
      <Texto v="nota" peso="seminegrita" color={c[1]} style={{ fontVariant: ['tabular-nums'] }}>
        {typeof valor === 'number' && valor > 99 ? '99+' : valor}
      </Texto>
    </View>
  );
}

/** Chip: etiqueta pequeña de estado o filtro (pulsable si recibe `alPulsar`). */
export function Chip({ texto, icono, activo, tono, alPulsar, testID }: { texto: string; icono?: NombreIcono; activo?: boolean; tono?: 'ok' | 'aviso' | 'error' | 'acento'; alPulsar?: () => void; testID?: string }) {
  const color = tono ? { ok: colores.ok, aviso: colores.aviso, error: colores.error, acento: colores.acento }[tono] : activo ? colores.acentoClaro : colores.textoSuave;
  const fondo = tono ? { ok: colores.okSuave, aviso: colores.avisoSuave, error: colores.errorSuave, acento: colores.acentoSuave }[tono] : activo ? colores.acentoSuave : colores.sutil;
  const cuerpo = (
    <View style={[estilos.chip, { backgroundColor: fondo, borderColor: activo ? colores.acentoBorde : tono ? 'transparent' : colores.borde }]}>
      {!!icono && <Icono nombre={icono} tam={14} color={color} />}
      <Texto v="pie" peso="medio" color={color} numberOfLines={1}>
        {texto}
      </Texto>
    </View>
  );
  return alPulsar ? (
    <Pulsable onPress={alPulsar} escala={0.95} testID={testID} accessibilityRole="button" accessibilityState={{ selected: !!activo }}>
      {cuerpo}
    </Pulsable>
  ) : (
    cuerpo
  );
}

/** Punto de estado (en línea, en marcha, error). */
export function Punto({ color = colores.ok, tam = 8, latido }: { color?: string; tam?: number; latido?: boolean }) {
  const reducido = useReducedMotion();
  const o = useSharedValue(1);
  useEffect(() => {
    if (latido && !reducido) o.set(withRepeat(withSequence(withTiming(0.35, { duration: 700 }), withTiming(1, { duration: 700 })), -1));
    else o.set(1);
  }, [latido, reducido, o]);
  const animado = useAnimatedStyle(() => ({ opacity: o.get() }));
  return <Animated.View style={[{ width: tam, height: tam, borderRadius: tam / 2, backgroundColor: color }, animado]} />;
}

/**
 * Control segmentado (2–4 modos de una misma vista). La «píldora» se desliza con un muelle sin rebote desde donde esté (se puede
 * cambiar a mitad de camino) y la elección da una háptica de selección.
 */
export function Segmentado<T extends string>({ opciones, valor, alCambiar, style }: { opciones: { valor: T; etiqueta: string }[]; valor: T; alCambiar: (v: T) => void; style?: StyleProp<ViewStyle> }) {
  const [ancho, setAncho] = useState(0);
  const i = Math.max(0, opciones.findIndex((o) => o.valor === valor));
  const x = useSharedValue(0);
  const w = ancho / Math.max(1, opciones.length);
  useEffect(() => {
    x.set(withSpring(i * w, muelle));
  }, [i, w, x]);
  const pildora = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <View style={[estilos.segmentado, style]} onLayout={(e: LayoutChangeEvent) => setAncho(e.nativeEvent.layout.width - 4)} accessibilityRole="tablist">
      {ancho > 0 && <Animated.View style={[estilos.segPildora, { width: w }, pildora]} />}
      {opciones.map((o) => (
        <Pulsable
          key={o.valor}
          style={estilos.segOpcion}
          escala={1}
          accessibilityRole="tab"
          accessibilityState={{ selected: o.valor === valor }}
          onPress={() => {
            if (o.valor !== valor) haptica.seleccion();
            alCambiar(o.valor);
          }}>
          <Texto v="pie" peso={o.valor === valor ? 'seminegrita' : 'medio'} tono={o.valor === valor ? 'texto' : 'suave'} numberOfLines={1}>
            {o.etiqueta}
          </Texto>
        </Pulsable>
      ))}
    </View>
  );
}

/** Pestañas de sección (píldoras con fondo de acento), en una fila que se desplaza: secciones de un módulo. */
export function Pildoras<T extends string>({
  opciones,
  valor,
  alCambiar,
  style,
  sangrado = esp.e4,
}: {
  opciones: { valor: T; etiqueta: string; icono?: NombreIcono; insignia?: number }[];
  valor: T;
  alCambiar: (v: T) => void;
  style?: StyleProp<ViewStyle>;
  /** Margen del contenedor (página, hoja o tarjeta: `esp.e4`): la fila se desplaza de borde a borde en vez de cortarse en él. */
  sangrado?: number;
}) {
  // La elegida se centra en la fila (si cabe): una píldora medio oculta al borde se ve entera al tocarla o al llegar elegida.
  const fila = useRef<ComponentRef<typeof ScrollView>>(null);
  const ancho = useRef(0);
  const sitios = useRef(new Map<string, { x: number; w: number }>());
  const centrar = (v: string, animado: boolean) => {
    const p = sitios.current.get(v);
    if (!p || !ancho.current) return;
    fila.current?.scrollTo({ x: Math.max(0, p.x + p.w / 2 - ancho.current / 2), animated: animado });
  };
  useEffect(() => {
    centrar(valor, true);
  }, [valor]);
  return (
    <ScrollView
      ref={fila}
      horizontal
      showsHorizontalScrollIndicator={false}
      onLayout={(e) => {
        ancho.current = e.nativeEvent.layout.width;
      }}
      style={{ marginHorizontal: -sangrado }}
      contentContainerStyle={[estilos.pildoras, { paddingHorizontal: sangrado }, style]}
      keyboardShouldPersistTaps="handled">
      {opciones.map((o) => {
        const sel = o.valor === valor;
        return (
          <Pulsable
            key={o.valor}
            onLayout={(e) => {
              const { x, width } = e.nativeEvent.layout;
              const nuevo = !sitios.current.has(o.valor);
              sitios.current.set(o.valor, { x, w: width });
              if (nuevo && sel) centrar(o.valor, false);
            }}
            escala={0.95}
            onPress={() => {
              if (!sel) haptica.seleccion();
              alCambiar(o.valor);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: sel }}
            testID={`pildora-${o.valor}`}
            style={[estilos.pildora, sel && { backgroundColor: colores.acentoSuave, borderColor: colores.acentoBorde }]}>
            {!!o.icono && <Icono nombre={o.icono} tam={15} color={sel ? colores.acentoClaro : colores.textoSuave} />}
            <Texto v="pie" peso={sel ? 'seminegrita' : 'medio'} tono={sel ? 'claro' : 'suave'}>
              {o.etiqueta}
            </Texto>
            {!!o.insignia && <Insignia valor={o.insignia} tono={sel ? 'acento' : 'neutro'} />}
          </Pulsable>
        );
      })}
    </ScrollView>
  );
}

/** Interruptor con los colores de la marca. */
export function Interruptor({ valor, alCambiar, deshabilitado, testID }: { valor: boolean; alCambiar: (v: boolean) => void; deshabilitado?: boolean; testID?: string }) {
  return (
    <Switch
      value={valor}
      onValueChange={(v) => {
        haptica.seleccion();
        alCambiar(v);
      }}
      disabled={deshabilitado}
      trackColor={{ false: 'rgba(255,255,255,0.14)', true: colores.acentoFuerte }}
      thumbColor="#ffffff"
      ios_backgroundColor="rgba(255,255,255,0.14)"
      testID={testID}
    />
  );
}

/**
 * Un ajuste que se enciende o apaga fuera de un `Grupo` (en una hoja, una tarjeta o bajo un campo): el texto alineado con los
 * campos de alrededor y el interruptor a la derecha. Toda la fila cambia el valor, no solo el interruptor.
 */
export function Opcion({ titulo, detalle, valor, alCambiar, deshabilitado, testID }: { titulo: string; detalle?: string; valor: boolean; alCambiar: (v: boolean) => void; deshabilitado?: boolean; testID?: string }) {
  return (
    <Pulsable
      onPress={() => {
        haptica.seleccion();
        alCambiar(!valor);
      }}
      disabled={deshabilitado}
      escala={1}
      accessibilityRole="switch"
      accessibilityState={{ checked: valor, disabled: deshabilitado }}
      accessibilityLabel={titulo}
      style={[estilos.opcion, deshabilitado && { opacity: 0.5 }]}>
      <View style={estilos.flex}>
        <Texto v="cuerpo">{titulo}</Texto>
        {!!detalle && (
          <Texto v="nota" tono="suave">
            {detalle}
          </Texto>
        )}
      </View>
      <Interruptor valor={valor} alCambiar={alCambiar} deshabilitado={deshabilitado} testID={testID} />
    </Pulsable>
  );
}

// ---------------------------------------------------------------- estados

/** Mensaje en línea: error, aviso, correcto o información (estado, finalización, advertencia, error). */
export function Aviso({ texto, tono = 'error', accion, alAccion, alCerrar, lineas }: { texto: string; tono?: 'error' | 'aviso' | 'ok' | 'info'; accion?: string; alAccion?: () => void; alCerrar?: () => void; lineas?: number }) {
  const t = {
    error: { c: colores.error, f: colores.errorSuave, i: 'alerta' as const },
    aviso: { c: colores.aviso, f: colores.avisoSuave, i: 'alerta' as const },
    ok: { c: colores.ok, f: colores.okSuave, i: 'check' as const },
    info: { c: colores.acentoClaro, f: colores.acentoSuave, i: 'info' as const },
  }[tono];
  return (
    <View style={[estilos.aviso, { backgroundColor: t.f }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Icono nombre={t.i} tam={17} color={t.c} />
      {/* Sin `selectable`: en Android un texto seleccionable toma el foco y deja sin teclado al campo que se está corrigiendo. */}
      <Texto v="pie" color={tono === 'info' ? colores.texto : t.c} style={estilos.flex} numberOfLines={lineas}>
        {texto}
      </Texto>
      {!!accion && (
        <Pulsable onPress={alAccion} hitSlop={8}>
          <Texto v="pie" peso="seminegrita" color={t.c}>
            {accion}
          </Texto>
        </Pulsable>
      )}
      {!!alCerrar && (
        <Pulsable onPress={alCerrar} hitSlop={10} accessibilityLabel="Cerrar aviso" escala={0.9}>
          <Icono nombre="cerrar" tam={15} color={t.c} />
        </Pulsable>
      )}
    </View>
  );
}

/** Estado vacío: loseta con icono, qué falta y qué hacer (una acción). */
export function Vacio({ icono = 'info', titulo, texto, accion, alAccion }: { icono?: NombreIcono; titulo: string; texto?: string; accion?: string; alAccion?: () => void }) {
  return (
    <View style={estilos.vacio}>
      <View style={estilos.vacioIcono}>
        <Icono nombre={icono} tam={24} color={colores.acento} />
      </View>
      <Texto v="destacado" centro>
        {titulo}
      </Texto>
      {!!texto && (
        <Texto v="pie" tono="suave" centro style={{ maxWidth: 320 }}>
          {texto}
        </Texto>
      )}
      {!!accion && <Boton titulo={accion} variante="primario" compacto onPress={alAccion} style={{ marginTop: esp.e2 }} />}
    </View>
  );
}

/** Indicador giratorio cuando no se conoce la forma de lo que llega. */
export function Cargando({ texto, pantalla }: { texto?: string; pantalla?: boolean }) {
  return (
    <View style={[estilos.cargando, pantalla && { flex: 1, paddingVertical: esp.e7 }]}>
      <ActivityIndicator color={colores.acento} />
      {!!texto && (
        <Texto v="pie" tono="suave">
          {texto}
        </Texto>
      )}
    </View>
  );
}

/** Esqueletos cuando se conoce la forma (listas, tarjetas); con «reducir movimiento», sin brillo. */
export function Esqueletos({ n = 4, alto = medida.fila }: { n?: number; alto?: number }) {
  const reducido = useReducedMotion();
  const o = useSharedValue(0.5);
  useEffect(() => {
    if (!reducido) o.set(withRepeat(withSequence(withTiming(1, { duration: 800 }), withTiming(0.5, { duration: 800 })), -1));
  }, [reducido, o]);
  const animado = useAnimatedStyle(() => ({ opacity: o.get() }));
  return (
    <View style={{ gap: esp.e2 }} accessibilityLabel="Cargando">
      {Array.from({ length: n }, (_, i) => (
        <Animated.View key={i} style={[estilos.esqueleto, { height: alto, width: i % 3 === 2 ? '72%' : '100%' }, animado]} />
      ))}
    </View>
  );
}

/** Barra de progreso (subidas, consumo). */
export function Progreso({ valor, color = colores.acento }: { valor: number; color?: string }) {
  return (
    <View style={estilos.progreso}>
      <View style={[estilos.progresoRelleno, { width: `${Math.round(Math.min(Math.max(valor, 0), 1) * 100)}%`, backgroundColor: color }]} />
    </View>
  );
}

export const Separador = () => <View style={estilos.separadorSuelto} />;

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  tarjeta: { backgroundColor: colores.sutil, borderColor: colores.bordeTenue, borderWidth: StyleSheet.hairlineWidth, borderTopColor: colores.canto, borderRadius: radio.lg, padding: esp.e4, gap: esp.e2 },
  seccion: { gap: esp.e2 },
  seccionCab: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: esp.e1, minHeight: 22 },
  grupo: { backgroundColor: colores.sutil, borderColor: colores.bordeTenue, borderWidth: StyleSheet.hairlineWidth, borderTopColor: colores.canto, borderRadius: radio.lg, overflow: 'hidden' },
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: colores.borde, marginLeft: esp.e4 },
  separadorSuelto: { height: StyleSheet.hairlineWidth, backgroundColor: colores.borde },
  fila: { flexDirection: 'row', alignItems: 'center', gap: esp.e3, paddingHorizontal: esp.e4, paddingVertical: 11, minHeight: medida.fila },
  opcion: { flexDirection: 'row', alignItems: 'center', gap: esp.e3, minHeight: medida.fila, paddingVertical: esp.e1 },
  loseta: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  valor: { maxWidth: '40%' },
  insignia: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: StyleSheet.hairlineWidth, borderRadius: radio.pildora, paddingHorizontal: 11, height: 30 },
  segmentado: { flexDirection: 'row', backgroundColor: colores.hundido, borderRadius: radio.base, padding: 2, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.borde },
  segPildora: { position: 'absolute', top: 2, bottom: 2, left: 2, borderRadius: radio.base - 2, backgroundColor: colores.elevado, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.bordeFuerte },
  segOpcion: { flex: 1, height: 34, alignItems: 'center', justifyContent: 'center', paddingHorizontal: esp.e2 },
  pildoras: { gap: esp.e2, paddingVertical: 2 },
  pildora: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 13, borderRadius: radio.pildora, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.borde, backgroundColor: colores.sutil },
  aviso: { flexDirection: 'row', alignItems: 'flex-start', gap: esp.e2, borderRadius: radio.base, paddingHorizontal: esp.e3, paddingVertical: 10 },
  vacio: { alignItems: 'center', gap: esp.e2, paddingVertical: esp.e6, paddingHorizontal: esp.e4 },
  vacioIcono: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.acentoSuave, borderWidth: StyleSheet.hairlineWidth, borderColor: colores.acentoBorde, marginBottom: esp.e1 },
  cargando: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: esp.e2, padding: esp.e5 },
  esqueleto: { borderRadius: radio.base, backgroundColor: colores.hover },
  progreso: { height: 6, borderRadius: 3, backgroundColor: colores.hundido, overflow: 'hidden' },
  progresoRelleno: { height: '100%', borderRadius: 3 },
});
