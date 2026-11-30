import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Aviso, Boton, Campo, colores, esp, haptica, Icono, Pantalla, radio, Tarjeta, Texto } from '@/diseno';

import { clienteRemoto } from '../cliente';

/** Vincular un escritorio: escanear el QR que muestra Odesk Code (o pegar el código). */
export function VincularScreen() {
  const [permiso, pedirPermiso] = useCameraPermissions();
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const usado = useRef(false);
  const camara = Platform.OS !== 'web';

  const vincular = async (texto: string) => {
    if (ocupado || !texto.trim()) return;
    setOcupado(true);
    setError('');
    try {
      const { equipoId } = await clienteRemoto.vincular(texto);
      haptica.exito();
      router.replace({ pathname: '/equipo/[id]', params: { id: equipoId } });
    } catch (e) {
      haptica.error();
      usado.current = false;
      setError(e instanceof Error ? e.message : 'No se pudo vincular.');
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Pantalla titulo="Vincular equipo" subtitulo="Controla tu PC desde aquí: misma cuenta y mismo servidor en los dos.">
      <Tarjeta>
        {[
          ['1', 'En el PC abre Odesk Code → Ajustes → «Control desde el celular».'],
          ['2', 'Activa el control y pulsa «Mostrar código QR».'],
          ['3', 'Escanéalo aquí. El código caduca a los 5 minutos y sirve una vez.'],
        ].map(([n, t]) => (
          <View key={n} style={estilos.paso}>
            <View style={estilos.numero}>
              <Texto v="nota" peso="seminegrita" tono="claro">
                {n}
              </Texto>
            </View>
            <Texto v="pie" tono="suave" style={estilos.flex}>
              {t}
            </Texto>
          </View>
        ))}
      </Tarjeta>

      {camara &&
        (permiso?.granted ? (
          <View style={estilos.camara}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => {
                if (usado.current) return;
                usado.current = true;
                void vincular(data);
              }}
            />
            <View style={estilos.marco} pointerEvents="none" />
          </View>
        ) : (
          <Tarjeta style={estilos.sinCamara}>
            <Icono nombre="camara" tam={28} color={colores.acento} />
            <Texto v="pie" tono="suave" centro>
              Para escanear el código hace falta la cámara.
            </Texto>
            <Boton titulo="Permitir la cámara" variante="primario" onPress={() => void pedirPermiso()} />
          </Tarjeta>
        ))}

      <Campo
        etiqueta={camara ? 'O pega el código' : 'Código de vinculación'}
        value={codigo}
        onChangeText={setCodigo}
        placeholder="odesk://vincular?…"
        autoCapitalize="none"
        autoCorrect={false}
        multiline
        mono
        style={{ minHeight: 84 }}
        testID="codigo-vinculacion"
      />
      {!!error && <Aviso texto={error} />}
      <Boton titulo="Vincular" variante="primario" onPress={() => void vincular(codigo)} cargando={ocupado} disabled={!codigo.trim()} testID="vincular" />
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  flex: { flex: 1 },
  paso: { flexDirection: 'row', gap: esp.e3, alignItems: 'flex-start' },
  numero: { width: 22, height: 22, borderRadius: 11, backgroundColor: colores.acentoSuave, alignItems: 'center', justifyContent: 'center' },
  camara: { width: '100%', aspectRatio: 1, borderRadius: radio.xl, overflow: 'hidden', backgroundColor: '#000', borderWidth: StyleSheet.hairlineWidth, borderColor: colores.bordeFuerte },
  marco: { ...StyleSheet.absoluteFill, margin: '18%', borderRadius: radio.lg, borderWidth: 2, borderColor: 'rgba(199,203,255,0.7)' },
  sinCamara: { alignItems: 'center', gap: esp.e3, paddingVertical: esp.e5 },
});
