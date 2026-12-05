// Generado desde terminal-desk/src/renderer/components/Iconos.tsx y chat/Iconos.tsx (mismos trazos que el escritorio).
// Para añadir uno: mismo estilo (24×24, trazo 2, extremos redondeados) en DATOS.
import { memo } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path, Polygon, Polyline, Rect } from 'react-native-svg';

import { colores } from './tokens';

type Elemento = readonly [string, Readonly<Record<string, string | number>>];
type DatoIcono = { readonly e: readonly Elemento[]; readonly relleno?: boolean };

/** Iconos del chat: trazo más fino (1,8), como en el escritorio. */
const FINOS = new Set(["abajo", "alertaChat", "altavoz", "archivar", "archivoChat", "basuraChat", "bloquear", "burbujas", "buscarChat", "camara", "campanaChat", "campanaNo", "candado", "carpetaChat", "cerrarChat", "clipChat", "colgar", "copiarChat", "descargar", "detenerChat", "editar", "emoji", "enlace", "enviar", "escoba", "escudoChat", "grabar", "masChat", "mic", "micNo", "ojo", "ojoNo", "pantalla", "pantallaNo", "pausa", "personaMas", "play", "reaccion", "relojChat", "responder", "telefono", "video", "videoNo", "volverChat"]);

const DATOS = {
  carpeta: {"e":[["path",{"d":"M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"}]]},
  tareas: {"e":[["rect",{"x":"3","y":"4","width":"18","height":"16","rx":"2"}],["path",{"d":"m8 12 3 3 5-6"}]]},
  chat: {"e":[["path",{"d":"M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.3A8 8 0 1 1 21 12z"}]]},
  mas: {"e":[["path",{"d":"M12 5v14M5 12h14"}]]},
  menos: {"e":[["path",{"d":"M5 12h14"}]]},
  engranaje: {"e":[["circle",{"cx":"12","cy":"12","r":"3"}],["path",{"d":"M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"}]]},
  terminal: {"e":[["path",{"d":"m4 17 6-6-6-6M12 19h8"}]]},
  rejilla: {"e":[["rect",{"x":"3","y":"3","width":"7","height":"7","rx":"1"}],["rect",{"x":"14","y":"3","width":"7","height":"7","rx":"1"}],["rect",{"x":"3","y":"14","width":"7","height":"7","rx":"1"}],["rect",{"x":"14","y":"14","width":"7","height":"7","rx":"1"}]]},
  pestanas: {"e":[["path",{"d":"M3 8a2 2 0 0 1 2-2h4l1 2h9a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"}]]},
  cerrar: {"e":[["path",{"d":"M18 6 6 18M6 6l12 12"}]]},
  check: {"e":[["path",{"d":"M20 6 9 17l-5-5"}]]},
  chevron: {"e":[["path",{"d":"m9 6 6 6-6 6"}]]},
  basura: {"e":[["path",{"d":"M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"}]]},
  abrirTodas: {"e":[["path",{"d":"m5 4 14 8-14 8z"}]]},
  detener: {"e":[["rect",{"x":"6","y":"6","width":"12","height":"12","rx":"1.5"}]]},
  chispa: {"e":[["path",{"d":"M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 16l.7 1.8L21.5 18.5l-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"}]]},
  lapiz: {"e":[["path",{"d":"M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"}]]},
  reiniciar: {"e":[["path",{"d":"M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"}]]},
  ventana: {"e":[["path",{"d":"M15 3h6v6M10 14 21 3M18 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"}]]},
  copiar: {"e":[["rect",{"x":"9","y":"9","width":"13","height":"13","rx":"2"}],["path",{"d":"M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"}]]},
  pegar: {"e":[["path",{"d":"M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"}],["rect",{"x":"8","y":"2","width":"8","height":"4","rx":"1"}]]},
  seleccionar: {"e":[["path",{"d":"M4 4h4M4 4v4M20 4h-4M20 4v4M4 20h4M4 20v-4M20 20h-4M20 20v-4M9 12h6"}]]},
  limpiar: {"e":[["path",{"d":"M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"}]]},
  volver: {"e":[["path",{"d":"M9 14 4 9l5-5M4 9h11a5 5 0 0 1 5 5v6"}]]},
  agente: {"e":[["rect",{"x":"4","y":"8","width":"16","height":"12","rx":"3"}],["path",{"d":"M12 8V4M9 14h.01M15 14h.01M2 14h2M20 14h2"}],["circle",{"cx":"12","cy":"3","r":"1"}]]},
  actividad: {"e":[["path",{"d":"M22 12h-4l-3 9L9 3l-3 9H2"}]]},
  cerebro: {"e":[["path",{"d":"M9.5 3a3 3 0 0 0-3 3 3 3 0 0 0-2.5 4.6A3.5 3.5 0 0 0 6 17a3 3 0 0 0 3.5 3 2.5 2.5 0 0 0 2.5-2.5v-13A2.5 2.5 0 0 0 9.5 3zM14.5 3a3 3 0 0 1 3 3 3 3 0 0 1 2.5 4.6A3.5 3.5 0 0 1 18 17a3 3 0 0 1-3.5 3 2.5 2.5 0 0 1-2.5-2.5"}]]},
  rama: {"e":[["circle",{"cx":"6","cy":"5","r":"2"}],["circle",{"cx":"6","cy":"19","r":"2"}],["circle",{"cx":"18","cy":"8","r":"2"}],["path",{"d":"M6 7v10M18 10c0 4-6 3-12 7"}]]},
  rayo: {"e":[["path",{"d":"M13 2 3 14h8l-1 8 10-12h-8z"}]]},
  escudo: {"e":[["path",{"d":"M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6z"}],["path",{"d":"m9 12 2 2 4-4"}]]},
  archivo: {"e":[["path",{"d":"M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"}],["path",{"d":"M14 3v5h5M9 13h6M9 17h4"}]]},
  reloj: {"e":[["circle",{"cx":"12","cy":"12","r":"9"}],["path",{"d":"M12 7v5l3 2"}]]},
  servidor: {"e":[["rect",{"x":"3","y":"4","width":"18","height":"7","rx":"2"}],["rect",{"x":"3","y":"13","width":"18","height":"7","rx":"2"}],["path",{"d":"M7 7.5h.01M7 16.5h.01"}]]},
  buscar: {"e":[["circle",{"cx":"11","cy":"11","r":"7"}],["path",{"d":"m20 20-3.5-3.5"}]]},
  evals: {"e":[["path",{"d":"M9 11l3 3 8-8"}],["path",{"d":"M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9"}]]},
  api: {"e":[["path",{"d":"M4 8h6M4 16h6M14 6l6 6-6 6"}],["circle",{"cx":"7","cy":"12","r":"1.5"}]]},
  globo: {"e":[["circle",{"cx":"12","cy":"12","r":"9"}],["path",{"d":"M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"}]]},
  alerta: {"e":[["path",{"d":"M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"}]]},
  info: {"e":[["circle",{"cx":"12","cy":"12","r":"10"}],["path",{"d":"M12 16v-4M12 8h.01"}]]},
  libro: {"e":[["path",{"d":"M4 5a2 2 0 0 1 2-2h5v18H6a2 2 0 0 1-2-2zM11 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"}]]},
  teclado: {"e":[["rect",{"x":"2","y":"6","width":"20","height":"12","rx":"2"}],["path",{"d":"M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"}]]},
  usuario: {"e":[["circle",{"cx":"12","cy":"8","r":"4"}],["path",{"d":"M4 21a8 8 0 0 1 16 0"}]]},
  nota: {"e":[["path",{"d":"M5 3h14a2 2 0 0 1 2 2v9l-7 7H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"}],["path",{"d":"M14 21v-5a2 2 0 0 1 2-2h5M7 8h10M7 12h6"}]]},
  panelLateral: {"e":[["rect",{"x":"3","y":"4","width":"18","height":"16","rx":"2"}],["path",{"d":"M9 4v16"}]]},
  nube: {"e":[["path",{"d":"M7 18a4 4 0 0 1-.6-7.96A6 6 0 0 1 18 9.5a4.5 4.5 0 0 1-.5 8.5z"}],["path",{"d":"M12 11v6m0 0-2.5-2.5M12 17l2.5-2.5"}]]},
  monitor: {"e":[["rect",{"x":"3","y":"4","width":"18","height":"12","rx":"2"}],["path",{"d":"M8 20h8M12 16v4"}]]},
  gitHub: {"e":[["path",{"d":"M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"}]]},
  carpetaAbierta: {"e":[["path",{"d":"M3 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v1"}],["path",{"d":"M3 17V9h16.5a1.5 1.5 0 0 1 1.4 2l-2 6a2 2 0 0 1-1.9 1.5H5a2 2 0 0 1-2-2z"}]]},
  archivoNuevo: {"e":[["path",{"d":"M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"}],["path",{"d":"M14 3v5h5M12 11v6M9 14h6"}]]},
  carpetaNueva: {"e":[["path",{"d":"M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"}],["path",{"d":"M12 10v6M9 13h6"}]]},
  plegar: {"e":[["path",{"d":"m7 20 5-5 5 5M7 4l5 5 5-5"}]]},
  clip: {"e":[["path",{"d":"m21 12-8.5 8.5a5 5 0 0 1-7-7L14 5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.4a1.7 1.7 0 0 1-2.4-2.4L15.5 8"}]]},
  imagen: {"e":[["rect",{"x":"3","y":"4","width":"18","height":"16","rx":"2"}],["circle",{"cx":"9","cy":"10","r":"1.6"}],["path",{"d":"m21 16-4.5-4.5L8 20"}]]},
  estrella: {"e":[["path",{"d":"m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"}]]},
  campana: {"e":[["path",{"d":"M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"}],["path",{"d":"M10.3 21a1.94 1.94 0 0 0 3.4 0"}]]},
  campanaTachada: {"e":[["path",{"d":"M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"}],["path",{"d":"M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"}],["path",{"d":"M10.3 21a1.94 1.94 0 0 0 3.4 0"}],["path",{"d":"m2 2 20 20"}]]},
  inicio: {"e":[["path",{"d":"M3 11.5 12 4l9 7.5"}],["path",{"d":"M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9"}]]},
  celular: {"e":[["rect",{"x":"7","y":"2.5","width":"10","height":"19","rx":"2.5"}],["path",{"d":"M11 18.5h2"}]]},
  telefono: {"e":[["path",{"d":"M5 4h3.2l1.6 4-2.1 1.3a11 11 0 0 0 5 5l1.3-2.1 4 1.6V17a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z"}]]},
  colgar: {"e":[["path",{"d":"M3.5 14.5c4.7-4.2 12.3-4.2 17 0l-1.9 2.6-3.4-1.4v-2.5a11 11 0 0 0-6.4 0v2.5l-3.4 1.4z"}]]},
  video: {"e":[["rect",{"x":"3","y":"6.5","width":"12.5","height":"11","rx":"2.5"}],["path",{"d":"m15.5 10.5 5-3v9l-5-3"}]]},
  videoNo: {"e":[["path",{"d":"M10 6.5h3a2.5 2.5 0 0 1 2.5 2.5v3.5M15.5 15.5V15a2.5 2.5 0 0 1-2.5 2.5H5.5A2.5 2.5 0 0 1 3 15V9a2.5 2.5 0 0 1 1.6-2.3"}],["path",{"d":"m15.5 10.5 5-3v9l-3.2-1.9M3 3l18 18"}]]},
  ojo: {"e":[["path",{"d":"M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"}],["circle",{"cx":"12","cy":"12","r":"3"}]]},
  ojoNo: {"e":[["path",{"d":"M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-2.7 3.6M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"}]]},
  mic: {"e":[["rect",{"x":"9","y":"3","width":"6","height":"11","rx":"3"}],["path",{"d":"M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"}]]},
  micNo: {"e":[["path",{"d":"M15 10V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 4.9 2.3M18.5 11a6.4 6.4 0 0 1-1 3.4M5.5 11a6.5 6.5 0 0 0 10.2 5.4M12 17.5V21M3 3l18 18"}]]},
  masChat: {"e":[["circle",{"cx":"5.5","cy":"12","r":"1.7"}],["circle",{"cx":"12","cy":"12","r":"1.7"}],["circle",{"cx":"18.5","cy":"12","r":"1.7"}]],"relleno":true},
  clipChat: {"e":[["path",{"d":"m20 11.5-7.8 7.8a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"}]]},
  emoji: {"e":[["circle",{"cx":"12","cy":"12","r":"9"}],["path",{"d":"M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"}]]},
  enviar: {"e":[["path",{"d":"M12 19V5M6 11l6-6 6 6"}]]},
  buscarChat: {"e":[["circle",{"cx":"11","cy":"11","r":"6.5"}],["path",{"d":"m20 20-4.4-4.4"}]]},
  cerrarChat: {"e":[["path",{"d":"M6 6l12 12M18 6 6 18"}]]},
  volverChat: {"e":[["path",{"d":"m15 5-7 7 7 7"}]]},
  abajo: {"e":[["path",{"d":"m6 9 6 6 6-6"}]]},
  responder: {"e":[["path",{"d":"M9 14 4 9l5-5"}],["path",{"d":"M4 9h10a6 6 0 0 1 6 6v4"}]]},
  copiarChat: {"e":[["rect",{"x":"8","y":"8","width":"12","height":"12","rx":"2.5"}],["path",{"d":"M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"}]]},
  editar: {"e":[["path",{"d":"M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"}],["path",{"d":"m13.5 6.5 4 4"}]]},
  basuraChat: {"e":[["path",{"d":"M4 7h16M9 7V4.5h6V7M6 7l1 13h10l1-13M10 11v5M14 11v5"}]]},
  reaccion: {"e":[["path",{"d":"M20 12a8 8 0 1 1-8-8"}],["path",{"d":"M8.5 14.5a4.5 4.5 0 0 0 7 0M9 10h.01M15 10h.01M19 2v6M16 5h6"}]]},
  archivoChat: {"e":[["path",{"d":"M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"}],["path",{"d":"M14 3v5h5"}]]},
  descargar: {"e":[["path",{"d":"M12 4v11M7 10.5l5 5 5-5M5 20h14"}]]},
  martillo: {"e":[["path",{"d":"m14 7 3-3 3 3-3 3"}],["path",{"d":"m15.5 8.5-11 11a1.5 1.5 0 0 1-2-2l11-11"}],["path",{"d":"m11 4 4 4"}]]},
  camara: {"e":[["path",{"d":"M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"}],["circle",{"cx":"12","cy":"13","r":"3.5"}]]},
  campanaChat: {"e":[["path",{"d":"M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4"}]]},
  campanaNo: {"e":[["path",{"d":"M8.3 5.4A6 6 0 0 1 18 11v4M6 11v5l-1.5 2H18M10 21h4M3 3l18 18"}]]},
  archivar: {"e":[["rect",{"x":"3","y":"4","width":"18","height":"4.5","rx":"1.5"}],["path",{"d":"M5 8.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5M10 12.5h4"}]]},
  bloquear: {"e":[["circle",{"cx":"12","cy":"12","r":"9"}],["path",{"d":"m5.6 5.6 12.8 12.8"}]]},
  escoba: {"e":[["path",{"d":"M14 4 9.5 12M5 21l1-6.5 6.5 3L12 21zM6 14.5 9 11l6 3-2.5 3.5"}]]},
  personaMas: {"e":[["circle",{"cx":"10","cy":"8","r":"4"}],["path",{"d":"M3 20a7 7 0 0 1 12.5-4.3M19 14v6M16 17h6"}]]},
  burbujas: {"e":[["path",{"d":"M15 9.5A6.5 6.5 0 0 0 2.6 12.4L2 16l3.4-.9A6.5 6.5 0 0 0 15 9.5z"}],["path",{"d":"M9.5 16.3a6.5 6.5 0 0 0 9.1 1.8L22 19l-.6-3.6A6.5 6.5 0 0 0 17 7"}]]},
  enlace: {"e":[["path",{"d":"M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6"}],["path",{"d":"M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"}]]},
  relojChat: {"e":[["circle",{"cx":"12","cy":"12","r":"8.5"}],["path",{"d":"M12 7.5V12l3 2"}]]},
  candado: {"e":[["rect",{"x":"5","y":"11","width":"14","height":"10","rx":"2.5"}],["path",{"d":"M8 11V8a4 4 0 0 1 8 0v3"}]]},
  escudoChat: {"e":[["path",{"d":"M12 3 5 6v5c0 4.4 3 8.3 7 10 4-1.7 7-5.6 7-10V6z"}],["path",{"d":"m9 12 2 2 4-4"}]]},
  alertaChat: {"e":[["circle",{"cx":"12","cy":"12","r":"9"}],["path",{"d":"M12 7.5v5.5M12 16.5h.01"}]]},
  play: {"e":[["path",{"d":"M8 5.2v13.6a1 1 0 0 0 1.5.9l10.6-6.8a1 1 0 0 0 0-1.7L9.5 4.3A1 1 0 0 0 8 5.2z"}]],"relleno":true},
  pausa: {"e":[["rect",{"x":"6","y":"4.5","width":"4","height":"15","rx":"1.3"}],["rect",{"x":"14","y":"4.5","width":"4","height":"15","rx":"1.3"}]],"relleno":true},
  altavoz: {"e":[["path",{"d":"M4 9.5h3.5L12 5.5v13l-4.5-4H4z"}],["path",{"d":"M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"}]]},
  pantalla: {"e":[["rect",{"x":"2.5","y":"4","width":"19","height":"13","rx":"2.5"}],["path",{"d":"M8.5 21h7M12 17v4M12 13.5V8M9.5 10.5 12 8l2.5 2.5"}]]},
  pantallaNo: {"e":[["path",{"d":"M7 4h12a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-1.2 2.1M17 17H5a2.5 2.5 0 0 1-2.5-2.5v-8A2.5 2.5 0 0 1 3.4 4.6M8.5 21h7M12 17v4M3 3l18 18"}]]},
  grabar: {"e":[["circle",{"cx":"12","cy":"12","r":"8.5"}],["circle",{"cx":"12","cy":"12","r":"4","fill":"currentColor","stroke":"none"}]]},
  detenerChat: {"e":[["rect",{"x":"6","y":"6","width":"12","height":"12","rx":"2.5"}]],"relleno":true},
  carpetaChat: {"e":[["path",{"d":"M3 7.5A2.5 2.5 0 0 1 5.5 5h3.8l2 2.2h7.2A2.5 2.5 0 0 1 21 9.7v7.8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"}]]},
  puntos: {"e":[["circle",{"cx":5,"cy":12,"r":1.4,"fill":"currentColor"}],["circle",{"cx":12,"cy":12,"r":1.4,"fill":"currentColor"}],["circle",{"cx":19,"cy":12,"r":1.4,"fill":"currentColor"}]]},
  qr: {"e":[["rect",{"x":3,"y":3,"width":7,"height":7,"rx":1.5}],["rect",{"x":14,"y":3,"width":7,"height":7,"rx":1.5}],["rect",{"x":3,"y":14,"width":7,"height":7,"rx":1.5}],["path",{"d":"M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"}]]},
  salir: {"e":[["path",{"d":"M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"}]]},
  llave: {"e":[["circle",{"cx":7.5,"cy":15.5,"r":4.5}],["path",{"d":"m10.7 12.3 9.3-9.3M17 6l3 3M14.5 8.5l2 2"}]]},
  lista: {"e":[["path",{"d":"M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"}]]},
  guardar: {"e":[["path",{"d":"M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"}],["path",{"d":"M17 21v-8H7v8M7 3v5h8"}]]},
  flechaArriba: {"e":[["path",{"d":"M12 19V5M5 12l7-7 7 7"}]]},
  flechaAbajo: {"e":[["path",{"d":"M12 5v14M19 12l-7 7-7-7"}]]},
  etiqueta: {"e":[["path",{"d":"M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"}],["path",{"d":"M7.5 7.5h.01"}]]},
  fusion: {"e":[["circle",{"cx":18,"cy":18,"r":3}],["circle",{"cx":6,"cy":6,"r":3}],["path",{"d":"M6 21V9a9 9 0 0 0 9 9"}]]},
  commit: {"e":[["circle",{"cx":12,"cy":12,"r":3.5}],["path",{"d":"M3 12h5.5M15.5 12H21"}]]},
  filtro: {"e":[["path",{"d":"M3 5h18l-7 8.5V19l-4 2v-7.5z"}]]},
  deshacer: {"e":[["path",{"d":"M9 14 4 9l5-5"}],["path",{"d":"M4 9h10.5a5.5 5.5 0 0 1 0 11H11"}]]},
  enviarCaja: {"e":[["path",{"d":"M22 2 11 13M22 2l-7 20-4-9-9-4z"}]]},
  grupo: {"e":[["rect",{"x":3,"y":3,"width":18,"height":18,"rx":3}],["path",{"d":"M3 9h18M9 21V9"}]]},
  tablero: {"e":[["rect",{"x":3,"y":3,"width":5,"height":18,"rx":1.5}],["rect",{"x":10,"y":3,"width":5,"height":12,"rx":1.5}],["rect",{"x":17,"y":3,"width":4,"height":8,"rx":1.5}]]},
  contactos: {"e":[["circle",{"cx":9,"cy":8,"r":3.5}],["path",{"d":"M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"}]]},
  cursor: {"e":[["path",{"d":"M4 3l7 17 2.5-7.5L21 10z"}]]},
  teclaArriba: {"e":[["path",{"d":"m6 15 6-6 6 6"}]]},
} satisfies Record<string, DatoIcono>;

export type NombreIcono = keyof typeof DATOS;

const COMPONENTES = { path: Path, rect: Rect, circle: Circle, line: Line, polyline: Polyline, polygon: Polygon, ellipse: Ellipse } as const;

/** Icono SVG del sistema de diseño (hereda el color que se le pase). `rot` gira en grados (chevrons). */
export const Icono = memo(function Icono({ nombre, tam = 20, color = colores.texto, grosor, rot, style }: { nombre: NombreIcono; tam?: number; color?: string; grosor?: number; rot?: number; style?: StyleProp<ViewStyle> }) {
  const dato: DatoIcono = DATOS[nombre];
  const trazo = grosor ?? (FINOS.has(nombre) ? 1.8 : 2);
  return (
    <Svg
      width={tam}
      height={tam}
      viewBox="0 0 24 24"
      fill={dato.relleno ? color : 'none'}
      stroke={dato.relleno ? 'none' : color}
      strokeWidth={trazo}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={[rot ? { transform: [{ rotate: `${rot}deg` }] } : null, style]}
      pointerEvents="none">
      {dato.e.map(([tag, props], i) => {
        const C = COMPONENTES[tag as keyof typeof COMPONENTES];
        const p = Object.fromEntries(Object.entries(props).map(([k, v]) => [k, v === 'currentColor' ? color : v]));
        return C ? <C key={i} {...(p as object)} /> : null;
      })}
    </Svg>
  );
});
