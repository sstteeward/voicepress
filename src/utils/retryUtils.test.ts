import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatGeminiErrorResponse,
  isRetryableGeminiError,
  withRetry,
} from './retryUtils';

test('isRetryableGeminiError detects transient 503/429 and high-demand errors', () => {
  assert.equal(
    isRetryableGeminiError(
      new Error('503 gemini-helium is currently experiencing high demand.')
    ),
    true
  );
  assert.equal(isRetryableGeminiError({ status: 429, message: 'Rate limited' }), true);
  assert.equal(isRetryableGeminiError({ status: 504, message: 'Timeout' }), true);
  assert.equal(isRetryableGeminiError({ status: 400, message: 'Bad request' }), false);
  assert.equal(isRetryableGeminiError(new Error('API_KEY_INVALID')), false);
});

test('withRetry retries transient errors with backoff and resolves on recovery', async () => {
  const delays: number[] = [];
  let calls = 0;
  const result = await withRetry(
    async () => {
      calls += 1;
      if (calls < 3) {
        throw new Error('503 gemini-helium is currently experiencing high demand.');
      }
      return 'ok';
    },
    {
      maxRetries: 2,
      baseDelayMs: 100,
      sleep: async (ms) => {
        delays.push(ms);
      },
    }
  );
  assert.equal(result, 'ok');
  assert.equal(calls, 3);
  assert.deepEqual(delays, [100, 200]);
});

test('withRetry does not retry non-retryable errors', async () => {
  let calls = 0;
  await assert.rejects(
    () =>
      withRetry(
        async () => {
          calls += 1;
          throw { status: 403, message: 'PERMISSION_DENIED' };
        },
        {
          maxRetries: 2,
          sleep: async () => {},
        }
      ),
    () => true
  );
  assert.equal(calls, 1);
});

test('formatGeminiErrorResponse sanitizes raw 503 prefixes and model names', () => {
  const formatted = formatGeminiErrorResponse(
    new Error('503 gemini-helium is currently experiencing high demand, spikes in demand are usually temporary. Please try again later.'),
    true,
    'script'
  );
  assert.equal(formatted.status, 503);
  assert.equal(
    formatted.message,
    'Script conversion is temporarily busy due to high demand. Please wait a few seconds and try again.'
  );
  assert.equal(formatted.message.includes('503'), false);
  assert.equal(formatted.message.includes('gemini-helium'), false);

  const missingKey = formatGeminiErrorResponse(new Error('anything'), false, 'audio');
  assert.equal(missingKey.status, 503);
  assert.match(missingKey.message, /GEMINI_API_KEY/);

  const generic = formatGeminiErrorResponse(
    new Error('500 gemini-helium unexpected hiccup'),
    true,
    'script'
  );
  assert.equal(generic.status, 500);
  assert.equal(generic.message.includes('500'), false);
  assert.equal(generic.message.includes('gemini-helium'), false);
});
