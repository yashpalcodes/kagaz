/** An error that is safe to show to the caller. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: string[],
  ) {
    super(message);
  }
}

export interface ErrorBody {
  error: { code: string; message: string; details?: string[] };
}

export function errorBody(code: string, message: string, details?: string[]): ErrorBody {
  return { error: { code, message, ...(details && details.length > 0 ? { details } : {}) } };
}
