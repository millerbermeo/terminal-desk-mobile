import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Aviso, Boton, Campo, colores, esp, Fondo, haptica, Icono, Pulsable, radio, Segmentado, Tarjeta, Texto } from '@/diseno';
import { ServerPicker } from '@/features/server/components/server-picker';
import { getServerUrl, useServerStore, useServerUrl } from '@/features/server/server-store';
import { isSecureServer } from '@/features/server/server-url';
import { ApiError } from '@/services/api';
import { useAuthStore } from '@/stores/auth-store';

import { authApi } from './auth-api';
import { loginSchema } from './auth-schemas';

const MODO = { local: 'Local', production: 'Producción', custom: 'Personalizado' } as const;
type Paso = 'entrar' | 'crear' | 'verificar' | 'olvido' | 'restablecer';

const CORREO = loginSchema.shape.email;
const CLAVE = loginSchema.shape.password;

/**
 * Acceso, como el del escritorio (`Acceso.tsx`): entrar · crear cuenta → código del correo · olvidé la contraseña → código +
 * contraseña nueva. Solo se manda la contraseña por https o dentro de la red local.
 */
export function LoginScreen() {
  const serverUrl = useServerUrl();
  const serverMode = useServerStore((s) => s.mode);
  const ultimo = useAuthStore((s) => s.lastEmail);
  const setSession = useAuthStore((s) => s.setSession);
  const [eligiendo, setEligiendo] = useState(!serverUrl);
  const [paso, setPaso] = useState<Paso>('entrar');
  const [email, setEmail] = useState(ultimo);
  const [password, setPassword] = useState('');
  const [codigo, setCodigo] = useState('');
  const [errores, setErrores] = useState<{ email?: string; password?: string; codigo?: string }>({});
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const validar = (conClave: boolean, conCodigo = false): { email: string } | undefined => {
    const e = CORREO.safeParse(email);
    const c = conClave ? CLAVE.safeParse(password) : undefined;
    const errs = {
      ...(e.success ? {} : { email: e.error.issues[0]?.message }),
      ...(c && !c.success ? { password: c.error.issues[0]?.message } : {}),
      ...(conCodigo && !/^\d{6}$/.test(codigo.trim()) ? { codigo: 'El código tiene 6 cifras.' } : {}),
    };
    setErrores(errs);
    return Object.keys(errs).length ? undefined : { email: e.data! };
  };

  const ejecutar = async (fn: (base: string) => Promise<void>) => {
    setError('');
    setMensaje('');
    const base = getServerUrl();
    if (!base) return setError('Elige o escribe la dirección del servidor.');
    if (!isSecureServer(base)) return setError('Este servidor no usa https y no está en tu red local: no se enviará tu contraseña.');
    setOcupado(true);
    try {
      await fn(base);
    } catch (e) {
      haptica.error();
      const err = e instanceof ApiError ? e : undefined;
      if (err?.code === 'VERIFICACION_PENDIENTE') {
        setPaso('verificar');
        setMensaje('Tu cuenta aún no está verificada: escribe el código que te enviamos por correo.');
      } else setError(err?.message ?? (e instanceof Error ? e.message : 'No se pudo completar.'));
    } finally {
      setOcupado(false);
    }
  };

  const entrar = () => {
    const v = validar(true);
    if (v)
      void ejecutar(async (base) => {
        const r = await authApi.login({ email: v.email, password }, base);
        haptica.exito();
        setSession({ token: r.token, user: r.usuario, serverUrl: base });
      });
  };
  const crear = () => {
    const v = validar(true);
    if (v)
      void ejecutar(async (base) => {
        const r = await authApi.registrar(v.email, password, base);
        setMensaje(r.mensaje);
        setPaso('verificar');
      });
  };
  const verificar = () => {
    const v = validar(true, true);
    if (v)
      void ejecutar(async (base) => {
        const r = await authApi.verificar(v.email, codigo.trim(), password, base);
        haptica.exito();
        setSession({ token: r.token, user: r.usuario, serverUrl: base });
      });
  };
  const olvido = () => {
    const v = validar(false);
    if (v)
      void ejecutar(async (base) => {
        const r = await authApi.olvido(v.email, base);
        setMensaje(r.mensaje);
        setPaso('restablecer');
      });
  };
  const restablecer = () => {
    const v = validar(true, true);
    if (v)
      void ejecutar(async (base) => {
        const r = await authApi.restablecer(v.email, codigo.trim(), password, base);
        haptica.exito();
        setSession({ token: r.token, user: r.usuario, serverUrl: base });
      });
  };
  const reenviar = () => {
    const v = validar(false);
    if (v)
      void ejecutar(async (base) => {
        const r = paso === 'verificar' ? await authApi.reenviar(v.email, base) : await authApi.olvido(v.email, base);
        setMensaje(r.mensaje);
      });
  };

  const titulos: Record<Paso, [string, string]> = {
    entrar: ['Inicia sesión', 'Entra con tu cuenta de Odesk Code.'],
    crear: ['Crea tu cuenta', 'Te enviaremos un código a tu correo para activarla.'],
    verificar: ['Revisa tu correo', 'Escribe el código de 6 cifras que te enviamos.'],
    olvido: ['¿Olvidaste la contraseña?', 'Te enviaremos un código para elegir una nueva.'],
    restablecer: ['Contraseña nueva', 'Escribe el código del correo y tu contraseña nueva. Se cerrará la sesión en tus otros equipos.'],
  };
  const conCodigo = paso === 'verificar' || paso === 'restablecer';

  return (
    <View style={estilos.raiz}>
      <Fondo />
      <SafeAreaView style={estilos.raiz}>
        <KeyboardAvoidingView style={estilos.raiz} behavior="padding">
          <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
            <View style={estilos.cabecera}>
              <View style={estilos.logo}>
                <Icono nombre="terminal" tam={28} color="#fff" grosor={2.4} />
              </View>
              <Texto v="pagina">{titulos[paso][0]}</Texto>
              <Texto tono="suave">{titulos[paso][1]}</Texto>
            </View>

            <Tarjeta style={estilos.servidor}>
              {eligiendo ? (
                <ServerPicker onDone={() => setEligiendo(false)} />
              ) : (
                <View style={estilos.fila}>
                  <Icono nombre="servidor" tam={20} color={colores.textoSuave} />
                  <View style={estilos.flex}>
                    <Texto v="nota" tono="tenue">
                      Servidor · {MODO[serverMode]}
                    </Texto>
                    <Texto v="pie" peso="medio" numberOfLines={1}>
                      {serverUrl ?? 'Sin configurar'}
                    </Texto>
                  </View>
                  <Pulsable onPress={() => setEligiendo(true)} hitSlop={10} testID="cambiar-servidor">
                    <Texto v="pie" peso="seminegrita" tono="acento">
                      Cambiar
                    </Texto>
                  </Pulsable>
                </View>
              )}
            </Tarjeta>

            {!eligiendo && (
              <View style={estilos.form}>
                {(paso === 'entrar' || paso === 'crear') && (
                  <Segmentado
                    opciones={[
                      { valor: 'entrar', etiqueta: 'Entrar' },
                      { valor: 'crear', etiqueta: 'Crear cuenta' },
                    ]}
                    valor={paso}
                    alCambiar={(v) => {
                      setPaso(v);
                      setError('');
                      setErrores({});
                    }}
                  />
                )}
                <Campo
                  etiqueta="Correo"
                  value={email}
                  onChangeText={setEmail}
                  error={errores.email}
                  placeholder="tu@correo.com"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="username"
                  editable={!ocupado && !conCodigo}
                  icono="usuario"
                  testID="login-email"
                />
                {conCodigo && (
                  <Campo
                    etiqueta="Código del correo"
                    value={codigo}
                    onChangeText={(v) => setCodigo(v.replace(/\D/g, '').slice(0, 6))}
                    error={errores.codigo}
                    placeholder="123456"
                    keyboardType="number-pad"
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                    editable={!ocupado}
                    mono
                    testID="login-codigo"
                  />
                )}
                {paso !== 'olvido' && (
                  <Campo
                    etiqueta={paso === 'restablecer' ? 'Contraseña nueva' : 'Contraseña'}
                    value={password}
                    onChangeText={setPassword}
                    error={errores.password}
                    placeholder="Al menos 8 caracteres"
                    secureTextEntry
                    revelable
                    autoCapitalize="none"
                    autoComplete={paso === 'entrar' ? 'current-password' : 'new-password'}
                    textContentType={paso === 'entrar' ? 'password' : 'newPassword'}
                    returnKeyType="go"
                    onSubmitEditing={{ entrar, crear, verificar, olvido, restablecer }[paso]}
                    editable={!ocupado}
                    icono="candado"
                    testID="login-password"
                  />
                )}
                {!!mensaje && <Aviso texto={mensaje} tono="info" />}
                {!!error && <Aviso texto={error} />}
                <Boton
                  titulo={{ entrar: 'Entrar', crear: 'Crear cuenta', verificar: 'Activar y entrar', olvido: 'Enviar código', restablecer: 'Guardar y entrar' }[paso]}
                  variante="primario"
                  onPress={{ entrar, crear, verificar, olvido, restablecer }[paso]}
                  cargando={ocupado}
                  disabled={!serverUrl}
                  testID="login-entrar"
                />
                <View style={estilos.enlaces}>
                  {paso === 'entrar' && (
                    <Pulsable onPress={() => (setPaso('olvido'), setError(''))} hitSlop={8}>
                      <Texto v="pie" tono="acento">
                        Olvidé mi contraseña
                      </Texto>
                    </Pulsable>
                  )}
                  {conCodigo && (
                    <Pulsable onPress={reenviar} hitSlop={8} disabled={ocupado}>
                      <Texto v="pie" tono="acento">
                        Enviar otro código
                      </Texto>
                    </Pulsable>
                  )}
                  {paso !== 'entrar' && paso !== 'crear' && (
                    <Pulsable onPress={() => (setPaso('entrar'), setError(''), setMensaje(''), setCodigo(''))} hitSlop={8}>
                      <Texto v="pie" tono="suave">
                        Volver a entrar
                      </Texto>
                    </Pulsable>
                  )}
                </View>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const estilos = StyleSheet.create({
  raiz: { flex: 1 },
  flex: { flex: 1 },
  contenido: { flexGrow: 1, width: '100%', maxWidth: 460, alignSelf: 'center', padding: esp.e5, gap: esp.e5, justifyContent: 'center' },
  cabecera: { gap: esp.e2 },
  logo: { width: 60, height: 60, borderRadius: 18, backgroundColor: colores.acentoFuerte, alignItems: 'center', justifyContent: 'center', marginBottom: esp.e2, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  servidor: { padding: esp.e3 + 2, borderRadius: radio.lg },
  fila: { flexDirection: 'row', alignItems: 'center', gap: esp.e3 },
  form: { gap: esp.e4 },
  enlaces: { flexDirection: 'row', justifyContent: 'center', gap: esp.e5, flexWrap: 'wrap' },
});
