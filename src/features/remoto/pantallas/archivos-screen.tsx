import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Aviso, BotonIcono, Campo, colores, Esqueletos, esp, Fila, Grupo, HojaAcciones, Pantalla, Pildoras, Pulsable, Texto, Vacio, type AccionHoja } from '@/diseno';
import type { EntradaArchivo, MarcaGit } from '@/escritorio/archivos';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { useProyectos } from '../componentes/selector-proyecto';
import { notificar, pedirTexto } from '../contrasena-store';
import { mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { useModulo, useOperar } from '../modulos';

export const COLOR_MARCA: Record<MarcaGit, string> = { M: colores.aviso, A: colores.ok, D: colores.error, R: colores.acento, U: colores.ok, C: colores.error };
const unir = (a: string, b: string) => (a ? `${a}/${b}` : b);

/** Explorador de archivos de un proyecto del PC (confinado a su carpeta), con las marcas de git y búsqueda en todo el proyecto. */
export function ArchivosScreen() {
  const { id, proyecto: inicial, ruta = '' } = useLocalSearchParams<{ id: string; proyecto?: string; ruta?: string }>();
  const { listo } = useEquipoListo(id);
  const proyectos = useProyectos(id, listo);
  const [elegido, setElegido] = useState(inicial);
  const proyecto = elegido ?? proyectos[0]?.id;
  const [buscar, setBuscar] = useState('');
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const entradas = useModulo<EntradaArchivo[]>(id, 'archivos', 'listar', { proyectoId: proyecto, ruta }, { activo: listo && !!proyecto, mantener: true });
  const marcas = useModulo<Record<string, MarcaGit>>(id, 'archivos', 'estadoGit', { proyectoId: proyecto }, { activo: listo && !!proyecto, cada: 15_000 });
  const todos = useModulo<string[]>(id, 'archivos', 'listarTodos', { proyectoId: proyecto }, { activo: listo && !!proyecto && buscar.trim().length > 1 });
  const accion = useOperar(id);
  const nombreProyecto = proyectos.find((p) => p.id === proyecto)?.nombre ?? 'Proyecto';

  const resultados = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    if (q.length < 2 || !Array.isArray(todos.data)) return [];
    return todos.data.filter((r) => r.toLowerCase().includes(q)).slice(0, 80);
  }, [buscar, todos.data]);
  const marcaDe = (r: string, carpeta: boolean): MarcaGit | undefined => {
    const m = marcas.data ?? {};
    if (!carpeta) return m[r];
    return Object.keys(m).some((k) => k.startsWith(`${r}/`)) ? 'M' : undefined;
  };

  const hacer = async (op: string, entrada: Record<string, unknown>, exito: string) => {
    try {
      await accion.mutateAsync({ modulo: 'archivos', op, entrada: { proyectoId: proyecto, ...entrada } });
      notificar(exito);
      return true;
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
      return false;
    }
  };
  const crear = async (tipo: 'archivo' | 'carpeta') => {
    const n = await pedirTexto({ titulo: tipo === 'carpeta' ? 'Nueva carpeta' : 'Nuevo archivo', etiqueta: 'Nombre', placeholder: tipo === 'carpeta' ? 'componentes' : 'notas.md', aceptar: 'Crear', mono: true });
    if (!n) return;
    const r = unir(ruta, n);
    if ((await hacer('crear', { ruta: r, tipo }, tipo === 'carpeta' ? 'Carpeta creada.' : 'Archivo creado.')) && tipo === 'archivo') router.push({ pathname: '/equipo/[id]/archivo', params: { id, proyecto: proyecto!, ruta: r } });
  };
  const abrir = (e: { ruta: string; tipo: string }) =>
    e.tipo === 'carpeta' ? router.push({ pathname: '/equipo/[id]/archivos', params: { id, proyecto: proyecto!, ruta: e.ruta } }) : router.push({ pathname: '/equipo/[id]/archivo', params: { id, proyecto: proyecto!, ruta: e.ruta } });
  const acciones = (e: EntradaArchivo): AccionHoja[] => [
    {
      titulo: 'Renombrar o mover',
      icono: 'lapiz',
      alPulsar: async () => {
        const n = await pedirTexto({ titulo: 'Renombrar', etiqueta: 'Ruta nueva (desde la raíz del proyecto)', inicial: e.ruta, aceptar: 'Guardar', mono: true });
        if (n && n !== e.ruta) await hacer('renombrar', { desde: e.ruta, hasta: n }, 'Renombrado.');
      },
    },
    ...(e.tipo === 'archivo' ? [{ titulo: 'Duplicar', icono: 'copiar' as const, alPulsar: () => void hacer('duplicar', { ruta: e.ruta }, 'Duplicado.') }] : []),
    { titulo: 'Mostrar en el PC', detalle: 'Lo abre en el explorador de archivos del PC', icono: 'ventana', alPulsar: () => void hacer('mostrar', { ruta: e.ruta }, 'Mostrado en el PC.') },
    { titulo: 'Mover a la papelera', icono: 'basura', peligro: true, alPulsar: () => void hacer('borrar', { ruta: e.ruta }, 'Movido a la papelera.') },
  ];

  const lista = Array.isArray(entradas.data) ? entradas.data : [];
  const partes = ruta.split('/').filter(Boolean);
  const titulo = partes.at(-1) ?? nombreProyecto;

  return (
    <Pantalla
      titulo={titulo}
      subtitulo={ruta ? `${nombreProyecto} / ${ruta}` : 'Raíz del proyecto'}
      acciones={
        <>
          <BotonIcono icono="carpetaNueva" etiqueta="Nueva carpeta" onPress={() => void crear('carpeta')} disabled={!proyecto} />
          <BotonIcono icono="archivoNuevo" etiqueta="Nuevo archivo" onPress={() => void crear('archivo')} disabled={!proyecto} testID="archivo-nuevo" />
        </>
      }
      refrescando={entradas.isRefetching}
      alRefrescar={() => {
        void entradas.refetch();
        void marcas.refetch();
      }}>
      <AvisoEquipo id={id} />
      {!inicial && !ruta && <Pildoras opciones={proyectos.map((p) => ({ valor: p.id, etiqueta: p.nombre }))} valor={proyecto ?? ''} alCambiar={setElegido} />}
      {!ruta && <Campo icono="buscar" placeholder={`Buscar en ${nombreProyecto}`} value={buscar} onChangeText={setBuscar} autoCapitalize="none" autoCorrect={false} testID="archivos-buscar" />}
      {partes.length > 0 && (
        <View style={estilos.migas}>
          <Pulsable onPress={() => router.dismissTo({ pathname: '/equipo/[id]/archivos', params: { id, proyecto: proyecto! } })} hitSlop={6}>
            <Texto v="nota" tono="acento">
              {nombreProyecto}
            </Texto>
          </Pulsable>
          {partes.map((p, i) => (
            <Texto key={i} v="nota" tono={i === partes.length - 1 ? 'texto' : 'suave'}>
              {` / ${p}`}
            </Texto>
          ))}
        </View>
      )}
      {!!entradas.error && <Aviso texto={mensajeError(entradas.error) ?? 'Error'} />}

      {buscar.trim().length > 1 ? (
        todos.isLoading ? (
          <Esqueletos n={5} alto={44} />
        ) : !resultados.length ? (
          <Vacio icono="buscar" titulo="Nada coincide" />
        ) : (
          <Grupo>
            {resultados.map((r) => {
              const m = marcaDe(r, false);
              return <Fila key={r} icono="archivo" titulo={r.split('/').pop() ?? r} detalle={r} mono valor={m} alPulsar={() => abrir({ ruta: r, tipo: 'archivo' })} />;
            })}
          </Grupo>
        )
      ) : entradas.isLoading && listo ? (
        <Esqueletos n={8} alto={44} />
      ) : !lista.length ? (
        <Vacio icono="carpetaAbierta" titulo="Carpeta vacía" accion="Nuevo archivo" alAccion={() => void crear('archivo')} />
      ) : (
        <Grupo>
          {lista.map((e) => {
            const m = marcaDe(e.ruta, e.tipo === 'carpeta');
            return (
              <Fila
                key={e.ruta}
                icono={e.tipo === 'carpeta' ? 'carpeta' : 'archivo'}
                tinte={e.tipo === 'carpeta' ? colores.acento : colores.textoSuave}
                titulo={e.nombre}
                detalle={e.tipo === 'archivo' && e.bytes !== undefined ? (e.bytes < 1024 ? `${e.bytes} B` : `${(e.bytes / 1024).toFixed(1)} KB`) : undefined}
                derecha={m ? <Texto v="pie" peso="seminegrita" color={COLOR_MARCA[m]}>{m}</Texto> : undefined}
                ir={e.tipo === 'carpeta'}
                alPulsar={() => abrir(e)}
                alMantener={() => setHoja({ titulo: e.ruta, acciones: acciones(e) })}
                testID={`entrada-${e.nombre}`}
              />
            );
          })}
        </Grupo>
      )}
      <Texto v="nota" tono="tenue" centro>
        Mantén pulsado un elemento para renombrarlo, duplicarlo o borrarlo.
      </Texto>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  migas: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', paddingHorizontal: esp.e1, marginTop: -esp.e2 },
});
