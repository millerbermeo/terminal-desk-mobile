/** Tipos compartidos de la app. */
export type Nullable<T> = T | null;

/** Usuario público que devuelve la API (`UsuarioPublico`). */
export type User = { id: string; email: string };

/** Respuesta de login/verify/reset (`Sesion` en la API). */
export type SessionResponse = { token: string; usuario: User };
