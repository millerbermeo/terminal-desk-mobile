import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Aviso, Boton, BotonIcono, Campo, Cargando, Chip, colores, esp, Fila, Grupo, Interruptor, Pantalla, Pildoras, Pulsable, radio, Seccion, Texto, Vacio } from '@/diseno';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { VisorTexto } from '../componentes/visor-texto';
import { notificar, pedirTexto } from '../contrasena-store';
import { ErrorRemoto, clienteRemoto } from '../cliente';
import { conContrasena, mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { useModulo } from '../modulos';

type Ventana = { id: number; titulo: string; url: string; ia: boolean };
type Elemento = { ref: string; rol: string; nombre: string; linea: string };
type Resultado = { texto: string; error?: boolean; imagen?: { datos: string; tipo: string } };
const ESCRIBIBLES = new Set(['textbox', 'searchbox', 'combobox', 'spinbutton']);
const TECLAS = ['Enter', 'Tab', 'Escape', 'Backspace', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'];

/** Las herramientas `navegador_*` del PC devuelven el resultado completo (texto + captura). Van con el desbloqueo de 15 min. */
async function nav(equipoId: string, nombre: string, args: Record<string, unknown> = {}): Promise<Resultado> {
  const r = await conContrasena((pw) => clienteRemoto.pedir<Resultado>(equipoId, 'herramienta', { nombre, args, ...(pw !== undefined ? { password: pw } : {}) }, 60_000));
  if (r.error) throw new ErrorRemoto(r.texto, 'interno');
  return r;
}

function leerVentanas(texto: string): Ventana[] {
  return texto
    .split('\n')
    .map((l) => /^ventana (\d+): «(.*)» — (\S*) \((.*)\)$/.exec(l.trim()))
    .filter((m): m is RegExpExecArray => !!m)
    .map((m) => ({ id: Number(m[1]), titulo: m[2] ?? '', url: m[3] ?? '', ia: (m[4] ?? '').startsWith('IA') }));
}

function leerElementos(texto: string): Elemento[] {
  const out: Elemento[] = [];
  for (const l of texto.split('\n')) {
    const m = /^\s*-?\s*([\w-]+)\s*(?:"((?:[^"\\]|\\.)*)")?.*?\[ref=([\w-]+)\]/.exec(l);
    if (m) out.push({ rol: m[1]!, nombre: (m[2] ?? '').replace(/\\"/g, '"'), ref: m[3]!, linea: l.trim() });
  }
  return out;
}

/** El navegador integrado del PC manejado desde el celular: ventanas, captura en vivo, elementos para tocar o escribir y teclas. */
export function NavegadorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const puertos = useModulo<{ puerto: number; url: string; titulo?: string }[]>(id, 'navegador', 'puertos', {}, { activo: listo, cada: 20_000 });
  const [elegida, setElegida] = useState<number>();
  const [url, setUrl] = useState('');
  const [ocupado, setOcupado] = useState<string>();
  const [vivo, setVivo] = useState(true);
  const [visor, setVisor] = useState<{ titulo: string; texto: string }>();
  const [filtro, setFiltro] = useState('');
  const qVentanas = useQuery({ queryKey: ['nav', id, 'ventanas'], queryFn: async () => leerVentanas((await nav(id, 'navegador_ventanas')).texto), enabled: listo, refetchInterval: 15_000 });
  const ventanas = useMemo(() => qVentanas.data ?? [], [qVentanas.data]);
  const actual = elegida !== undefined && ventanas.some((x) => x.id === elegida) ? elegida : ventanas.at(-1)?.id;
  const qCaptura = useQuery({
    queryKey: ['nav', id, 'captura', actual],
    queryFn: async () => {
      const r = await nav(id, 'navegador_captura', { ventana: actual });
      return r.imagen ? `data:${r.imagen.tipo};base64,${r.imagen.datos}` : null;
    },
    enabled: listo && actual !== undefined,
    refetchInterval: vivo ? 3_000 : false,
    retry: false,
  });
  const qElementos = useQuery({ queryKey: ['nav', id, 'instantanea', actual], queryFn: async () => leerElementos((await nav(id, 'navegador_instantanea', { ventana: actual })).texto), enabled: listo && actual !== undefined, retry: false });
  const captura = qCaptura.data ?? undefined;
  const elementos = useMemo(() => qElementos.data ?? [], [qElementos.data]);
  const listar = () => void qVentanas.refetch();
  const capturar = () => qCaptura.refetch();
  const leer = () => qElementos.refetch();

  const accion = async (nombre: string, args: Record<string, unknown>, etiqueta: string) => {
    setOcupado(etiqueta);
    try {
      const r = await nav(id, nombre, { ...(actual !== undefined ? { ventana: actual } : {}), ...args });
      if (nombre === 'navegador_abrir') {
        const n = /Ventana (\d+)/.exec(r.texto)?.[1];
        await qVentanas.refetch();
        if (n) setElegida(Number(n));
      }
      await Promise.all([capturar(), leer()]);
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    } finally {
      setOcupado(undefined);
    }
  };
  const tocar = async (el: Elemento) => {
    if (ESCRIBIBLES.has(el.rol)) {
      const texto = await pedirTexto({ titulo: el.nombre || 'Escribir', etiqueta: 'Texto', aceptar: 'Escribir' });
      if (texto !== undefined) await accion('navegador_escribir', { ref: el.ref, texto }, 'escribiendo');
    } else await accion('navegador_clic', { ref: el.ref }, 'clic');
  };
  const v = ventanas.find((x) => x.id === actual);
  const visibles = useMemo(() => (filtro.trim() ? elementos.filter((e) => `${e.rol} ${e.nombre}`.toLowerCase().includes(filtro.trim().toLowerCase())) : elementos).slice(0, 120), [elementos, filtro]);

  return (
    <Pantalla titulo="Navegador" subtitulo={v ? v.titulo || v.url : 'El navegador integrado del PC'} acciones={<BotonIcono icono="reiniciar" etiqueta="Actualizar" onPress={listar} />}>
      <AvisoEquipo id={id} />
      <View style={estilos.fila}>
        <Campo value={url} onChangeText={setUrl} placeholder="localhost:5173, ejemplo.com…" autoCapitalize="none" autoCorrect={false} keyboardType="url" mono icono="globo" contenedor={{ flex: 1 }} onSubmitEditing={() => url.trim() && void accion(actual !== undefined ? 'navegador_ir' : 'navegador_abrir', { url: url.trim() }, 'cargando')} testID="nav-url" />
      </View>
      <View style={estilos.fila}>
        <Boton titulo="Ir" compacto style={{ flex: 1 }} disabled={!url.trim() || actual === undefined} cargando={ocupado === 'cargando'} onPress={() => void accion('navegador_ir', { url: url.trim() }, 'cargando')} />
        <Boton titulo="Abrir ventana nueva" icono="ventana" compacto variante="primario" style={{ flex: 1.4 }} disabled={!url.trim()} onPress={() => void accion('navegador_abrir', { url: url.trim(), ancho: 390, alto: 844 }, 'cargando')} testID="nav-abrir" />
      </View>
      {ventanas.length > 0 && <Pildoras opciones={ventanas.map((x) => ({ valor: String(x.id), etiqueta: `${x.id} · ${(x.titulo || x.url).slice(0, 24)}` }))} valor={String(actual ?? '')} alCambiar={(x) => setElegida(Number(x))} />}

      {actual === undefined ? (
        <Vacio icono="globo" titulo="No hay ventanas abiertas" texto="Abre una dirección: se abre en una ventana del navegador integrado del PC (con tu sesión de ese navegador)." />
      ) : (
        <>
          <View style={estilos.barra}>
            <BotonIcono icono="chevron" rot={180} etiqueta="Atrás" onPress={() => void accion('navegador_ir', { accion: 'atras' }, 'nav')} />
            <BotonIcono icono="chevron" etiqueta="Adelante" onPress={() => void accion('navegador_ir', { accion: 'adelante' }, 'nav')} />
            <BotonIcono icono="reiniciar" etiqueta="Recargar" onPress={() => void accion('navegador_ir', { accion: 'recargar' }, 'nav')} />
            <BotonIcono icono="flechaAbajo" etiqueta="Bajar" onPress={() => void accion('navegador_desplazar', { pixeles: 600 }, 'nav')} />
            <BotonIcono icono="flechaArriba" etiqueta="Subir" onPress={() => void accion('navegador_desplazar', { pixeles: -600 }, 'nav')} />
            <View style={{ flex: 1 }} />
            <Texto v="nota" tono="tenue">
              En vivo
            </Texto>
            <Interruptor valor={vivo} alCambiar={setVivo} />
          </View>
          <Pulsable onPress={() => void capturar()} escala={0.99} style={estilos.captura}>
            {captura ? <Image source={{ uri: captura }} style={StyleSheet.absoluteFill} contentFit="contain" /> : <Cargando />}
            {!!ocupado && (
              <View style={estilos.ocupado}>
                <Chip texto={ocupado === 'clic' ? 'Haciendo clic…' : ocupado === 'escribiendo' ? 'Escribiendo…' : 'Cargando…'} tono="acento" />
              </View>
            )}
          </Pulsable>
          <Texto v="nota" tono="tenue" numberOfLines={1} selectable>
            {v?.url}
          </Texto>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.teclas}>
            {TECLAS.map((k) => (
              <Chip key={k} texto={k} alPulsar={() => void accion('navegador_tecla', { tecla: k }, 'nav')} />
            ))}
          </ScrollView>

          <Seccion titulo={`Elementos de la página · ${elementos.length}`} accion="Releer" alAccion={() => void leer()}>
            <Campo icono="buscar" placeholder="Filtrar botones, enlaces, campos…" value={filtro} onChangeText={setFiltro} autoCorrect={false} />
            <Grupo>
              {visibles.map((e) => (
                <Fila
                  key={e.ref}
                  icono={ESCRIBIBLES.has(e.rol) ? 'teclado' : e.rol === 'link' ? 'enlace' : e.rol === 'checkbox' || e.rol === 'radio' ? 'check' : 'cursor'}
                  titulo={e.nombre || e.rol}
                  detalle={`${e.rol} · ${e.ref}`}
                  alPulsar={() => void tocar(e)}
                />
              ))}
              {!visibles.length && <Fila titulo="Sin elementos interactivos" />}
            </Grupo>
          </Seccion>
          <View style={estilos.fila}>
            <Boton
              titulo="Consola"
              icono="terminal"
              compacto
              style={{ flex: 1 }}
              onPress={async () => {
                try {
                  setVisor({ titulo: 'Consola de la página', texto: (await nav(id, 'navegador_consola', { ventana: actual })).texto });
                } catch (e) {
                  const m = mensajeError(e);
                  if (m) notificar(m, 'error');
                }
              }}
            />
            <Boton
              titulo="Red"
              icono="api"
              compacto
              style={{ flex: 1 }}
              onPress={async () => {
                try {
                  setVisor({ titulo: 'Peticiones de red', texto: (await nav(id, 'navegador_red', { ventana: actual })).texto });
                } catch (e) {
                  const m = mensajeError(e);
                  if (m) notificar(m, 'error');
                }
              }}
            />
            <Boton titulo="Cerrar" icono="cerrar" compacto variante="peligroSuave" style={{ flex: 1 }} onPress={() => void accion('navegador_cerrar', {}, 'nav').then(() => (setElegida(undefined), listar()))} />
          </View>
        </>
      )}

      <Seccion titulo="Servidores locales del PC">
        {!puertos.data?.length ? (
          <Texto v="nota" tono="tenue">
            {puertos.isLoading ? 'Buscando…' : 'No hay servidores de desarrollo escuchando en los puertos habituales.'}
          </Texto>
        ) : (
          <Grupo>
            {puertos.data.map((p) => (
              <Fila key={p.puerto} icono="servidor" tinte={colores.ok} titulo={p.titulo || `Puerto ${p.puerto}`} detalle={p.url} mono ir alPulsar={() => (setUrl(p.url), void accion('navegador_abrir', { url: p.url, ancho: 390, alto: 844 }, 'cargando'))} />
            ))}
          </Grupo>
        )}
      </Seccion>
      <Aviso tono="info" texto="El navegador integrado conserva sus sesiones: manejarlo desde aquí pide la contraseña del PC una vez cada 15 min." />
      <VisorTexto titulo={visor?.titulo ?? ''} texto={visor?.texto} alCerrar={() => setVisor(undefined)} />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: esp.e2 },
  barra: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  captura: { width: '100%', aspectRatio: 0.62, borderRadius: radio.lg, overflow: 'hidden', backgroundColor: '#000', borderWidth: StyleSheet.hairlineWidth, borderColor: colores.bordeFuerte, alignItems: 'center', justifyContent: 'center' },
  ocupado: { position: 'absolute', top: esp.e3 },
  teclas: { gap: esp.e2 },
});
