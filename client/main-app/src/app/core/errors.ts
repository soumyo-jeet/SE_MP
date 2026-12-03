import { HttpErrorResponse } from '@angular/common/http';

interface ErrorBody {
  error?: unknown;
  message?: unknown;
  errors?: Record<string, unknown>;
}

const SERVER_PREFIXES = ['An unexpected error occurred: ', 'Authentication failed: ', 'Access denied: '];

export const UNREACHABLE_MESSAGE =
  'Can’t reach the help desk server. Check that it is running on http://localhost:8080 and try again.';

export function isNetworkError(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 0;
}

function clean(message: string): string {
  let text = message.trim();
  for (const prefix of SERVER_PREFIXES) {
    if (text.startsWith(prefix)) text = text.slice(prefix.length);
  }
  return text;
}

/** Turns whatever the server (or the network) threw into one readable sentence. */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!(error instanceof HttpErrorResponse)) return fallback;
  if (error.status === 0) return UNREACHABLE_MESSAGE;

  let body: unknown = error.error;
  // Requests that read plain text receive JSON error bodies as a string.
  if (typeof body === 'string' && body.trim().startsWith('{')) {
    try {
      body = JSON.parse(body);
    } catch {
      /* keep the string */
    }
  }
  if (typeof body === 'string' && body.trim() && !body.trim().startsWith('<')) {
    return clean(body);
  }
  if (typeof body === 'object' && body !== null) {
    const data = body as ErrorBody;
    if (data.errors && typeof data.errors === 'object') {
      const first = Object.values(data.errors).find((v) => typeof v === 'string');
      if (typeof first === 'string') return first;
    }
    if (typeof data.error === 'string' && data.error.trim()) return clean(data.error);
    if (typeof data.message === 'string' && data.message.trim()) return clean(data.message);
  }
  if (error.status === 403) return 'You don’t have permission to do that.';
  if (error.status === 404) return 'We couldn’t find that.';
  return fallback;
}

/** Field-level messages from the server's "Validation failed" response. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof HttpErrorResponse) || typeof error.error !== 'object' || error.error === null) {
    return {};
  }
  const errors = (error.error as ErrorBody).errors;
  if (!errors || typeof errors !== 'object') return {};
  return Object.fromEntries(
    Object.entries(errors).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
}
