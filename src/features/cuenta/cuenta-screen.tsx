import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Aviso, Boton, Campo, Chip, colores, Esqueletos, esp, Fila, Grupo, Hoja, Pantalla, Pildoras, Seccion, Tarjeta, Texto } from '@/diseno';
import { authApi } from '@/features/auth/auth-api';
import { useRemoto } from '@/features/remoto/cliente';
import { notificar, pedirConfirmacion } from '@/features/remoto/contrasena-store';
import { mensajeError } from '@/features/remoto/herramientas';
import { operar, useModulo } from '@/features/remoto/modulos';
import { haceCuanto } from '@/features/remoto/pantallas/equipos-screen';
import { olvidarUltimoEquipo } from '@/features/remoto/ultimo-equipo';
import { useVinculos } from '@/features/remoto/vinculos-store';
import { useServerUrl } from '@/features/server/server-store';
import { useAuthStore } from '@/stores/auth-store';

type EstadoBoveda = { configurada: boolean; desbloqueada: boolean; persistente: boolean };
type ResultadoBoveda = { ok: true; estado: EstadoBoveda } | { ok: false; mensaje: string };

/** Panel «Cuenta» (como `Cuenta.tsx` del escritorio): contraseña, dispositivos con sesión, cerrar sesión y lo de la cuenta en cada PC. */
export function CuentaScreen() {
  const sesion = useAuthStore((s) => s.session);
  const limpiar = useAuthStore((s) => s.clearSession);
  const servidor = useServerUrl();
  const qc = useQueryClient();
  const dispositivos = useQuery({ queryKey: ['cuenta', 'dispositivos'], queryFn: () => authApi.dispositivos() });
  const [clave, setClave] = useState<{ actual: string; nueva: string; repetir: string }>();
  const [error, setError] = useState('');
  const salir = async (todas: boolean) => {
    const ok = await pedirConfirmacion({ titulo: todas ? 'Cerrar sesión en todos los dispositivos' : 'Cerrar sesión', texto: todas ? 'Se cierra en este celular, en tus PCs y en cualquier otro equipo.' : 'Este celular deja de estar conectado (tus PCs siguen igual).', aceptar: 'Cerrar sesión', peligro: todas });
    if (!ok) return;
    await (todas ? authApi.logoutTodas() : authApi.logout()).catch(() => undefined);
    await olvidarUltimoEquipo();
    limpiar();
    qc.clear();
  };
  const cambiar = useMutation({
    mutationFn: () => authApi.cambiarPassword(clave!.actual, clave!.nueva),
    onSuccess: () => {
      notificar('Contraseña cambiada. Se cerró la sesión en tus otros dispositivos.');
      setClave(undefined);
      void dispositivos.refetch();
    },
    onError: (e) => setError((e as Error).message),
  });
  const cerrarDisp = async (id: string, nombre: string) => {
    const ok = await pedirConfirmacion({ titulo: `Cerrar la sesión de ${nombre}`, texto: 'Ese dispositivo tendrá que volver a entrar.', aceptar: 'Cerrar sesión', peligro: true });
    if (!ok) return;
    try {
      await authApi.cerrarDispositivo(id);
      notificar('Sesión cerrada en ese dispositivo.');
      void dispositivos.refetch();
    } catch (e) {
      notificar((e as Error).message, 'error');
    }
  };
  const lista = dispositivos.data ?? [];
  return (
    <Pantalla titulo="Cuenta" subtitulo={sesion?.user.email} refrescando={dispositivos.isRefetching} alRefrescar={() => void dispositivos.refetch()}>
      <Tarjeta>
        <Texto v="destacado">{sesion?.user.email}</Texto>
        <Texto v="codigo" tono="suave">
          {servidor}
        </Texto>
      </Tarjeta>

      <Seccion titulo="Seguridad">
        <Grupo>
          <Fila icono="candado" titulo="Cambiar la contraseña" detalle="Cierra la sesión en tus otros dispositivos" ir alPulsar={() => (setError(''), setClave({ actual: '', nueva: '', repetir: '' }))} />
        </Grupo>
      </Seccion>

      <Seccion titulo={`Dispositivos con sesión · ${lista.length}`} accion={lista.length > 1 ? 'Cerrar los demás' : undefined} alAccion={async () => {
        const ok = await pedirConfirmacion({ titulo: 'Cerrar los demás dispositivos', texto: 'Todos menos este celular tendrán que volver a entrar.', aceptar: 'Cerrar', peligro: true });
        if (ok) await authApi.cerrarOtros().then(() => (notificar('Sesiones cerradas.'), void dispositivos.refetch())).catch((e: Error) => notificar(e.message, 'error'));
      }}>
        {dispositivos.isLoading ? (
          <Esqueletos n={3} />
        ) : (
          <Grupo>
            {lista.map((d) => (
              <Fila
                key={d.id}
                icono={/android|ios/i.test(d.plataforma ?? '') ? 'celular' : 'monitor'}
                tinte={d.actual ? colores.ok : colores.textoSuave}
                titulo={`${d.nombre ? decodeURIComponent(d.nombre) : 'Dispositivo'}${d.actual ? ' (este)' : ''}`}
                detalle={[d.plataforma, d.version ? `v${d.version}` : '', `usado ${haceCuanto(d.lastSeenAt)}`].filter(Boolean).join(' · ')}
                derecha={!d.actual ? <Boton titulo="Cerrar" compacto variante="peligroSuave" onPress={() => void cerrarDisp(d.id, d.nombre ? decodeURIComponent(d.nombre) : 'ese dispositivo')} /> : <Chip texto="Este" tono="ok" />}
              />
            ))}
          </Grupo>
        )}
      </Seccion>

      <CuentaEnPcs />

      <Seccion titulo="Sesión">
        <Grupo>
          <Fila icono="monitor" titulo="Tus equipos" ir alPulsar={() => router.navigate('/')} />
          <Fila icono="salir" titulo="Cerrar sesión en este celular" peligro alPulsar={() => void salir(false)} testID="cerrar-sesion" />
          <Fila icono="salir" titulo="Cerrar sesión en todos los dispositivos" peligro alPulsar={() => void salir(true)} />
        </Grupo>
      </Seccion>

      <Hoja visible={!!clave} alCerrar={() => setClave(undefined)} titulo="Cambiar la contraseña">
        {clave && (
          <>
            <Campo etiqueta="Contraseña actual" value={clave.actual} onChangeText={(actual) => setClave({ ...clave, actual })} secureTextEntry revelable autoCapitalize="none" />
            <Campo etiqueta="Contraseña nueva" value={clave.nueva} onChangeText={(nueva) => setClave({ ...clave, nueva })} secureTextEntry revelable autoCapitalize="none" ayuda="Al menos 8 caracteres." />
            <Campo etiqueta="Repítela" value={clave.repetir} onChangeText={(repetir) => setClave({ ...clave, repetir })} secureTextEntry revelable autoCapitalize="none" error={clave.repetir && clave.repetir !== clave.nueva ? 'No coinciden.' : undefined} />
            {!!error && <Aviso texto={error} />}
            <Boton titulo="Cambiar" variante="primario" cargando={cambiar.isPending} disabled={!clave.actual || clave.nueva.length < 8 || clave.nueva !== clave.repetir} onPress={() => cambiar.mutate()} />
          </>
        )}
      </Hoja>
    </Pantalla>
  );
}

/** Lo de la cuenta que vive en cada PC: bóveda de secretos sincronizados, sincronizar ahora y las cuentas guardadas en ese PC. */
function CuentaEnPcs() {
  const equipos = useRemoto((s) => s.equipos);
  const vinculados = useVinculos((s) => s.equipos);
  const disponibles = equipos.filter((e) => e.enLinea && vinculados[e.id]);
  const [pc, setPc] = useState<string>();
  const id = pc ?? disponibles[0]?.id ?? '';
  const boveda = useModulo<ResultadoBoveda>(id, 'cuenta', 'bovedaEstado', {}, { activo: !!id });
  const cuentas = useModulo<{ email: string; activa: boolean }[]>(id, 'cuenta', 'cuentasGuardadas', {}, { activo: !!id });
  const [frase, setFrase] = useState('');
  const [repetida, setRepetida] = useState('');
  if (!disponibles.length) return null;
  const b = boveda.data?.ok ? boveda.data.estado : undefined;
  const hacer = async (op: string, entrada: Record<string, unknown>, exito: string) => {
    try {
      const r = await operar<ResultadoBoveda | { ok: boolean; mensaje: string }>(id, 'cuenta', op, entrada, 120_000);
      if (r && 'ok' in r && !r.ok) return notificar(r.mensaje, 'error');
      notificar(exito);
      setFrase('');
      setRepetida('');
      void boveda.refetch();
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  return (
    <Seccion titulo="En tus PCs">
      {disponibles.length > 1 && <Pildoras opciones={disponibles.map((e) => ({ valor: e.id, etiqueta: e.nombre }))} valor={id} alCambiar={setPc} />}
      <Tarjeta>
        <Texto v="destacado">Bóveda de secretos</Texto>
        <Texto v="nota" tono="suave">
          Sincroniza tokens y claves entre tus PCs cifrados con tu frase (el servidor no puede leerlos).
        </Texto>
        {!b ? (
          <Texto v="nota" tono="tenue">
            {boveda.isLoading ? 'Leyendo…' : boveda.data && !boveda.data.ok ? boveda.data.mensaje : ''}
          </Texto>
        ) : (
          <View style={{ gap: esp.e2 }}>
            <View style={{ flexDirection: 'row', gap: esp.e2, flexWrap: 'wrap' }}>
              <Chip texto={b.configurada ? 'Creada' : 'Sin crear'} tono={b.configurada ? 'ok' : 'aviso'} />
              {b.configurada && <Chip texto={b.desbloqueada ? 'Abierta en este PC' : 'Cerrada en este PC'} tono={b.desbloqueada ? 'ok' : 'aviso'} />}
            </View>
            {(!b.configurada || !b.desbloqueada) && <Campo value={frase} onChangeText={setFrase} placeholder="Frase de la bóveda" secureTextEntry revelable autoCapitalize="none" autoCorrect={false} />}
            {/* al crearla, como en el escritorio: se repite la frase (no se puede recuperar) y pide al menos 10 caracteres */}
            {!b.configurada && (
              <>
                <Campo value={repetida} onChangeText={setRepetida} placeholder="Repite la frase" secureTextEntry revelable autoCapitalize="none" autoCorrect={false} error={repetida && frase !== repetida ? 'No coinciden.' : undefined} />
                <Texto v="nota" tono="tenue">
                  Mínimo 10 caracteres. Distinta de tu contraseña. Guárdala en un lugar seguro.
                </Texto>
                <Boton titulo="Crear la bóveda" variante="primario" disabled={frase.length < 10 || frase !== repetida} onPress={() => void hacer('bovedaCrear', { frase }, 'Bóveda creada: tus claves ya están cifradas en la nube.')} />
              </>
            )}
            {b.configurada && !b.desbloqueada && <Boton titulo="Abrir en este PC" variante="primario" disabled={frase.length < 8} onPress={() => void hacer('bovedaDesbloquear', { frase }, 'Bóveda abierta.')} />}
            {b.configurada && b.desbloqueada && <Boton titulo="Cerrar en este PC" compacto onPress={() => void hacer('bovedaBloquear', {}, 'Bóveda cerrada.')} />}
            {b.configurada && <Boton titulo="Olvidé la frase: reiniciar la bóveda" compacto variante="peligroSuave" onPress={() => void hacer('bovedaReiniciar', {}, 'Bóveda reiniciada.')} />}
          </View>
        )}
      </Tarjeta>
      <Grupo>
        <Fila icono="nube" titulo="Sincronizar ahora" detalle="Sube y baja lo de la cuenta (ajustes, proveedores, MCP, tareas…)" alPulsar={() => void hacer('sincronizar', {}, 'Sincronizado.')} />
        {(cuentas.data ?? []).map((c) => (
          <Fila key={c.email} icono="usuario" titulo={c.email} valor={c.activa ? 'Activa en el PC' : 'Guardada en el PC'} />
        ))}
      </Grupo>
    </Seccion>
  );
}
