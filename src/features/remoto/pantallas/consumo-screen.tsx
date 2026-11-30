import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { Anillo, Aviso, Barras, Boton, colores, Esqueletos, esp, Fila, Grupo, Pantalla, Pildoras, Seccion, Tarjeta, Texto } from '@/diseno';
import { diagnosticar, ETIQUETA_CAUSA, informeMarkdown, resumir, type EntradaBitacora } from '@/escritorio/bitacora-asistente';
import type { ResumenUso, VentanaPlan } from '@/escritorio/core/uso';
import { plural } from '@/utils';

import { AvisoEquipo } from '../componentes/aviso-equipo';
import { mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';
import { useModulo } from '../modulos';
import { compacto } from './inicio-screen';

const reinicio = (v?: VentanaPlan) => (v?.reinicio ? `reinicia ${new Date(v.reinicio).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : '');

/** Consumo de IA del PC: plan de suscripción (5 h y semana), tokens de hoy y 7 días por modelo, y la bitácora con su diagnóstico. */
export function ConsumoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const [dias, setDias] = useState(7);
  const uso = useModulo<ResumenUso>(id, 'ia', 'uso', {}, { activo: listo, cada: 30_000 });
  const plan = useModulo<ResumenUso>(id, 'ia', 'usoPlan', {}, { activo: false });
  const bitacora = useModulo<EntradaBitacora[]>(id, 'ia', 'bitacora', { dias }, { activo: listo });
  const u = plan.data ?? uso.data;
  const entradas = useMemo(() => (Array.isArray(bitacora.data) ? bitacora.data : []), [bitacora.data]);
  const r = useMemo(() => resumir(entradas), [entradas]);
  const hallazgos = useMemo(() => diagnosticar(entradas), [entradas]);
  const porDia = useMemo(() => {
    const out = new Array<number>(dias).fill(0);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    for (const e of entradas) {
      if (e.tipo !== 'turno') continue;
      const d = new Date(e.ts);
      d.setHours(0, 0, 0, 0);
      const i = dias - 1 - Math.round((hoy.getTime() - d.getTime()) / 86_400_000);
      if (i >= 0 && i < dias) out[i]! += e.entrada + e.salida;
    }
    return out;
  }, [entradas, dias]);
  const fallos = entradas.filter((e): e is Extract<EntradaBitacora, { tipo: 'fallo' }> => e.tipo === 'fallo').slice(-10).reverse();

  return (
    <Pantalla titulo="Consumo de IA" subtitulo="Lo que gasta el Asistente de este PC" refrescando={uso.isRefetching} alRefrescar={() => (void uso.refetch(), void bitacora.refetch())}>
      <AvisoEquipo id={id} />
      {!!uso.error && <Aviso texto={mensajeError(uso.error) ?? 'Error'} />}
      {uso.isLoading && listo && <Esqueletos n={3} alto={80} />}
      {u?.plan && (
        <Seccion titulo={`Plan de suscripción${u.plan.tipo ? ` · ${u.plan.tipo}` : ''}`} accion="Actualizar" alAccion={() => void plan.refetch()}>
          <Tarjeta>
            <View style={estilos.anillos}>
              {[
                ['Ventana 5 h', u.plan.cincoHoras, colores.acento],
                ['Semana', u.plan.semana, colores.violeta],
                ['Semana Opus', u.plan.semanaOpus, colores.aviso],
                ['Semana Sonnet', u.plan.semanaSonnet, colores.ok],
              ]
                .filter(([, v]) => !!v)
                .map(([t, v, c]) => (
                  <View key={t as string} style={estilos.anillo}>
                    <Anillo valor={(v as VentanaPlan).porcentaje} color={(v as VentanaPlan).porcentaje >= 80 ? colores.aviso : (c as string)} tam={76}>
                      <Texto v="destacado">{Math.round((v as VentanaPlan).porcentaje)}%</Texto>
                    </Anillo>
                    <Texto v="nota" tono="suave" centro>
                      {t as string}
                    </Texto>
                    <Texto v="nota" tono="tenue" centro>
                      {reinicio(v as VentanaPlan)}
                    </Texto>
                  </View>
                ))}
            </View>
            {!!u.plan.error && <Aviso tono="aviso" texto={`Última consulta: ${u.plan.error}`} />}
            <Texto v="nota" tono="tenue">
              Toda la cuenta {u.plan.cuenta}: web, terminales y otros equipos.
            </Texto>
          </Tarjeta>
        </Seccion>
      )}
      {u && (
        <Seccion titulo="Tokens">
          <Grupo>
            <Fila icono="chispa" titulo="Hoy" valor={`${compacto(u.total.entrada + u.total.salida)} tokens`} detalle={[plural(u.total.llamadas, 'llamada'), u.total.costo ? `US$ ${u.total.costo.toFixed(2)}` : ''].filter(Boolean).join(' · ')} />
            <Fila icono="reloj" titulo="Últimos 7 días" valor={`${compacto(u.ultimos7Dias.entrada + u.ultimos7Dias.salida)} tokens`} detalle={u.ultimos7Dias.costo ? `US$ ${u.ultimos7Dias.costo.toFixed(2)}` : undefined} />
            {Object.entries(u.hoy)
              .sort((a, b) => b[1].entrada + b[1].salida - (a[1].entrada + a[1].salida))
              .map(([m, x]) => (
                <Fila key={m} titulo={m} detalle={`entrada ${compacto(x.entrada)}${x.cache ? ` (caché ${compacto(x.cache)})` : ''} · salida ${compacto(x.salida)} · ${plural(x.llamadas, 'llamada')}`} mono />
              ))}
          </Grupo>
          {u.limites && (
            <Texto v="nota" tono="tenue">
              Límites de la API: {u.limites.tokens ? `${compacto(u.limites.tokens.restante)} de ${compacto(u.limites.tokens.limite)} tokens/min` : ''}
              {u.limites.solicitudes ? ` · ${u.limites.solicitudes.restante}/${u.limites.solicitudes.limite} solicitudes` : ''}
            </Texto>
          )}
        </Seccion>
      )}

      <Seccion titulo="Bitácora del Asistente">
        <Pildoras
          opciones={[
            { valor: '1', etiqueta: 'Hoy' },
            { valor: '7', etiqueta: '7 días' },
            { valor: '30', etiqueta: '30 días' },
          ]}
          valor={String(dias)}
          alCambiar={(v) => setDias(Number(v))}
        />
        <Tarjeta>
          <Barras valores={porDia} />
          <View style={estilos.cifras}>
            <Cifra t="Turnos" v={String(r.turnos)} />
            <Cifra t="Fallos" v={String(r.fallos)} />
            <Cifra t="Acierto de caché" v={`${Math.round(r.aciertoCache * 100)}%`} />
            <Cifra t="Coste" v={`US$ ${r.costo.toFixed(2)}`} />
            <Cifra t="Contexto medio" v={compacto(Math.round(r.contextoMedio))} />
            <Cifra t="Pasos medios" v={r.pasosMedios.toFixed(1)} />
          </View>
        </Tarjeta>
        {hallazgos.map((h) => (
          <Aviso key={h.titulo} tono={h.gravedad === 'alto' ? 'error' : h.gravedad === 'aviso' ? 'aviso' : 'ok'} texto={`${h.titulo}: ${h.detalle}`} />
        ))}
        {fallos.length > 0 && (
          <Grupo>
            {fallos.map((f) => (
              <Fila key={`${f.ts}`} icono="alerta" tinte={colores.error} titulo={ETIQUETA_CAUSA[f.causa]} detalle={`${new Date(f.ts).toLocaleString()} · ${f.error}`} lineasDetalle={3} />
            ))}
          </Grupo>
        )}
        <Boton titulo="Compartir el informe" icono="descargar" compacto onPress={() => void Share.share({ message: informeMarkdown(entradas, dias === 1 ? 'hoy' : `${plural(dias, 'día')}`) })} disabled={!entradas.length} />
      </Seccion>
    </Pantalla>
  );
}

function Cifra({ t, v }: { t: string; v: string }) {
  return (
    <View style={estilos.cifra}>
      <Texto v="destacado">{v}</Texto>
      <Texto v="nota" tono="tenue">
        {t}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  anillos: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', gap: esp.e4 },
  anillo: { alignItems: 'center', gap: 4, width: 110 },
  cifras: { flexDirection: 'row', flexWrap: 'wrap', gap: esp.e3, marginTop: esp.e2 },
  cifra: { width: '30%', flexGrow: 1 },
});
