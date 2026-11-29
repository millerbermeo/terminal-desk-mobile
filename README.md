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
| `EXPO_PUBLIC_API_URL` | URL de terminal-desk-api (en teléfono físico: IP LAN, no localhost) |
| `EXPO_PUBLIC_API_TIMEOUT_MS` | timeout HTTP |

Todo `EXPO_PUBLIC_*` queda en el bundle: nunca poner secretos.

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
  services/api/ cliente HTTP (axios)
  stores/       estado global (zustand)
  lib/          query client, secure storage
  config/       entorno
  constants/    tema, colores, espaciado
  hooks/        hooks compartidos
  types/        tipos compartidos
  utils/        funciones puras
```
