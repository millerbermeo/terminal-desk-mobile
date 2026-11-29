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
  app/          rutas (Expo Router). Solo pantallas y layouts, delgadas.
  features/     módulos por dominio (pantalla + componentes propios)
  components/ui componentes reutilizables (Button, ThemedText, ThemedView)
  providers/    providers globales (tema, safe area, gestos)
  features/auth/   login, hooks de sesión
  features/server/ selección de servidor
  services/api/ cliente HTTP (axios) y errores
  stores/       estado global (zustand)
  lib/          query client, secure storage
  config/       entorno
  constants/    tema, colores, espaciado
  hooks/        hooks compartidos
  types/        tipos compartidos
  utils/        funciones puras
```

## Control remoto de Odesk Code

La app sirve para manejar un PC con Odesk Code abierto (ver `terminal-desk/docs/control-remoto.md`):

1. En el PC: Ajustes → **Control desde el celular** → activar → «Mostrar código QR».
2. En la app: **Vincular equipo** → escanear (o pegar el código). Misma cuenta y mismo servidor en los dos.
3. Elegir el equipo → proyecto → conversación, y hablar con su Asistente en vivo. Las aprobaciones piden la **contraseña del usuario del PC**.

Desde la pantalla del equipo se gestiona todo el PC:

- **Asistente**: igual que en el PC: modelo/autonomía/esfuerzo, modo flujo, chat de grupo, adjuntos (fotos, cámara, archivos; se suben por trozos), comandos «/» con autocompletado, «Preguntar ahora», detener, «Deshacer cambios», volver a enviar, copiar, Markdown con bloques de código y botones de acción, y el plan (`TodoWrite`).
- **Proyectos y grupos**, **Servicios** (estado en vivo, arrancar/detener/reiniciar, salida, configurar), **Terminales** (salida cada segundo, comandos y teclas; escribir pide la contraseña y deja 15 min), **Tareas** (tablero), **Git** (estado, diffs, preparar, commit, enviar/traer, ramas, historial) y **Todo**: cualquier herramienta de Odesk con un formulario generado desde su esquema (cuenta, consumo, agentes, historial local, chat, cliente API, GitHub, memoria…).
- Lo que borra, cierra, publica o pone «autónomo» pide la contraseña del PC con un modal común (`herramientas.ts#conContrasena`).

Código en `src/features/remoto/`: `cliente.ts` (WebSocket `/remoto/ws`, sobres cifrados, estado en vivo), `vinculos-store.ts` (identidad X25519 y equipos vinculados en SecureStore), `pantallas/`, `componentes/`. `cripto.ts`, `turnos.ts` y `protocolo.ts` son copia exacta de `terminal-desk/src/shared/remoto-cripto.ts`, `remoto-turnos.ts` y `remoto.ts`: no los edites por separado.

Push: `expo-notifications` con un proyecto EAS (`extra.eas.projectId`); en web y sin build nativo no hay avisos.

