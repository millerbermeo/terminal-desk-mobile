import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Aviso, Boton, Campo, Esqueletos, esp, Fila, Grupo, HojaAcciones, Pantalla, Seccion, Vacio, type AccionHoja } from '@/diseno';
import type { ContactoChat, UsuarioChat } from '@/escritorio/chat';
import { AvisoEquipo } from '@/features/remoto/componentes/aviso-equipo';
import { notificar } from '@/features/remoto/contrasena-store';
import { mensajeError } from '@/features/remoto/herramientas';
import { useEquipoListo } from '@/features/remoto/hooks';
import { operar, useModulo } from '@/features/remoto/modulos';
import { haceCuanto } from '@/features/remoto/pantallas/equipos-screen';

import { Avatar } from './chat-lista-screen';

/** Contactos del chat (como el escritorio): solicitudes con aceptación, añadir por correo, bloquear y quitar. */
export function ContactosScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { listo } = useEquipoListo(id);
  const datos = useModulo<{ contactos: ContactoChat[]; bloqueados: UsuarioChat[] }>(id, 'chat', 'contactos', {}, { activo: listo });
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [hoja, setHoja] = useState<{ titulo: string; acciones: AccionHoja[] }>();
  const contactos = datos.data?.contactos ?? [];
  const recibidas = contactos.filter((c) => c.estado === 'recibida');
  const enviadas = contactos.filter((c) => c.estado === 'enviada');
  const aceptados = contactos.filter((c) => c.estado === 'aceptado');

  const hacer = async (op: string, entrada: Record<string, unknown>, exito: string) => {
    try {
      await operar(id, 'chat', op, entrada);
      notificar(exito);
      void datos.refetch();
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };
  const solicitar = async () => {
    setEnviando(true);
    try {
      const r = await operar<{ estado: 'enviada' | 'ya_contacto' }>(id, 'chat', 'solicitar', { email: email.trim().toLowerCase() });
      notificar(r.estado === 'ya_contacto' ? 'Ya es tu contacto.' : 'Solicitud enviada. Si no tiene cuenta, le llega una invitación.');
      setEmail('');
      void datos.refetch();
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    } finally {
      setEnviando(false);
    }
  };
  const abrirChat = async (u: UsuarioChat) => {
    try {
      const r = await operar<{ id: string }>(id, 'chat', 'abrirConversacion', { usuarioId: u.id });
      router.push({ pathname: '/equipo/[id]/mensajes', params: { id, conv: r.id, nombre: u.nombre, usuario: u.id } });
    } catch (e) {
      const m = mensajeError(e);
      if (m) notificar(m, 'error');
    }
  };

  return (
    <Pantalla titulo="Contactos" refrescando={datos.isRefetching} alRefrescar={() => void datos.refetch()}>
      <AvisoEquipo id={id} />
      <Seccion titulo="Añadir por correo">
        <View style={{ gap: esp.e2 }}>
          <Campo value={email} onChangeText={setEmail} placeholder="persona@correo.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} icono="personaMas" testID="contacto-email" />
          <Boton titulo="Enviar solicitud" variante="primario" onPress={() => void solicitar()} cargando={enviando} disabled={!/^\S+@\S+\.\S+$/.test(email.trim())} />
        </View>
      </Seccion>
      {!!datos.error && <Aviso texto={mensajeError(datos.error) ?? 'Error'} />}
      {datos.isLoading && listo && <Esqueletos n={4} />}

      {recibidas.length > 0 && (
        <Seccion titulo={`Solicitudes · ${recibidas.length}`}>
          <Grupo>
            {recibidas.map((c) => (
              <Fila
                key={c.id}
                titulo={c.usuario.nombre}
                detalle={c.usuario.email}
                derecha={
                  <View style={{ flexDirection: 'row', gap: esp.e2 }}>
                    <Boton titulo="Rechazar" compacto onPress={() => void hacer('responder', { contactoId: c.id, aceptar: false }, 'Solicitud rechazada.')} />
                    <Boton titulo="Aceptar" compacto variante="primario" onPress={() => void hacer('responder', { contactoId: c.id, aceptar: true }, `${c.usuario.nombre} ya es tu contacto.`)} />
                  </View>
                }
              />
            ))}
          </Grupo>
        </Seccion>
      )}

      <Seccion titulo={`Contactos · ${aceptados.length}`}>
        {aceptados.length ? (
          <Grupo>
            {aceptados.map((c) => (
              <Fila
                key={c.id}
                titulo={c.usuario.nombre}
                detalle={`${c.usuario.email}${c.usuario.enLinea ? ' · en línea' : c.usuario.ultimaConexion ? ` · visto ${haceCuanto(c.usuario.ultimaConexion)}` : ''}`}
                derecha={<Avatar nombre={c.usuario.nombre} tam={30} enLinea={c.usuario.enLinea} />}
                alPulsar={() => void abrirChat(c.usuario)}
                alMantener={() =>
                  setHoja({
                    titulo: c.usuario.nombre,
                    acciones: [
                      { titulo: 'Escribir', icono: 'chat', alPulsar: () => void abrirChat(c.usuario) },
                      { titulo: 'Bloquear', icono: 'bloquear', alPulsar: () => void hacer('bloquear', { usuarioId: c.usuario.id }, `${c.usuario.nombre} bloqueado.`) },
                      { titulo: 'Quitar de mis contactos', icono: 'basuraChat', peligro: true, alPulsar: () => void hacer('eliminarContacto', { contactoId: c.id }, 'Contacto quitado.') },
                    ],
                  })
                }
              />
            ))}
          </Grupo>
        ) : (
          !datos.isLoading && <Vacio icono="contactos" titulo="Aún no tienes contactos" texto="Añade a alguien por su correo: tiene que aceptar la solicitud." />
        )}
      </Seccion>

      {enviadas.length > 0 && (
        <Seccion titulo={`Enviadas · ${enviadas.length}`}>
          <Grupo>
            {enviadas.map((c) => (
              <Fila key={c.id} titulo={c.usuario.email} detalle={`Pendiente desde ${haceCuanto(c.desde)}`} alMantener={() => setHoja({ titulo: c.usuario.email, acciones: [{ titulo: 'Cancelar la solicitud', icono: 'cerrarChat', peligro: true, alPulsar: () => void hacer('eliminarContacto', { contactoId: c.id }, 'Solicitud cancelada.') }] })} />
            ))}
          </Grupo>
        </Seccion>
      )}

      {!!datos.data?.bloqueados.length && (
        <Seccion titulo="Bloqueados">
          <Grupo>
            {datos.data.bloqueados.map((u) => (
              <Fila key={u.id} titulo={u.nombre} detalle={u.email} derecha={<Boton titulo="Desbloquear" compacto onPress={() => void hacer('desbloquear', { usuarioId: u.id }, `${u.nombre} desbloqueado.`)} />} />
            ))}
          </Grupo>
        </Seccion>
      )}
      <HojaAcciones titulo={hoja?.titulo} acciones={hoja?.acciones} alCerrar={() => setHoja(undefined)} />
    </Pantalla>
  );
}
