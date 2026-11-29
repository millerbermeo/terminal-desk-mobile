import { isAxiosError } from 'axios';

/** Error con un mensaje apto para mostrar tal cual en la interfaz. */
export class ApiError extends Error {
  constructor(
    message: string,
    /** Código HTTP; `undefined` si no hubo respuesta (sin red, servidor caído, timeout). */
    readonly status?: number,
    /** Código de la API para casos que la interfaz trata aparte (p. ej. `VERIFICACION_PENDIENTE`). */
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Sin respuesta o fallo interno del servidor: lo último que se leyó sigue valiendo. */
  get isConnectionError(): boolean {
    return this.status === undefined || this.status >= 500;
  }
}

type ApiErrorBody = { message?: string | string[]; codigo?: string };

/** Convierte cualquier error de axios en un `ApiError` con mensaje en español. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (!isAxiosError<ApiErrorBody>(error)) {
    return new ApiError(error instanceof Error ? error.message : 'Error desconocido');
  }

  if (!error.response) {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return new ApiError('El servidor tardó demasiado en responder. Inténtalo de nuevo.');
    }
    const url = error.config?.baseURL ?? 'el servidor';
    return new ApiError(`No se pudo conectar con ${url}. Revisa la dirección y que el servidor esté encendido.`);
  }

  const { status, data } = error.response;
  const raw = data?.message;
  const serverMessage = Array.isArray(raw) ? raw.join('. ') : raw;

  if (status === 429) return new ApiError(serverMessage ?? 'Demasiados intentos. Espera un minuto.', status);
  if (status >= 500) return new ApiError('El servidor tuvo un problema. Inténtalo más tarde.', status);
  return new ApiError(serverMessage ?? `Error ${status}`, status, data?.codigo);
}
