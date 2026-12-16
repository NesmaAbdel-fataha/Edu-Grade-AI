import LLMProvider from './LLMProvider.js';
import PromptBuilder from './PromptBuilder.js';
import LLMOutputValidator from './LLMOutputValidator.js';
import LLMError from './LLMError.js';
import env from '../../config/environment.js';
import { fetchWithRetry } from '../../utils/providerRetry.js';

function sanitizeSchemaForGemini(schema) {
  if (!schema || typeof schema !== 'object') {
    return schema;
  }
  if (Array.isArray(schema)) {
    return schema.map(sanitizeSchemaForGemini);
  }
  const result = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === 'additionalProperties') {
      continue;
    }
    result[key] = sanitizeSchemaForGemini(value);
  }
  return result;
}

export class GeminiLLMProvider extends LLMProvider {
  constructor(options = {}) {
    super();
    this.name = options.name || 'gemini';
    this.model = options.model || env.LLM_MODEL || 'gemini-1.5-flash';
    this.apiKey = options.apiKey !== undefined ? options.apiKey : env.LLM_API_KEY;
    this.baseURL = (options.baseURL || env.LLM_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs || env.LLM_TIMEOUT_MS || 30000;
    this.retryAttempts = options.retryAttempts ?? 3;
    this.retryBaseDelayMs = options.retryBaseDelayMs ?? 800;
  }

  async evaluateQuestion(input) {
    if (!this.apiKey) {
      throw new LLMError(
        'AUTHENTICATION_ERROR',
        'LLM API key is not configured for GeminiLLMProvider.',
        401
      );
    }

    const { systemPrompt, userPrompt } = PromptBuilder.build(input);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    const endpoint = `${this.baseURL}/models/${encodeURIComponent(this.model)}:generateContent`;

    const payload = {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
        responseSchema: sanitizeSchemaForGemini(LLMOutputValidator.getJsonSchema(input.maximumMarks)),
      },
    };

    try {
      const response = await fetchWithRetry(fetch, endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      }, { attempts: this.retryAttempts, baseDelayMs: this.retryBaseDelayMs });

      if (!response.ok) {
        throw await LLMError.fromHttpResponse(response);
      }

      const data = await response.json();
      const candidate = data?.candidates?.[0];
      if (!candidate) {
        throw new LLMError('MALFORMED_RESPONSE', 'Gemini provider returned no response candidates.');
      }

      if (candidate.finishReason === 'SAFETY') {
        throw new LLMError('CONTENT_FILTER', 'Gemini evaluation blocked due to safety content filters.');
      }

      const content = candidate.content?.parts?.[0]?.text;
      if (!content) {
        throw new LLMError('MALFORMED_RESPONSE', 'Gemini candidate contains no text parts.');
      }

      return LLMOutputValidator.validate(content, input.maximumMarks);
    } catch (error) {
      throw LLMError.normalize(error, this.timeoutMs);
    } finally {
      clearTimeout(timer);
    }
  }

  // Generic JSON completion for prompts that are not question evaluations, such as
  // reading a student's answers out of one OCR extraction.
  async complete({ systemPrompt = '', userPrompt = '', responseSchema = null, temperature = 0 } = {}) {
    if (!this.apiKey) {
      throw new LLMError(
        'AUTHENTICATION_ERROR',
        'LLM API key is not configured for GeminiLLMProvider.',
        401
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const endpoint = `${this.baseURL}/models/${encodeURIComponent(this.model)}:generateContent`;

    const payload = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature,
        responseMimeType: 'application/json',
        ...(responseSchema && { responseSchema: sanitizeSchemaForGemini(responseSchema) }),
      },
    };

    try {
      const response = await fetchWithRetry(fetch, endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      }, { attempts: this.retryAttempts, baseDelayMs: this.retryBaseDelayMs });

      if (!response.ok) {
        throw await LLMError.fromHttpResponse(response);
      }

      const data = await response.json();
      const candidate = data?.candidates?.[0];
      if (!candidate) {
        throw new LLMError('MALFORMED_RESPONSE', 'Gemini provider returned no response candidates.');
      }

      if (candidate.finishReason === 'SAFETY') {
        throw new LLMError('CONTENT_FILTER', 'Gemini request was blocked by safety content filters.');
      }

      const content = candidate.content?.parts?.map((part) => part.text || '').join('') || '';
      if (!content) {
        throw new LLMError('MALFORMED_RESPONSE', 'Gemini candidate contains no text parts.');
      }

      return LLMOutputValidator.parse(content);
    } catch (error) {
      throw LLMError.normalize(error, this.timeoutMs);
    } finally {
      clearTimeout(timer);
    }
  }
}

export default GeminiLLMProvider;
