import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BotonIcono, Campo, colores, Esqueletos, esp, Fila, Grupo, HojaAcciones, Pantalla, Pildoras, Punto, Seccion, Segmentado, Vacio, type AccionHoja } from '@/diseno';
import type { ResumenSesion } from '@/escritorio/core/sesion';
import { rutaCorta } from '@/utils';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { useProyectos } from '../componentes/selector-proyecto';
import { notificar } from '../contrasena-store';
import { mensajeError } from '../herramientas';
import { useEquipoListo, useVivas } from '../hooks';
import { operar, useModulo } from '../modulos';
import { compacto } from './inicio-screen';
import { useIdEquipo } from '../equipo-actual';

export const fechaCorta = (iso: string) => {
  const d = new Date(iso);
  const hoy = new Date();
  if (d.toDateString() === hoy.toDateString()) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (hoy.getTime() - d.getTime() < 6 * 86_400_000) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
};
const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Pestaña Asistente: conversaciones (historial del escritorio con búsqueda, filtro por proyecto y orden por coste) y lo que está en marcha. */
export function AsistenteScreen() {
  const id = useIdEquipo();
  const { listo, nombre } = useEquipoListo(id);
  const proyectos = useProyectos(id, listo);
  const [proyecto, setProyecto] = useState<string>('');
  const [buscar, setBuscar] = useState('');
  const [orden, setOrden] = useState<'recientes' | 'caras'>('recientes');
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const sesiones = useModulo<ResumenSesion[]>(id, 'ia', 'sesionesListar', proyecto ? { proyectoId: proyecto } : {}, { activo: listo, mantener: true });
  const vivas = useVivas(id);
  const enCurso = vivas.filter((v) => v.turno.estado === 'en_curso');
  const { refetch } = sesiones;
  useFocusEffect(
    useCallback(() => {
      if (listo) void refetch();
    }, [listo, refetch]),
  );

  const nombres = useMemo(() => new Map(proyectos.map((p) => [p.id, p.nombre])), [proyectos]);
  const lista = useMemo(() => {
    const q = sinAcentos(buscar.trim());
    const l = (Array.isArray(sesiones.data) ? sesiones.data : []).filter((s) => !q || sinAcentos(s.titulo).includes(q) || sinAcentos(nombres.get(s.proyectoId ?? '') ?? '').includes(q));
    return orden === 'caras' ? [...l].sort((a, b) => (b.costo ?? 0) - (a.costo ?? 0) || b.tokens - a.tokens) : l;
  }, [sesiones.data, buscar, orden, nombres]);
  const totalCosto = lista.reduce((a, s) => a + (s.costo ?? 0), 0);

  const abrir = (params: Record<string, string>) => router.push({ pathname: '/equipo/[id]/conversacion', params: { id, ...params } });
  const nueva = () =>
    setHoja({
      titulo: 'Nueva conversación',
      acciones: [
        { titulo: 'Chat general', detalle: 'Sin proyecto (su propia carpeta en el PC)', icono: 'chispa', alPulsar: () => abrir({}) },
        ...proyectos.map((p) => ({ titulo: p.nombre, detalle: p.carpeta ? rutaCorta(p.carpeta) : undefined, icono: 'carpeta' as const, alPulsar: () => abrir({ proyectoId: p.id }) })),
      ],
    });

  const acciones = (s: ResumenSesion): AccionHoja[] => [
    { titulo: 'Abrir', icono: 'chat', alPulsar: () => abrir({ sesionId: s.id, ...(s.proyectoId ? { proyectoId: s.proyectoId } : {}), titulo: s.titulo }) },
    {
      titulo: 'Nueva conversación con contexto',
      detalle: 'Resume esta y empieza otra en blanco con el resumen',
      icono: 'burbujas',
      alPulsar: async () => {
        try {
          notificar('Resumiendo la conversación…', 'info');
          const r = await operar<{ resumen: string }>(id, 'ia', 'traspasar', { id: s.id }, 120_000);
          abrir({ ...(s.proyectoId ? { proyectoId: s.proyectoId } : {}), contexto: r.resumen });
        } catch (e) {
          const m = mensajeError(e);
          if (m) notificar(m, 'error');
        }
      },
    },
    {
      titulo: 'Borrar conversación',
      icono: 'basura',
      peligro: true,
      alPulsar: async () => {
        try {
          await operar(id, 'ia', 'sesionBorrar', { id: s.id });
          notificar('Conversación borrada.');
          void refetch();
        } catch (e) {
          const m = mensajeError(e);
          if (m) notificar(m, 'error');
        }
      },
    },
  ];

  return (
    <Pantalla
      titulo="Asistente"
      subtitulo={nombre}
      conPestanas
      atras={false}
      acciones={<BotonIcono icono="mas" etiqueta="Nueva conversación" onPress={nueva} disabled={!listo} testID="nueva-conversacion" />}
      refrescando={sesiones.isRefetching}
      alRefrescar={() => void refetch()}
      testID="pantalla-asistente">
      <AvisoEquipo id={id} />

      {enCurso.length > 0 && (
        <Seccion titulo="En curso">
          <Grupo>
            {enCurso.map((v) => (
              <Fila
                key={v.ejecucionId}
                icono="chispa"
                tinte={v.pendientes.length ? colores.aviso : colores.acento}
                titulo={v.prompt || 'Asistente'}
                detalle={`${v.proyectoId ? (nombres.get(v.proyectoId) ?? 'Proyecto') : 'Chat general'} · ${v.origen === 'celular' ? 'desde el celular' : 'desde el PC'}${v.pendientes.length ? ' · espera tu aprobación' : ''}`}
                derecha={<Punto color={v.pendientes.length ? colores.aviso : colores.acento} latido />}
                ir
                alPulsar={() => abrir({ ...(v.sesionId ? { sesionId: v.sesionId } : {}), ...(v.proyectoId ? { proyectoId: v.proyectoId } : {}) })}
              />
            ))}
          </Grupo>
        </Seccion>
      )}

      <View style={estilos.filtros}>
        <Campo icono="buscar" placeholder="Buscar conversaciones" value={buscar} onChangeText={setBuscar} autoCorrect={false} returnKeyType="search" testID="buscar-conversaciones" />
        <Pildoras opciones={[{ valor: '', etiqueta: 'Todas' }, ...proyectos.map((p) => ({ valor: p.id, etiqueta: p.nombre }))]} valor={proyecto} alCambiar={setProyecto} />
        <Segmentado
          opciones={[
            { valor: 'recientes', etiqueta: 'Recientes' },
            { valor: 'caras', etiqueta: 'Más caras primero' },
          ]}
          valor={orden}
          alCambiar={setOrden}
        />
      </View>

      <Seccion titulo={`${lista.length} ${lista.length === 1 ? 'conversación' : 'conversaciones'}${totalCosto ? ` · US$ ${totalCosto.toFixed(2)}` : ''}`}>
        {sesiones.isLoading && listo ? (
          <Esqueletos n={6} />
        ) : !lista.length ? (
          <Vacio icono="chat" titulo={buscar ? 'Nada coincide' : 'Sin conversaciones'} texto={buscar ? 'Prueba con otras palabras.' : 'Empieza una para pedirle algo al Asistente del PC.'} accion={buscar ? undefined : 'Nueva conversación'} alAccion={nueva} />
        ) : (
          <Grupo>
            {lista.map((s) => (
              <Fila
                key={s.id}
                titulo={s.titulo || 'Conversación'}
                detalle={`${s.proyectoId ? (nombres.get(s.proyectoId) ?? 'Proyecto') : 'Chat general'} · ${s.turnos} ${s.turnos === 1 ? 'mensaje' : 'mensajes'}${s.tokens ? ` · ${compacto(s.tokens)} tokens` : ''}${s.costo ? ` · US$ ${s.costo.toFixed(2)}` : ''}`}
                valor={fechaCorta(s.actualizada)}
                alPulsar={() => abrir({ sesionId: s.id, ...(s.proyectoId ? { proyectoId: s.proyectoId } : {}), titulo: s.titulo })}
                alMantener={() => setHoja({ titulo: s.titulo, acciones: acciones(s) })}
                testID={`conversacion-${s.id}`}
              />
            ))}
          </Grupo>
        )}
      </Seccion>
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  filtros: { gap: esp.e3 },
});
