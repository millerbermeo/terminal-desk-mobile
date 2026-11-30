import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Aviso, Boton, Campo, Chip, colores, esp, familias, Pantalla, Texto } from '@/diseno';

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
    const etiqueta = `${k}${requeridos.has(k) ? ' *' : ''}`;
    if (k === 'proyecto_id' && proyectos.length)
      return (
        <View key={k} style={estilos.campo}>
          <Texto v="pie" peso="medio" tono="suave">
            {etiqueta}
          </Texto>
          <SelectorProyecto proyectos={proyectos} valor={v || undefined} alCambiar={(x) => poner(x ?? '')} todos />
        </View>
      );
    if (p.enum || t === 'boolean')
      return (
        <View key={k} style={estilos.campo}>
          <Texto v="pie" peso="medio" tono="suave">
            {etiqueta}
          </Texto>
          {!!p.description && (
            <Texto v="nota" tono="tenue">
              {p.description}
            </Texto>
          )}
          <View style={estilos.opciones}>
            {(p.enum ?? ['true', 'false']).map((o) => (
              <Chip key={o} texto={t === 'boolean' ? (o === 'true' ? 'Sí' : 'No') : o} activo={v === o} alPulsar={() => poner(v === o ? '' : o)} />
            ))}
          </View>
        </View>
      );
    return (
      <Campo
        key={k}
        etiqueta={etiqueta}
        ayuda={p.description}
        value={v}
        onChangeText={poner}
        placeholder={t === 'array' ? 'valores separados por comas' : t === 'object' ? '{ … } (JSON)' : t}
        keyboardType={t === 'number' || t === 'integer' ? 'numeric' : 'default'}
        autoCapitalize="none"
        autoCorrect={false}
        multiline={t === 'object' || k === 'texto' || k === 'mensaje' || k === 'plantilla' || k === 'cuerpo' || k === 'prompt'}
        mono={t === 'object' || t === 'array'}
        testID={`campo-${k}`}
      />
    );
  };

  return (
    <Pantalla titulo={nombre} subtitulo={def ? `${def.riesgo === 'lectura' ? 'Solo lee' : def.riesgo === 'escritura' ? 'Cambia cosas' : 'Ejecuta o publica'}` : undefined}>
      <AvisoEquipo id={id} />
      {!def && !lista.isLoading && <Aviso texto="Esa herramienta no está disponible." />}
      {def && (
        <>
          <Texto tono="suave">{def.descripcion}</Texto>
          {props.map(([k, p]) => campo(k, p))}
          <Boton titulo="Ejecutar en el PC" icono="play" variante="primario" onPress={() => void ejecutar()} cargando={ocupado} disabled={!listo} testID="herramienta-ejecutar" />
        </>
      )}
      {resultado && (
        <View style={[estilos.resultado, resultado.error && { backgroundColor: colores.errorSuave }]}>
          <ScrollView horizontal>
            <Text selectable style={[estilos.mono, resultado.error && { color: colores.error }]} testID="herramienta-resultado">
              {resultado.texto}
            </Text>
          </ScrollView>
        </View>
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  campo: { gap: 6 },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: esp.e2 },
  resultado: { borderRadius: 12, padding: esp.e3, backgroundColor: colores.terminalFondo },
  mono: { fontFamily: familias.mono, fontSize: 12.5, lineHeight: 18, color: colores.terminalTexto },
});
