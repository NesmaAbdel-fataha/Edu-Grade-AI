export class LLMError extends Error {
  constructor(code, message, status = 500, details = null) {
    super(message);
    this.name = 'LLMError';
    this.code = code;
    this.status = status;
    this.details = details;
  }

  static async fromHttpResponse(response) {
    let responseBody = '';
    let parsedJson = null;
    try {
      responseBody = await response.text();
      parsedJson = JSON.parse(responseBody);
    } catch {
      // Body is not JSON or cannot be read
    }

    const status = response.status;
    const remoteMessage = parsedJson?.error?.message || '';
    // Retries are already spent here; the message must not imply a single attempt.
    const attempts = Number(response.retryAttempts) > 1 ? Number(response.retryAttempts) : 1;
    const after = attempts > 1 ? ` after ${attempts} attempts` : '';

    if (status === 400) {
      const isModelIssue = /model|not found/i.test(remoteMessage);
      return new LLMError(
        isModelIssue ? 'INVALID_MODEL' : 'BAD_REQUEST',
        isModelIssue
          ? 'Configured LLM model is invalid or unavailable.'
          : 'LLM provider rejected request as invalid (HTTP 400).',
        400
      );
    }

    if (status === 401 || status === 403) {
      return new LLMError(
        'AUTHENTICATION_ERROR',
        'LLM provider authentication failed. Verify API key configuration.',
        401
      );
    }

    if (status === 429) {
      return new LLMError(
        'RATE_LIMIT_EXCEEDED',
        `LLM provider rate limit or quota exceeded (free-tier limits may apply)${after}.`,
        429
      );
    }

    if (status >= 500) {
      return new LLMError(
        'PROVIDER_UNAVAILABLE',
        `LLM provider service temporarily unavailable (upstream status ${status})${after}.`,
        502
      );
    }

    return new LLMError(
      'PROVIDER_FAILURE',
      `LLM provider request failed with HTTP status ${status}.`,
      status
    );
  }

  static normalize(error, timeoutMs = 30000) {
    if (error instanceof LLMError) {
      return error;
    }

    const message = error?.message || String(error);
    const name = error?.name || '';

    if (name === 'AbortError' || message.includes('aborted') || message.includes('timeout')) {
      return new LLMError(
        'PROVIDER_TIMEOUT',
        `LLM provider request timed out after ${timeoutMs}ms.`,
        504
      );
    }

    if (
      message.includes('fetch failed') ||
      message.includes('ECONNREFUSED') ||
      message.includes('ENOTFOUND') ||
      message.includes('EAI_AGAIN')
    ) {
      return new LLMError(
        'NETWORK_ERROR',
        'Network connection to LLM provider failed or could not be established.',
        502
      );
    }

    return new LLMError(
      error?.code || 'PROVIDER_FAILURE',
      message || 'LLM provider evaluation failed.',
      500
    );
  }
}

export default LLMError;
