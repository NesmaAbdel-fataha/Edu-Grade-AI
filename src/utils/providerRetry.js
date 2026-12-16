// Upstream model providers return 429 and 5xx for transient overload. One retry loop
// here keeps that out of the user's face without hiding a real, persistent failure.

export const RETRYABLE_STATUSES = [429, 500, 502, 503, 504];

export function backoffDelay(attempt, baseDelayMs = 600, maxDelayMs = 6000) {
  return Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
}

export function isRetryableFetchError(error) {
  if (!error) return false;
  // A caller-owned AbortController timeout is not retried: the signal is already aborted.
  if (error.name === 'AbortError' || String(error.message || '').includes('aborted')) return false;
  const message = String(error.message || '');
  return (
    message.includes('fetch failed') ||
    message.includes('ECONNRESET') ||
    message.includes('ECONNREFUSED') ||
    message.includes('ETIMEDOUT') ||
    message.includes('EAI_AGAIN')
  );
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Calls fetch, retrying retryable statuses (and transient network errors) with
 * exponential backoff. Returns the last response even when it is still an error, so
 * the caller keeps its own error mapping and its honest message.
 */
export async function fetchWithRetry(fetchImpl, url, init, options = {}) {
  const {
    attempts = 3,
    baseDelayMs = 600,
    maxDelayMs = 6000,
    budgetMs = 45000,
    retryStatuses = RETRYABLE_STATUSES,
    sleepImpl = sleep,
    now = () => Date.now(),
    onRetry = null,
  } = options;

  const startedAt = now();
  let lastResponse = null;
  let lastError = null;
  let attempt = 0;

  while (attempt < attempts) {
    attempt += 1;
    let response;
    try {
      response = await fetchImpl(url, init);
    } catch (error) {
      lastError = error;
      lastResponse = null;
      const canRetry = attempt < attempts && isRetryableFetchError(error) && now() - startedAt < budgetMs;
      if (!canRetry) throw error;
      const delay = backoffDelay(attempt, baseDelayMs, maxDelayMs);
      if (onRetry) onRetry({ attempt, error, delay });
      await sleepImpl(delay);
      continue;
    }

    if (!retryStatuses.includes(response.status)) {
      return withAttempts(response, attempt);
    }

    lastResponse = response;
    lastError = null;
    const canRetry = attempt < attempts && now() - startedAt < budgetMs;
    if (!canRetry) return withAttempts(response, attempt);
    const delay = backoffDelay(attempt, baseDelayMs, maxDelayMs);
    if (onRetry) onRetry({ attempt, status: response.status, delay });
    await sleepImpl(delay);
  }

  if (lastResponse) return withAttempts(lastResponse, attempt);
  throw lastError;
}

function withAttempts(response, attempts) {
  if (response && typeof response === 'object') {
    try {
      Object.defineProperty(response, 'retryAttempts', { value: attempts, enumerable: false, configurable: true });
    } catch {
      // A frozen response object simply does not carry the count.
    }
  }
  return response;
}

export default fetchWithRetry;
