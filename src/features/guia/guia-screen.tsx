import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Campo, colores, esp, Fila, Grupo, Pantalla, Seccion, Tarjeta, Texto, type NombreIcono } from '@/diseno';
import { buscar, CATEGORIAS, SECCIONES } from '@/escritorio/guia';

/** «Guía de la app» del escritorio: qué trae Odesk Code, para qué sirve cada herramienta y cómo se usa (mismo contenido). */
export function GuiaScreen() {
  const [texto, setTexto] = useState('');
  const lista = useMemo(() => (texto.trim() ? buscar(texto) : SECCIONES), [texto]);
  return (
    <Pantalla titulo="Guía de la app" subtitulo="Qué trae Odesk Code y cómo se usa">
      <Campo icono="buscar" placeholder="Buscar en la guía" value={texto} onChangeText={setTexto} autoCorrect={false} />
      {CATEGORIAS.map((c) => {
        const secs = lista.filter((s) => s.categoria === c);
        if (!secs.length) return null;
        return (
          <Seccion key={c} titulo={c}>
            <Grupo>
              {secs.map((s) => (
                <Fila key={s.id} icono={s.icono as NombreIcono} titulo={s.titulo} detalle={s.gancho} ir alPulsar={() => router.push({ pathname: '/guia-seccion', params: { seccion: s.id } })} />
              ))}
            </Grupo>
          </Seccion>
        );
      })}
    </Pantalla>
  );
}

/** Una sección de la guía: qué es, dónde está, para qué sirve, cómo se usa, detalles, atajos y límites. */
export function GuiaSeccionScreen() {
  const { seccion } = useLocalSearchParams<{ seccion: string }>();
  const s = SECCIONES.find((x) => x.id === seccion);
  if (!s) return <Pantalla titulo="Guía">{null}</Pantalla>;
  return (
    <Pantalla titulo={s.titulo} subtitulo={s.categoria}>
      <Texto tono="suave">{s.resumen}</Texto>
      {!!s.donde && (
        <Tarjeta tono="acento">
          <Texto v="pie">
            <Texto v="pie" peso="seminegrita">
              Dónde:{' '}
            </Texto>
            {s.donde}
          </Texto>
        </Tarjeta>
      )}
      <Seccion titulo="Para qué sirve">
        <Tarjeta>
          {s.paraQue.map((x, i) => (
            <Texto key={i} v="pie">
              • {x}
            </Texto>
          ))}
        </Tarjeta>
      </Seccion>
      <Seccion titulo="Cómo se usa">
        <Tarjeta>
          {s.pasos.map((p, i) => (
            <View key={i} style={{ gap: 2, marginBottom: esp.e2 }}>
              {/* el título ya trae su número cuando el orden importa («1. Elegir proveedor»), como en el escritorio */}
              <Texto v="pie" peso="seminegrita">
                {p.titulo}
              </Texto>
              <Texto v="pie" tono="suave">
                {p.texto}
              </Texto>
            </View>
          ))}
        </Tarjeta>
      </Seccion>
      {(s.bloques ?? []).map((b) => (
        <Seccion key={b.titulo} titulo={b.titulo}>
          <Tarjeta>
            {b.items.map((x, i) => (
              <Texto key={i} v="pie" tono="suave">
                • {x}
              </Texto>
            ))}
          </Tarjeta>
        </Seccion>
      ))}
      {!!s.atajos?.length && (
        <Seccion titulo="Atajos (en el PC)">
          <Grupo>
            {s.atajos.map((a) => (
              <Fila key={a.tecla} titulo={a.que} valor={a.tecla} />
            ))}
          </Grupo>
        </Seccion>
      )}
      {!!s.limites?.length && (
        <Seccion titulo="Qué no hace (a propósito)">
          <Tarjeta>
            {s.limites.map((x, i) => (
              <Texto key={i} v="pie" color={colores.textoSuave}>
                • {x}
              </Texto>
            ))}
          </Tarjeta>
        </Seccion>
      )}
      {!!s.relacionadas?.length && (
        <Seccion titulo="Relacionadas">
          <Grupo>
            {s.relacionadas
              .map((r) => SECCIONES.find((x) => x.id === r))
              .filter((x) => !!x)
              .map((x) => (
                <Fila key={x!.id} icono={x!.icono as NombreIcono} titulo={x!.titulo} ir alPulsar={() => router.push({ pathname: '/guia-seccion', params: { seccion: x!.id } })} />
              ))}
          </Grupo>
        </Seccion>
      )}
    </Pantalla>
  );
}
