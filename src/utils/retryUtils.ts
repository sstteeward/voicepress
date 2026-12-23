export function extractErrorStatus(err: unknown): number {
  if (
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    typeof (err as { status: unknown }).status === 'number'
  ) {
    return (err as { status: number }).status;
  }
  const raw = err instanceof Error ? err.message : String(err);
  const match = raw.match(/^\s*(429|500|502|503|504)\b/);
  return match ? Number(match[1]) : 0;
}

export function isRetryableGeminiError(err: unknown): boolean {
  const status = extractErrorStatus(err);
  if (status === 429 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const raw = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    raw.includes('high demand') ||
    raw.includes('temporarily unavailable') ||
    raw.includes('unavailable') ||
    raw.includes('overloaded') ||
    raw.includes('try again later') ||
    raw.includes('deadline_exceeded')
  );
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

export async function withRetry<T>(
  operation: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const maxRetries = options.maxRetries ?? 2;
  const baseDelayMs = options.baseDelayMs ?? 600;
  const sleep = options.sleep ?? defaultSleep;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (attempt >= maxRetries || !isRetryableGeminiError(err)) {
        throw err;
      }
      const delayMs = baseDelayMs * Math.pow(2, attempt);
      await sleep(delayMs);
    }
  }
  throw lastError;
}

export function formatGeminiErrorResponse(
  err: unknown,
  hasApiKey: boolean,
  context: 'script' | 'audio' | 'transcribe' = 'audio'
): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  const statusMatch = extractErrorStatus(err);

  if (!hasApiKey) {
    return {
      status: 503,
      message:
<<<<<<< HEAD
        'Set GEMINI_API_KEY in .env.local or your server secrets, then restart the server.',
=======
        'GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to use this feature.',
>>>>>>> 7865b27fe90f3c6f2dee93b3814b2e6bd43ce730
    };
  }

  if (
    raw.includes('API_KEY_INVALID') ||
    raw.includes('PERMISSION_DENIED') ||
    statusMatch === 403
  ) {
    return {
      status: 403,
      message:
        'Gemini API key was rejected or lacks permission. Please verify your key in Settings > Secrets.',
    };
  }

  if (raw.includes('RESOURCE_EXHAUSTED') || statusMatch === 429) {
    return {
      status: 429,
      message:
        'The service is temporarily rate-limited. Please wait a moment and try again.',
    };
  }

  if (
    statusMatch === 503 ||
    statusMatch === 504 ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('unavailable') ||
    lower.includes('deadline_exceeded')
  ) {
    const label =
      context === 'script'
        ? 'Script conversion'
        : context === 'transcribe'
        ? 'Audio transcription'
        : 'Speech generation';
    return {
      status: 503,
      message: `${label} is temporarily busy due to high demand. Please wait a few seconds and try again.`,
    };
  }

  if (raw.includes('NOT_FOUND') || statusMatch === 404) {
    return {
      status: 502,
      message: 'The requested AI model is currently unavailable. Please try again later.',
    };
  }

  if (raw.includes('JSON') || err instanceof SyntaxError) {
    return {
      status: 502,
      message: 'The script response could not be formatted cleanly. Please try again.',
    };
  }

  const sanitized = raw
    .replace(/^\s*\d{3}\s+/g, '')
    .replace(/gemini-[a-z0-9.-]+/gi, 'the service')
    .trim();

  return {
    status: statusMatch >= 400 && statusMatch < 600 ? statusMatch : 500,
    message:
      sanitized && sanitized.length <= 220
        ? sanitized
        : 'Something went wrong while contacting the service. Please try again.',
  };
}
