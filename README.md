# terminal-desk-mobile (Odesk)

App móvil de Odesk. Expo SDK 58 + React Native 0.88 + TypeScript + Expo Router.

## Uso

```bash
pnpm install
pnpm start      # Metro en http://localhost:8083
pnpm android    # / pnpm ios / pnpm web
pnpm typecheck && pnpm lint
```

## Variables de entorno

Copiar `.env.example` a `.env`. Se validan con zod en `src/config/env.ts`.

| Variable | Uso |
|---|---|
| `EXPO_PUBLIC_APP_ENV` | development / staging / production |
| `EXPO_PUBLIC_API_URL_LOCAL` | API local. Teléfono físico: IP LAN del PC; emulador Android: `http://10.0.2.2:3000` |
| `EXPO_PUBLIC_API_URL_PRODUCTION` | API de producción (https). Vacío = opción deshabilitada |
| `EXPO_PUBLIC_DEFAULT_SERVER` | servidor inicial: `local` o `production` |
| `EXPO_PUBLIC_API_TIMEOUT_MS` | timeout HTTP |

Todo `EXPO_PUBLIC_*` queda en el bundle: nunca poner secretos.

## Autenticación

- Login contra `POST /auth/login` de terminal-desk-api (mismas reglas que `CredencialesDto`).
- En el login se elige el servidor: **Local**, **Producción** u **Otra URL**. Se prueba la conexión antes de guardarlo.
- Solo se envían credenciales por https o por http dentro de la red local (localhost, 10.0.2.2, IPs privadas, `*.local`).
- Sesión persistente en Keychain/Keystore (`expo-secure-store`). Al abrir, se valida con `GET /auth/me`:
  401 cierra la sesión; sin red se mantiene.
- La sesión pertenece a un servidor: si se cambia de servidor, se descarta.
- Cada petición manda las cabeceras `x-odesk-*` (id, nombre, plataforma, versión) como la app de escritorio,
  para aparecer en «Dispositivos conectados».
- Rutas protegidas con `Stack.Protected`: `(auth)/login` sin sesión, `(app)/` con sesión.

Para que un teléfono alcance la API local, arráncala con `HOST=0.0.0.0` (por defecto escucha solo en 127.0.0.1).

## Diseño (solo modo oscuro)

La misma dirección visual que el escritorio (`terminal-desk/docs/diseno.md`, skill `apple-design`): índigo de marca, materiales con
peso según la jerarquía, respuesta al apoyar el dedo, muelles críticamente amortiguados y háptica solo en momentos con sentido.

- `src/diseno/tokens.ts`: **única fuente** de color, tipografía, espacio, forma y movimiento (copiada de `tokens.css` y adaptada a
  pantallas táctiles: objetivos de 44 pt, letra algo mayor). Ninguna pantalla define colores ni radios sueltos.
- `src/diseno/fuentes.ts`: Inter y JetBrains Mono (las del escritorio), un peso = una familia (Android no deriva pesos).
- `src/diseno/iconos.tsx`: los iconos SVG del escritorio (`Iconos.tsx` y `chat/Iconos.tsx`) con `react-native-svg`.
- `src/diseno/base.tsx` (Texto, Pulsable, Boton, BotonIcono, Campo), `superficies.tsx` (Tarjeta, Seccion, Grupo, Fila, Chip,
  Insignia, Punto, Segmentado, Pildoras, Interruptor, Aviso, Vacio, Cargando, Esqueletos, Progreso), `hoja.tsx` (hoja con arrastre
  1:1, goma y proyección del impulso; menú de acciones; diálogo), `pantalla.tsx` (título grande que pasa a la barra al desplazar, con
  el material entrando a la vez), `pestanas.tsx` (barra de pestañas) y `graficos.tsx` (anillo, barras).
- Respeta «reducir movimiento» (sin escalas ni muelles) y el tamaño de letra del sistema (hasta 1,35×).

## Contratos con el escritorio

`src/escritorio/`: copias exactas de `terminal-desk/src/shared/*` (tipos y lógica pura de tareas, git, chat, cliente API, GitHub,
historial, equipos, arranque…) y del contenido de la Guía. Ver `src/escritorio/LEEME.md`.

## Librerías base

- **@tanstack/react-query**: estado de servidor, caché (`src/lib/query-client.ts`)
- **axios**: cliente HTTP con token y manejo de 401 (`src/services/api/client.ts`)
- **zustand**: estado global (`src/stores/`)
- **zod** + **react-hook-form** + **@hookform/resolvers**: formularios y validación
- **expo-secure-store**: tokens (`src/lib/secure-storage.ts`)
- **@react-native-async-storage/async-storage**: datos no sensibles
- **expo-haptics**: feedback háptico

## Estructura

```
src/
  app/          rutas (Expo Router), solo reexportan pantallas. (app)/equipo/[id]/(pestanas): las 5 pestañas de un PC
  diseno/       sistema de diseño (tokens, fuentes, iconos, primitivas, hoja, pantalla, pestañas, gráficos)
  escritorio/   copias de los contratos de terminal-desk/src/shared (no editar aquí)
  features/
    auth/       acceso (entrar, crear cuenta, verificar, olvido) y API de cuenta
    cuenta/     panel de cuenta (contraseña, dispositivos, cerrar sesión, bóveda de cada PC)
    chat/       chat entre cuentas (lista, conversación, contactos, adjuntos, eventos en vivo)
    guia/       guía de la app y atajos (contenido del escritorio)
    remoto/     control del PC: cliente, módulos, pantallas de cada módulo, componentes
    server/     elección de servidor
  services/api/ cliente HTTP (axios) y errores
  stores/       estado global (zustand)
  lib/          query client, almacenamiento, dispositivo, polyfills
  config/       entorno
```

## Control remoto de Odesk Code

La app sirve para manejar un PC con Odesk Code abierto (ver `terminal-desk/docs/control-remoto.md`):

1. En el PC: Ajustes → **Control desde el celular** → activar → «Mostrar código QR».
2. En la app: **Vincular equipo** → escanear (o pegar el código). Misma cuenta y mismo servidor en los dos.
3. La app abre ese PC (y vuelve a él la próxima vez). Lo que borra, publica o desbloquea pide la **contraseña del usuario del PC**.

Cada PC tiene las mismas secciones que la barra lateral del escritorio, ordenadas para el pulgar:

- **Inicio**: lo que pide atención, terminales/servicios/tareas/cambios, el Asistente trabajando, tareas, cambios por proyecto,
  actividad de commits, consumo de IA y proyectos por grupo.
- **Asistente**: conversaciones (buscar, por proyecto, más caras primero, nueva con contexto, borrar) y el chat completo: modelo,
  autonomía, esfuerzo y flujo en un chip; adjuntos; comandos «/»; «Preguntar ahora»; detener; aprobar con la contraseña; deshacer;
  editar y reenviar; exportar; ejecutar bloques de shell en la terminal del proyecto.
- **Proyectos**: grupos (local o de la cuenta), proyectos (detalle con Asistente · Terminal · Archivos y todos sus módulos), agregar
  carpetas con sugerencias de ruta, clonar o enlazar los que faltan, configurar (renombrar, mover, cambiar carpeta, quitar).
- **Chat** entre cuentas: conversaciones, contactos y solicitudes, mensajes con acuses, respuestas, reacciones, editar, borrar,
  fotos, archivos y notas de voz grabadas en el celular, cifrado de extremo a extremo (frase de seguridad, número de seguridad).
  Las llamadas se contestan en el PC.
- **Más**: Servicios, Terminales, Tareas (tablero y detalle completo), Versiones (cambios, historial, ramas y fusión, stash,
  etiquetas, remotos, GitHub del proyecto, mis equipos, historial local), Archivos (explorador y editor), Cliente API, Navegador
  (el integrado del PC con captura en vivo), Todas las herramientas; Memoria, Tareas programadas, Comandos «/», Permisos,
  Credenciales de prueba, Ramas aisladas, Trazas, Evals, Consumo; GitHub, Control desde el celular, Agentes y skills, Proveedores de
  IA (cuentas de Claude, CLIs, MCP, otros asistentes, Chrome), Configurar proyectos, Guía y Atajos; Cuenta.

Datos: `src/features/remoto/modulos.ts` (`operar`, `useModulo`, `useOperar`, `bajar`), `herramientas.ts` (herramientas y el modal
de contraseña común), `cliente.ts` (WebSocket `/remoto/ws`, sobres cifrados, eventos). `cripto.ts`, `turnos.ts` y `protocolo.ts` son
copia exacta de `terminal-desk/src/shared/remoto-cripto.ts`, `remoto-turnos.ts` y `remoto.ts`: no los edites por separado.

Push: `expo-notifications` con un proyecto EAS (`extra.eas.projectId`); en web y sin build nativo no hay avisos.
