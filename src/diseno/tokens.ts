/**
 * Sistema de diseño de Odesk (móvil): la misma dirección visual que el escritorio (`terminal-desk/src/renderer/diseno/tokens.css`),
 * adaptada a pantallas táctiles. Solo modo oscuro. Única fuente de verdad: ninguna pantalla define colores, radios o duraciones
 * sueltos; si falta algo, se añade aquí.
 *
 * Diferencias a propósito con el escritorio: tipografía y controles más grandes (dedo, no puntero; mínimo 44 pt de objetivo),
 * radios un poco mayores y sombras casi nulas (en OLED la profundidad se lee por el material, no por la sombra).
 */

export const colores = {
  // superficies: de la más profunda (contenido) a la más elevada (menús)
  fondo: '#0a0b0e',
  lateral: '#0f1116',
  elevado: '#16181f',
  popover: '#171a21',
  hover: 'rgba(255, 255, 255, 0.06)',
  sutil: 'rgba(255, 255, 255, 0.035)',
  hundido: 'rgba(0, 0, 0, 0.28)',
  presionado: 'rgba(255, 255, 255, 0.08)',

  // bordes translúcidos: separan sin pesar
  bordeTenue: 'rgba(255, 255, 255, 0.055)',
  borde: 'rgba(255, 255, 255, 0.08)',
  bordeFuerte: 'rgba(255, 255, 255, 0.13)',
  bordeHover: 'rgba(255, 255, 255, 0.22)',
  /** Canto de luz: borde superior de un material (la luz que «cae» sobre él). */
  canto: 'rgba(255, 255, 255, 0.07)',

  // texto: tres niveles; el tenue cumple 4.5:1 sobre el fondo
  texto: '#f0f0f3',
  textoSuave: '#a9a9b6',
  textoTenue: '#84848f',

  // marca y estados
  acento: '#8b93ff',
  acentoFuerte: '#6366f1',
  acentoClaro: '#c7cbff',
  acentoSuave: 'rgba(129, 140, 248, 0.14)',
  acentoBorde: 'rgba(129, 140, 248, 0.32)',
  violeta: '#c084fc',
  ok: '#34d399',
  okSuave: 'rgba(52, 211, 153, 0.12)',
  aviso: '#fbbf24',
  avisoSuave: 'rgba(251, 191, 36, 0.12)',
  error: '#f87171',
  errorSuave: 'rgba(248, 113, 113, 0.12)',
  glowAcento: 'rgba(99, 102, 241, 0.16)',
  glowVioleta: 'rgba(192, 132, 252, 0.1)',

  // materiales: más pesado = región estructural (barras); más ligero = elemento interactivo
  // casi opaco: sin desenfoque real (Android), un 6 % de transparencia deja leer el texto que pasa por debajo
  materialGrueso: 'rgba(13, 14, 19, 0.985)',
  materialMedio: 'rgba(18, 20, 26, 0.9)',
  materialFino: 'rgba(24, 26, 33, 0.97)',
  velo: 'rgba(4, 5, 8, 0.62)',

  // terminal (como xterm en el escritorio)
  terminalFondo: '#07080b',
  terminalTexto: '#e6e6ea',
} as const;

/** Degradados (para `expo-linear-gradient`). */
export const degradados = {
  marca: ['#6366f1', '#a78bfa', '#c084fc'] as const,
  primario: ['#7a81fb', '#6366f1'] as const,
  peligro: ['#f87171', '#dc4f4f'] as const,
};

/** Familias cargadas en `fuentes.ts`: Inter (interfaz) y JetBrains Mono (código), las mismas del escritorio. */
export const familias = {
  regular: 'Inter_400Regular',
  medio: 'Inter_500Medium',
  seminegrita: 'Inter_600SemiBold',
  negrita: 'Inter_700Bold',
  mono: 'JetBrainsMono_400Regular',
  monoMedio: 'JetBrainsMono_500Medium',
  /** Sin ligaduras, para la salida y la entrada de las terminales (como xterm). */
  terminal: 'JetBrainsMonoNL_400Regular',
} as const;

/**
 * Escala tipográfica: tamaño, interlineado y tracking van juntos (texto grande = más apretado; pequeño = un poco más abierto).
 * El tracking va en puntos (React Native no admite `em`): tamaño × em del escritorio.
 */
export const tipo = {
  micro: { fontSize: 11, lineHeight: 14, letterSpacing: 0.66, fontFamily: familias.seminegrita },
  nota: { fontSize: 12.5, lineHeight: 17, letterSpacing: 0.05, fontFamily: familias.regular },
  pie: { fontSize: 13.5, lineHeight: 19, letterSpacing: 0, fontFamily: familias.regular },
  cuerpo: { fontSize: 15, lineHeight: 21.5, letterSpacing: -0.1, fontFamily: familias.regular },
  destacado: { fontSize: 15.5, lineHeight: 21, letterSpacing: -0.2, fontFamily: familias.seminegrita },
  titulo: { fontSize: 19, lineHeight: 24, letterSpacing: -0.38, fontFamily: familias.seminegrita },
  pagina: { fontSize: 30, lineHeight: 35, letterSpacing: -0.84, fontFamily: familias.negrita },
  codigo: { fontSize: 12.5, lineHeight: 18, letterSpacing: 0, fontFamily: familias.mono },
} as const;
export type VarianteTexto = keyof typeof tipo;

/** Espaciado: escala de 4 (igual que `--e1`…`--e7`). */
export const esp = { e1: 4, e2: 8, e3: 12, e4: 16, e5: 24, e6: 32, e7: 48 } as const;

/** Forma. */
export const radio = { sm: 8, base: 11, lg: 14, xl: 20, hoja: 26, pildora: 999 } as const;

/** Medidas de la estructura (objetivo táctil mínimo de 44 pt). */
export const medida = {
  control: 46,
  controlCompacto: 36,
  fila: 52,
  barra: 52,
  pestanas: 58,
  lectura: 760,
  toque: 44,
} as const;

/**
 * Movimiento (Reanimated `withSpring`). Muelle críticamente amortiguado por defecto (damping 1.0, response 0.4 s): sin rebote.
 * Con rebote (damping 0.8) solo cuando el gesto trae impulso (arrastrar una hoja y soltarla).
 */
export const muelle = { dampingRatio: 1, duration: 420 } as const;
export const muelleRebote = { dampingRatio: 0.8, duration: 380 } as const;
export const muelleHoja = { dampingRatio: 0.86, duration: 360 } as const;
export const duracion = { rapido: 120, medio: 220, lento: 320 } as const;

/** Escala al pulsar (respuesta inmediata al tocar, no al soltar). */
export const PRESION = 0.97;
