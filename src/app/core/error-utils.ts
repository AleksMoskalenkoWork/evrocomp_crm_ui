export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error) {
    const trimmed = err.message.trim();
    return trimmed.length > 0 ? trimmed : fallback;
  }

  if (isRecord(err)) {
    const message = err['message'];
    if (typeof message === 'string' && message.trim().length > 0) {
      return message.trim();
    }
    const errorText = err['error'];
    if (typeof errorText === 'string' && errorText.trim().length > 0) {
      return errorText.trim();
    }
  }

  return fallback;
}
