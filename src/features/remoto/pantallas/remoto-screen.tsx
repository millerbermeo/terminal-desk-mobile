import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Aviso, Boton, Chip, colores, Esqueletos, esp, Fila, Grupo, Hoja, Pantalla, Punto, Seccion, Tarjeta, Texto } from '@/diseno';
import { api } from '@/services/api';
import { getDeviceHeaders } from '@/lib/device';

import { clienteRemoto } from '../cliente';
import { AvisoEquipo } from '../componentes/aviso-equipo';
import { notificar, pedirConfirmacion } from '../contrasena-store';
import { mensajeError } from '../herramientas';
import { useEquipoListo } from '../hooks';
import type { EstadoRemoto } from '../protocolo';
import { operar, useModulo } from '../modulos';
import { useVinculos } from '../vinculos-store';
import { haceCuanto } from './equipos-screen';

/** Panel «Control desde el celular» del PC: los celulares vinculados (desvincular), lo que han hecho y vincular otro desde aquí. */
export function RemotoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo, nombre, vinculado } = useEquipoListo(id);
  const estado = useModulo<EstadoRemoto>(id, 'remoto', 'estado', {}, { activo: listo, cada: 15_000 });
  const [qr, setQr] = useState<EstadoRemoto['qr']>();
  const yo = getDeviceHeaders()['x-odesk-equipo'];
  const e = estado.data;

  const revocar = async (vinculoId: string, esteCelular: boolean) => {
    try {
      await operar(id, 'remoto', 'revocar', { vinculoId });
      notificar('Celular desvinculado.');
      if (esteCelular) {
        useVinculos.getState().olvidarEquipo(id);
        clienteRemoto.refrescarEquipos();
        router.replace('/');
      } else void estado.refetch();
    } catch (err) {
      const m = mensajeError(err);
      if (m) notificar(m, 'error');
    }
  };
  const desvincularEste = async () => {
    const ok = await pedirConfirmacion({ titulo: `Desvincular de ${nombre}`, texto: 'Este celular dejará de poder controlar ese PC hasta que lo vuelvas a vincular con un QR.', aceptar: 'Desvincular', peligro: true });
    if (!ok) return;
    if (vinculado?.vinculoId) await api.delete(`/remoto/vinculos/${vinculado.vinculoId}`).catch(() => undefined);
    useVinculos.getState().olvidarEquipo(id);
    clienteRemoto.refrescarEquipos();
    router.replace('/');
  };
  const nuevoQr = async () => {
    try {
      const r = await operar<EstadoRemoto>(id, 'remoto', 'nuevoQr', {});
      setQr(r.qr);
    } catch (err) {
      const m = mensajeError(err);
      if (m) notificar(m, 'error');
    }
  };

  return (
    <Pantalla titulo="Control desde el celular" subtitulo={nombre} refrescando={estado.isRefetching} alRefrescar={() => void estado.refetch()}>
      <AvisoEquipo id={id} />
      {!!estado.error && <Aviso texto={mensajeError(estado.error) ?? 'Error'} />}
      {estado.isLoading && listo && <Esqueletos n={3} />}
      {e && (
        <Tarjeta>
          <View style={estilos.fila}>
            <Punto color={e.conexion === 'conectado' ? colores.ok : colores.aviso} />
            <Texto v="destacado" style={{ flex: 1 }}>
              {e.activo ? 'Control activado en el PC' : 'Control apagado'}
            </Texto>
            <Chip texto={e.conexion === 'conectado' ? 'Conectado al relevo' : e.conexion} tono={e.conexion === 'conectado' ? 'ok' : 'aviso'} />
          </View>
          <Texto v="nota" tono="suave">
            Todo va cifrado de extremo a extremo entre el PC y cada celular. Lo que borra, publica o desbloquea pide la contraseña del usuario del PC.
          </Texto>
          {!!e.error && <Aviso texto={e.error} />}
        </Tarjeta>
      )}
      {e && (
        <Seccion titulo={`Celulares vinculados · ${e.vinculos.length}`}>
          <Grupo>
            {e.vinculos.map((v) => {
              const esteCelular = v.controladorId === yo;
              return (
                <Fila
                  key={v.id}
                  icono="celular"
                  tinte={v.enLinea ? colores.ok : colores.textoSuave}
                  titulo={`${v.nombre}${esteCelular ? ' (este)' : ''}`}
                  detalle={`${v.plataforma ?? 'celular'} · ${v.enLinea ? 'conectado ahora' : `usado ${haceCuanto(v.ultimoUso)}`} · desde ${new Date(v.creado).toLocaleDateString()}`}
                  derecha={<Boton titulo="Desvincular" compacto variante="peligroSuave" onPress={() => void revocar(v.id, esteCelular)} />}
                />
              );
            })}
          </Grupo>
        </Seccion>
      )}
      <Boton titulo="Vincular otro celular" icono="qr" onPress={() => void nuevoQr()} disabled={!listo} />
      <Boton titulo="Desvincular este celular" variante="peligroSuave" onPress={() => void desvincularEste()} />
      {!!e?.actividad.length && (
        <Seccion titulo="Actividad reciente">
          <Grupo>
            {e.actividad.slice(0, 40).map((a, i) => (
              <Fila key={i} titulo={a.accion} detalle={`${a.controlador} · ${haceCuanto(new Date(a.cuando).toISOString())}`} />
            ))}
          </Grupo>
        </Seccion>
      )}
      <Hoja visible={!!qr} alCerrar={() => setQr(undefined)} titulo="Escanéalo con el otro celular">
        {qr && (
          <>
            <View style={estilos.qr}>
              <Image source={{ uri: qr.imagen }} style={{ width: 260, height: 260 }} contentFit="contain" />
            </View>
            <Texto v="nota" tono="tenue" centro>
              Caduca a las {new Date(qr.expira).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} y sirve una sola vez. Abre Odesk en el otro celular → Vincular equipo.
            </Texto>
          </>
        )}
      </Hoja>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: esp.e2 },
  qr: { alignSelf: 'center', padding: esp.e3, backgroundColor: '#fff', borderRadius: 16 },
});
