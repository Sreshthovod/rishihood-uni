import { ZodError, ZodType } from 'zod';

export interface ApiRequest {
  method: string;
  headers: Record<string, string | undefined>;
  query: Record<string, string | undefined>;
  body: unknown;
}

export interface ApiResponse {
  status: number;
  body: unknown;
}

/** One error shape for every endpoint: { error: { code, message, details? } }. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
  }
}

export const ok = (body: unknown, status = 200): ApiResponse => ({ status, body });

export function requireMethod(req: ApiRequest, ...allowed: string[]): void {
  if (!allowed.includes(req.method)) {
    throw new ApiError(405, 'method_not_allowed', `Use ${allowed.join(' or ')}`);
  }
}

export function parse<T>(schema: ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw validationError(result.error);
  return result.data;
}

function validationError(e: ZodError): ApiError {
  return new ApiError(400, 'validation_failed', 'The request is not valid', e.issues.map(i => ({ path: i.path.join('.'), message: i.message })));
}

/** Converts thrown errors into responses. Unexpected errors are logged but never leaked to the client. */
export async function withErrors(run: () => Promise<ApiResponse>): Promise<ApiResponse> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof ApiError) {
      return { status: e.status, body: { error: { code: e.code, message: e.message, ...(e.details ? { details: e.details } : {}) } } };
    }
    console.error('Unhandled API error:', e);
    return { status: 500, body: { error: { code: 'internal_error', message: 'Something went wrong on the server' } } };
  }
}
