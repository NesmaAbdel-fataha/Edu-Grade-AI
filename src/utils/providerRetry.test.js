import test from 'node:test';
import assert from 'node:assert/strict';
import { backoffDelay, fetchWithRetry, isRetryableFetchError } from './providerRetry.js';

function response(status, body = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function recorder(...responses) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url, init });
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  return { impl, calls };
}

test('retries a 503 and returns the successful response', async () => {
  const { impl, calls } = recorder(response(503), response(200, { ok: true }));
  const delays = [];
  const result = await fetchWithRetry(impl, 'https://example.test', {}, {
    attempts: 3,
    baseDelayMs: 600,
    sleepImpl: async (ms) => delays.push(ms),
  });

  assert.equal(result.status, 200);
  assert.equal(calls.length, 2);
  assert.deepEqual(delays, [600]);
  assert.equal(result.retryAttempts, 2);
});

test('backs off exponentially across several 429s', async () => {
  const { impl, calls } = recorder(response(429), response(429), response(200));
  const delays = [];
  const result = await fetchWithRetry(impl, 'https://example.test', {}, {
    attempts: 4,
    baseDelayMs: 500,
    sleepImpl: async (ms) => delays.push(ms),
  });

  assert.equal(result.status, 200);
  assert.equal(calls.length, 3);
  assert.deepEqual(delays, [500, 1000]);
});

test('does not retry a client error', async () => {
  const { impl, calls } = recorder(response(400));
  const result = await fetchWithRetry(impl, 'https://example.test', {}, {
    sleepImpl: async () => { throw new Error('must not sleep'); },
  });

  assert.equal(result.status, 400);
  assert.equal(calls.length, 1);
});

test('returns the last failing response once attempts are exhausted', async () => {
  const { impl, calls } = recorder(response(503), response(503), response(503));
  const result = await fetchWithRetry(impl, 'https://example.test', {}, {
    attempts: 3,
    baseDelayMs: 1,
    sleepImpl: async () => {},
  });

  assert.equal(result.status, 503);
  assert.equal(calls.length, 3);
  assert.equal(result.retryAttempts, 3);
});

test('retries a transient network failure', async () => {
  const { impl, calls } = recorder(new Error('fetch failed'), response(200));
  const result = await fetchWithRetry(impl, 'https://example.test', {}, {
    attempts: 2,
    baseDelayMs: 1,
    sleepImpl: async () => {},
  });

  assert.equal(result.status, 200);
  assert.equal(calls.length, 2);
});

test('never retries an aborted request', async () => {
  const abort = new Error('The operation was aborted');
  abort.name = 'AbortError';
  const { impl, calls } = recorder(abort);
  await assert.rejects(
    fetchWithRetry(impl, 'https://example.test', {}, { attempts: 3, sleepImpl: async () => {} }),
    /aborted/
  );
  assert.equal(calls.length, 1);
});

test('stops retrying once the time budget is spent', async () => {
  const { impl, calls } = recorder(response(503), response(503));
  let clock = 0;
  const result = await fetchWithRetry(impl, 'https://example.test', {}, {
    attempts: 5,
    budgetMs: 1000,
    baseDelayMs: 1,
    now: () => { clock += 900; return clock; },
    sleepImpl: async () => {},
  });

  assert.equal(result.status, 503);
  assert.equal(calls.length, 2);
});

test('backoff stays inside the cap', () => {
  assert.equal(backoffDelay(1, 500, 4000), 500);
  assert.equal(backoffDelay(2, 500, 4000), 1000);
  assert.equal(backoffDelay(6, 500, 4000), 4000);
});

test('only transient failures are retryable at the network layer', () => {
  assert.equal(isRetryableFetchError(new Error('fetch failed')), true);
  assert.equal(isRetryableFetchError(new Error('connect ECONNRESET 1.2.3.4:443')), true);
  assert.equal(isRetryableFetchError(new Error('bad request')), false);
  const abort = new Error('aborted');
  abort.name = 'AbortError';
  assert.equal(isRetryableFetchError(abort), false);
});
