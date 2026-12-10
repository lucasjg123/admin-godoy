export type ApiError = {
  // Nest manda un texto, o una lista en los 400 del ValidationPipe
  message: string | string[];
  status: number;
};

function isApiError(err: unknown): err is ApiError {
  return (
    typeof err === 'object' &&
    err !== null &&
    'message' in err &&
    'status' in err
  );
}

// Texto legible de cualquier error (ApiError del interceptor, Error o lo que sea)
export function getErrorMessage(err: unknown, porDefecto = 'Error desconocido') {
  if (isApiError(err)) {
    const msg = Array.isArray(err.message) ? err.message.join(', ') : err.message;
    return msg || porDefecto;
  }
  if (err instanceof Error && err.message) return err.message;
  return porDefecto;
}
