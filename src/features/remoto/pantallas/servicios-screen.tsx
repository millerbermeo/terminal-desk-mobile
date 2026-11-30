import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Aviso, Boton, BotonIcono, Campo, colores, esp, Esqueletos, Fila, Grupo, Hoja, HojaAcciones, Opcion, Pantalla, Pildoras, Punto, Seccion, Segmentado, Texto, Vacio, type AccionHoja } from '@/diseno';
import { esperaPorDefecto, type ComandoArranque, type ConflictoPuerto, type EntradaComandoArranque, type EsperaListo, type EstadoArranque, type EstadoComando, type Resolucion, type ResultadoArrancar, type ResultadoGuardarArranque } from '@/escritorio/arranque';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { notificar } from '../contrasena-store';
import { mensajeError, useHerramienta } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { operar, useModulo } from '../modulos';

type ProyectoPC = { id: string; nombre: string; servicios_en_marcha: number };

const ESTADOS: Record<EstadoComando, { texto: string; color: string }> = {
  listo: { texto: 'En marcha', color: colores.ok },
  arrancando: { texto: 'Arrancando…', color: colores.aviso },
  pendiente: { texto: 'En cola…', color: colores.aviso },
  error: { texto: 'Error', color: colores.error },
  omitido: { texto: 'Omitido', color: colores.textoTenue },
  detenido: { texto: 'Detenido', color: colores.textoTenue },
};
const vivo = (e?: EstadoComando) => e === 'listo' || e === 'arrancando' || e === 'pendiente';

/** Servicios (comandos de arranque) de cada proyecto del PC: lo mismo que «Comandos de arranque» y la sección Servicios del escritorio. */
export function ServiciosScreen() {
  const { id, proyecto: inicial } = useLocalSearchParams<{ id: string; proyecto?: string }>();
  const { listo } = useEquipoListo(id);
  const resumen = useHerramienta<{ proyectos: ProyectoPC[] }>(id, 'odesk_proyectos', {}, { activo: listo, cada: 10_000 });
  const lista = typeof resumen.data === 'object' ? resumen.data.proyectos : [];
  const [elegido, setProyecto] = useState<string | undefined>(inicial);
  const proyecto = elegido ?? (lista.find((p) => p.servicios_en_marcha > 0) ?? lista[0])?.id;
  const comandos = useModulo<ComandoArranque[]>(id, 'arranque', 'listar', { proyectoId: proyecto }, { activo: listo && !!proyecto });
  const estados = useModulo<EstadoArranque[]>(id, 'arranque', 'estados', { proyectoId: proyecto }, { activo: listo && !!proyecto, cada: 2_500 });
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const [editando, setEditando] = useState<Partial<ComandoArranque>>();
  const [conflictos, setConflictos] = useState<{ lista: ConflictoPuerto[]; ids?: string[] }>();

  const cmds = Array.isArray(comandos.data) ? comandos.data : [];
  const est = new Map((Array.isArray(estados.data) ? estados.data : []).map((e) => [e.comandoId, e]));
  const enMarcha = cmds.filter((c) => vivo(est.get(c.id)?.estado)).length;
  const releer = () => {
    void comandos.refetch();
    void estados.refetch();
    void resumen.refetch();
  };

  const hacer = async <T,>(op: string, entrada: Record<string, unknown>, exito?: string): Promise<T | undefined> => {
    try {
      const r = await operar<T>(id, 'arranque', op, { proyectoId: proyecto, ...entrada }, 60_000);
      if (exito) notificar(exito);
      releer();
      return r;
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
      return undefined;
    }
  };

  /** Arrancar mira antes los puertos: si algo choca, se pregunta qué hacer con cada conflicto (omitir o liberar). */
  const arrancar = async (ids?: string[], resoluciones?: Record<string, Resolucion>) => {
    if (!resoluciones) {
      const c = await hacer<ConflictoPuerto[]>('revisar', ids ? { ids } : {});
      const bloquean = (c ?? []).filter((x) => x.bloquea);
      if (bloquean.length) return setConflictos({ lista: bloquean, ...(ids ? { ids } : {}) });
    }
    const r = await hacer<ResultadoArrancar>('arrancar', { ...(ids ? { ids } : {}), ...(resoluciones ? { resoluciones } : {}), continuarSiFalla: true });
    if (r && !r.ok) notificar(r.mensaje, 'error');
    else if (r?.ok) notificar(`Arrancando ${r.comandos} ${r.comandos === 1 ? 'comando' : 'comandos'}…`);
  };

  const verSalida = (c: ComandoArranque) => {
    const pty = est.get(c.id)?.ptyId;
    if (pty) router.push({ pathname: '/equipo/[id]/terminal/[pty]', params: { id, pty, titulo: c.nombre } });
  };

  const acciones = (c: ComandoArranque, i: number): AccionHoja[] => {
    const e = est.get(c.id);
    return [
      ...(e?.ptyId ? [{ titulo: 'Ver salida y escribir', icono: 'terminal' as const, alPulsar: () => verSalida(c) }] : []),
      vivo(e?.estado)
        ? { titulo: 'Detener', icono: 'detener' as const, peligro: true, alPulsar: () => void hacer('detener', { ids: [c.id] }, `«${c.nombre}» detenido.`) }
        : { titulo: 'Arrancar', icono: 'play' as const, alPulsar: () => void arrancar([c.id]) },
      { titulo: 'Editar', icono: 'lapiz' as const, alPulsar: () => setEditando(c) },
      ...(i > 0 ? [{ titulo: 'Subir en el orden', icono: 'flechaArriba' as const, alPulsar: () => void hacer('mover', { id: c.id, indice: i - 1 }) }] : []),
      ...(i < cmds.length - 1 ? [{ titulo: 'Bajar en el orden', icono: 'flechaAbajo' as const, alPulsar: () => void hacer('mover', { id: c.id, indice: i + 1 }) }] : []),
      { titulo: 'Eliminar comando', detalle: 'Se borra de la cuenta (todos los equipos)', icono: 'basura' as const, peligro: true, alPulsar: () => void hacer('eliminar', { id: c.id }, `«${c.nombre}» eliminado.`) },
    ];
  };

  return (
    <Pantalla
      titulo="Servicios"
      subtitulo="Comandos de arranque de tus proyectos, cada uno en su terminal"
      acciones={<BotonIcono icono="mas" etiqueta="Nuevo comando" onPress={() => setEditando({})} disabled={!listo || !proyecto} testID="servicio-nuevo" />}
      refrescando={comandos.isRefetching}
      alRefrescar={releer}>
      <AvisoEquipo id={id} />
      <Pildoras opciones={lista.map((p) => ({ valor: p.id, etiqueta: p.nombre, ...(p.servicios_en_marcha ? { insignia: p.servicios_en_marcha } : {}) }))} valor={proyecto ?? ''} alCambiar={setProyecto} />
      {!!comandos.error && <Aviso texto={mensajeError(comandos.error) ?? 'Error'} />}

      {!!proyecto && cmds.length > 0 && (
        <View style={estilos.botones}>
          <Boton
            titulo={enMarcha ? 'Detener todos' : 'Arrancar todos'}
            icono={enMarcha ? 'detener' : 'play'}
            variante={enMarcha ? 'peligroSuave' : 'primario'}
            style={estilos.flex}
            disabled={!listo}
            onPress={() => void (enMarcha ? hacer('detener', {}, 'Servicios detenidos.') : arrancar())}
            testID="servicios-todos"
          />
          <Boton titulo="Los «siempre»" icono="rayo" style={estilos.flex} disabled={!listo || !cmds.some((c) => c.siempre)} onPress={() => void hacer<ResultadoArrancar>('autoarrancar', {}, 'Arrancando los marcados «siempre»…')} />
        </View>
      )}

      {comandos.isLoading && !!proyecto ? (
        <Esqueletos n={3} />
      ) : !cmds.length && proyecto ? (
        <Vacio icono="rayo" titulo="Sin comandos de arranque" texto="Añade los comandos que levantan este proyecto (API, frontend, base de datos…). Se guardan en tu cuenta." accion="Nuevo comando" alAccion={() => setEditando({})} />
      ) : (
        <Seccion titulo={cmds.length ? `${enMarcha} de ${cmds.length} en marcha` : undefined}>
          <Grupo>
            {cmds.map((c, i) => {
              const e = est.get(c.id);
              const s = e ? ESTADOS[e.estado] : ESTADOS.detenido;
              return (
                <Fila
                  key={c.id}
                  titulo={`${i + 1}. ${c.nombre}${c.puerto ? `  :${c.puerto}` : ''}`}
                  detalle={`${c.comando}${c.cwd ? `  (en ${c.cwd})` : ''}\n${s.texto}${e?.mensaje && e.mensaje !== s.texto ? ` · ${e.mensaje}` : ''}${c.siempre ? ' · siempre' : ''}`}
                  mono
                  lineasDetalle={3}
                  derecha={<Punto color={s.color} latido={e?.estado === 'arrancando' || e?.estado === 'pendiente'} />}
                  alPulsar={() => setHoja({ titulo: `${c.nombre} · ${c.comando}`, acciones: acciones(c, i) })}
                  testID={`servicio-${c.id}`}
                />
              );
            })}
          </Grupo>
        </Seccion>
      )}

      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
      <FormServicio
        inicial={editando}
        alCerrar={() => setEditando(undefined)}
        alGuardar={async (comando) => {
          const r = await hacer<ResultadoGuardarArranque>('guardar', { comando });
          if (!r) return false;
          if (!r.ok) {
            notificar(r.mensaje, 'error');
            return false;
          }
          notificar(editando?.id ? 'Comando guardado.' : 'Comando creado.');
          for (const a of r.avisos) notificar(a, 'info');
          setEditando(undefined);
          return true;
        }}
      />
      <Hoja visible={!!conflictos} alCerrar={() => setConflictos(undefined)} titulo="Puertos ocupados">
        {(conflictos?.lista ?? []).map((c) => (
          <Aviso
            key={`${c.comandoId}-${c.puerto}`}
            tono="aviso"
            texto={`«${c.comandoNombre}» usa el puerto ${c.puerto}: ${c.tipo === 'otro-proyecto' ? `lo ocupa ${c.proyectoNombre ?? 'otro proyecto'}${c.otroComando ? ` (${c.otroComando})` : ''}` : c.tipo === 'ajeno' ? `lo ocupa ${c.proceso ?? 'otro programa'}${c.pid ? ` (pid ${c.pid})` : ''}` : c.tipo === 'mismo-proyecto' ? 'ya lo usa otro comando de este proyecto' : 'ya está en marcha'}.`}
          />
        ))}
        <Boton titulo="Omitir esos y arrancar el resto" variante="primario" onPress={() => {
          const r = Object.fromEntries((conflictos?.lista ?? []).map((c) => [c.comandoId, 'omitir' as Resolucion]));
          const ids = conflictos?.ids;
          setConflictos(undefined);
          void arrancar(ids, r);
        }} />
        {(conflictos?.lista ?? []).some((c) => c.pid) && (
          <Boton titulo="Liberar los puertos (cerrar lo que los ocupa)" variante="peligroSuave" onPress={() => {
            const r = Object.fromEntries((conflictos?.lista ?? []).map((c) => [c.comandoId, (c.pid ? 'liberar' : 'omitir') as Resolucion]));
            const ids = conflictos?.ids;
            setConflictos(undefined);
            void arrancar(ids, r);
          }} />
        )}
      </Hoja>
    </Pantalla>
  );
}

/** Formulario de un comando de arranque (como `ArranqueProyecto` del escritorio). */
function FormServicio({ inicial, alCerrar, alGuardar }: { inicial?: Partial<ComandoArranque>; alCerrar: () => void; alGuardar: (c: EntradaComandoArranque) => Promise<boolean> }) {
  const [v, setV] = useState<Partial<ComandoArranque>>({});
  const [ultimo, setUltimo] = useState<Partial<ComandoArranque>>();
  if (inicial && inicial !== ultimo) {
    setUltimo(inicial);
    setV({ esperar: 'puerto', esperaMs: esperaPorDefecto('puerto'), siempre: false, ...inicial });
  }
  const [ocupado, setOcupado] = useState(false);
  const puerto = v.puerto !== undefined && String(v.puerto) !== '' ? Number(v.puerto) : undefined;
  const valido = !!v.nombre?.trim() && !!v.comando?.trim() && (puerto === undefined || (Number.isInteger(puerto) && puerto > 0 && puerto < 65536)) && (v.esperar !== 'texto' || !!v.textoListo?.trim());
  const cambiar = (c: Partial<ComandoArranque>) => setV((x) => ({ ...x, ...c }));
  return (
    <Hoja visible={!!inicial} alCerrar={alCerrar} titulo={inicial?.id ? 'Editar comando' : 'Nuevo comando de arranque'}>
      <Campo etiqueta="Nombre" value={v.nombre ?? ''} onChangeText={(nombre) => cambiar({ nombre })} placeholder="api, web…" autoCapitalize="none" testID="form-nombre" />
      <Campo etiqueta="Comando" value={v.comando ?? ''} onChangeText={(comando) => cambiar({ comando })} placeholder="pnpm dev" autoCapitalize="none" autoCorrect={false} mono testID="form-comando" />
      <Campo etiqueta="Subcarpeta (opcional)" value={v.cwd ?? ''} onChangeText={(cwd) => cambiar({ cwd })} placeholder="vacío = raíz del proyecto" autoCapitalize="none" autoCorrect={false} mono />
      <Campo etiqueta="Puerto (opcional)" value={v.puerto !== undefined ? String(v.puerto) : ''} onChangeText={(p) => cambiar({ puerto: p.trim() ? (Number(p.replace(/\D/g, '')) as number) : undefined })} placeholder="3000" keyboardType="number-pad" />
      <Texto v="pie" peso="medio" tono="suave">
        Listo cuando…
      </Texto>
      <Segmentado
        opciones={[
          { valor: 'puerto', etiqueta: 'Puerto' },
          { valor: 'texto', etiqueta: 'Texto' },
          { valor: 'tiempo', etiqueta: 'Pausa' },
          { valor: 'nada', etiqueta: 'Al lanzar' },
        ]}
        valor={(v.esperar ?? 'puerto') as EsperaListo}
        alCambiar={(esperar) => cambiar({ esperar, esperaMs: esperaPorDefecto(esperar) })}
      />
      {v.esperar === 'texto' && <Campo etiqueta="Texto que aparece en la salida" value={v.textoListo ?? ''} onChangeText={(textoListo) => cambiar({ textoListo })} placeholder="ready in" autoCapitalize="none" />}
      {v.esperar !== 'nada' && <Campo etiqueta={v.esperar === 'tiempo' ? 'Pausa (segundos)' : 'Esperar como máximo (segundos)'} value={String(Math.round((v.esperaMs ?? 0) / 1000))} onChangeText={(s) => cambiar({ esperaMs: (Number(s.replace(/\D/g, '')) || 0) * 1000 })} keyboardType="number-pad" />}
      <Opcion titulo="Arrancar siempre" detalle="Se lanza solo cada vez que se abre el proyecto en el PC" valor={!!v.siempre} alCambiar={(siempre) => cambiar({ siempre })} />
      <Boton
        titulo="Guardar"
        variante="primario"
        disabled={!valido}
        cargando={ocupado}
        testID="form-guardar"
        onPress={async () => {
          setOcupado(true);
          await alGuardar({ ...(v.id ? { id: v.id } : {}), nombre: v.nombre!.trim(), comando: v.comando!.trim(), cwd: v.cwd?.trim() ?? '', ...(puerto ? { puerto } : {}), esperar: v.esperar ?? 'puerto', ...(v.textoListo ? { textoListo: v.textoListo.trim() } : {}), esperaMs: v.esperaMs ?? esperaPorDefecto(v.esperar ?? 'puerto'), siempre: !!v.siempre });
          setOcupado(false);
        }}
      />
    </Hoja>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  botones: { flexDirection: 'row', gap: esp.e2 },
});
