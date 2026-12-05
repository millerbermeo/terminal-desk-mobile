import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { Boton, BotonIcono, colores, esp, Fila, Grupo, Pantalla, Punto, Seccion, Texto, Vacio } from '@/diseno';
import { normalizeServerUrl } from '@/features/server/server-url';
import { useAuthStore } from '@/stores/auth-store';

import { clienteRemoto, useRemoto, type EquipoListado } from '../cliente';
import { ultimoEquipo } from '../ultimo-equipo';
import { useVinculos } from '../vinculos-store';

export const haceCuanto = (iso: string): string => {
  const ms = Date.now() - Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  if (ms < 60_000) return 'hace un momento';
  if (ms < 3_600_000) return `hace ${Math.round(ms / 60_000)} min`;
  if (ms < 86_400_000) return `hace ${Math.round(ms / 3_600_000)} h`;
  return new Date(iso).toLocaleDateString();
};

/** Al abrir la app se vuelve una vez al último PC usado (como el escritorio, que abre directamente su ventana). */
let yaRedirigido = false;

/** Los escritorios de la cuenta (con Odesk Code abierto o no) y cuáles controla este celular. */
export function EquiposScreen() {
  const equipos = useRemoto((s) => s.equipos);
  const conexion = useRemoto((s) => s.conexion);
  const vinculados = useVinculos((s) => s.equipos);
  const hidratado = useVinculos((s) => s.hydrated);
  const email = useAuthStore((s) => s.session?.user.email);

  useEffect(() => {
    if (yaRedirigido || !hidratado) return;
    yaRedirigido = true;
    void ultimoEquipo().then((id) => {
      if (id && vinculados[id]) router.push({ pathname: '/equipo/[id]', params: { id } });
    });
  }, [hidratado, vinculados]);

  const abrir = (e: EquipoListado) => {
    if (vinculados[e.id]) router.push({ pathname: '/equipo/[id]', params: { id: e.id } });
    else router.push('/vincular');
  };
  // Vinculados que el servidor aún no listó (sin conexión): también se ven, pero solo los de este servidor (el almacén es del celular).
  const servidor = useAuthStore((s) => s.session?.serverUrl);
  const sueltos = Object.entries(vinculados)
    .filter(([id, v]) => !equipos.some((e) => e.id === id) && !!servidor && normalizeServerUrl(v.servidor) === normalizeServerUrl(servidor))
    .map(([id, v]) => ({ id, nombre: v.nombre, plataforma: null, version: null, clavePublica: v.clavePublica, enLinea: false, ultimaConexion: new Date(v.desde).toISOString() }) satisfies EquipoListado);
  const lista = [...equipos, ...sueltos];

  return (
    <Pantalla
      titulo="Tus equipos"
      subtitulo={email}
      atras={false}
      refrescando={false}
      alRefrescar={() => clienteRemoto.refrescarEquipos()}
      acciones={
        <>
          <BotonIcono icono="nota" etiqueta="Notas" onPress={() => router.push('/notas')} testID="ir-notas" />
          <BotonIcono icono="usuario" etiqueta="Cuenta" onPress={() => router.push('/cuenta')} testID="ir-cuenta" />
        </>
      }>
      <View style={estilos.estado} testID="estado-conexion">
        <Punto color={conexion === 'conectado' ? colores.ok : conexion === 'conectando' ? colores.aviso : colores.textoTenue} latido={conexion === 'conectando'} />
        <Texto v="pie" tono="suave">
          {conexion === 'conectado' ? 'Conectado al servidor' : conexion === 'conectando' ? 'Conectando…' : 'Sin conexión'}
        </Texto>
      </View>

      {lista.length === 0 ? (
        <Vacio
          icono="monitor"
          titulo="Todavía no hay equipos"
          texto="Abre Odesk Code en tu PC con esta misma cuenta, ve a «Control desde el celular» y pulsa «Mostrar código QR»."
          accion="Vincular equipo"
          alAccion={() => router.push('/vincular')}
        />
      ) : (
        <Seccion titulo="Equipos de la cuenta">
          <Grupo>
            {lista.map((e) => {
              const vinculado = !!vinculados[e.id];
              return (
                <Fila
                  key={e.id}
                  icono="monitor"
                  tinte={e.enLinea ? colores.ok : colores.textoSuave}
                  titulo={e.nombre}
                  detalle={`${e.plataforma ?? 'PC'} · ${e.enLinea ? 'Odesk Code abierto' : e.plataforma === null ? 'sin conexión con el servidor' : `visto ${haceCuanto(e.ultimaConexion)}`}`}
                  valor={vinculado ? undefined : 'Vincular'}
                  derecha={<Punto color={e.enLinea ? colores.ok : colores.textoTenue} />}
                  ir
                  alPulsar={() => abrir(e)}
                  testID={`equipo-${e.id}`}
                />
              );
            })}
          </Grupo>
        </Seccion>
      )}

      <Boton titulo="Vincular otro equipo" icono="qr" onPress={() => router.push('/vincular')} testID="ir-vincular" />

      <Seccion titulo="Ayuda">
        <Grupo>
          <Fila icono="libro" titulo="Guía de la app" detalle="Qué trae Odesk Code y cómo se usa cada herramienta" ir alPulsar={() => router.push('/guia')} />
          <Fila icono="teclado" titulo="Atajos de teclado del PC" ir alPulsar={() => router.push('/atajos')} />
        </Grupo>
      </Seccion>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  estado: { flexDirection: 'row', alignItems: 'center', gap: esp.e2, paddingHorizontal: esp.e1, marginTop: -esp.e2 },
});
