import LLMProvider from './LLMProvider.js';
import PromptBuilder from './PromptBuilder.js';
import LLMOutputValidator from './LLMOutputValidator.js';
import LLMError from './LLMError.js';
import env from '../../config/environment.js';
import { fetchWithRetry } from '../../utils/providerRetry.js';

export class OpenAILLMProvider extends LLMProvider {
  constructor(options = {}) {
    super();
    this.name = options.name || 'openai';
    this.model = options.model || env.LLM_MODEL || 'gpt-4o-mini';
    this.apiKey = options.apiKey !== undefined ? options.apiKey : env.LLM_API_KEY;
    this.baseURL = (options.baseURL || env.LLM_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs || env.LLM_TIMEOUT_MS || 30000;
    this.retryAttempts = options.retryAttempts ?? 3;
    this.retryBaseDelayMs = options.retryBaseDelayMs ?? 800;
  }

  async evaluateQuestion(input) {
    if (!this.apiKey) {
      throw new LLMError(
        'AUTHENTICATION_ERROR',
        'LLM API key is not configured for OpenAILLMProvider.',
        401
      );
    }

    const { systemPrompt, userPrompt } = PromptBuilder.build(input);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    const payload = {
      model: this.model,
      temperature: 0.1,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'question_evaluation',
          strict: true,
          schema: LLMOutputValidator.getJsonSchema(input.maximumMarks),
        },
      },
    };

    try {
      const response = await fetchWithRetry(fetch, `${this.baseURL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      }, { attempts: this.retryAttempts, baseDelayMs: this.retryBaseDelayMs });

      if (!response.ok) {
        throw await LLMError.fromHttpResponse(response);
      }

      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      if (!content) {
        throw new LLMError(
          'MALFORMED_RESPONSE',
          'LLM provider returned empty response choices.'
        );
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
        'LLM API key is not configured for OpenAILLMProvider.',
        401
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    const payload = {
      model: this.model,
      temperature,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      ...(responseSchema && {
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'structured_output', strict: true, schema: responseSchema },
        },
      }),
    };

    try {
      const response = await fetchWithRetry(fetch, `${this.baseURL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      }, { attempts: this.retryAttempts, baseDelayMs: this.retryBaseDelayMs });

      if (!response.ok) {
        throw await LLMError.fromHttpResponse(response);
      }

      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      if (!content) {
        throw new LLMError(
          'MALFORMED_RESPONSE',
          'LLM provider returned empty response choices.'
        );
      }

      return LLMOutputValidator.parse(content);
    } catch (error) {
      throw LLMError.normalize(error, this.timeoutMs);
    } finally {
      clearTimeout(timer);
    }
  }
}

export default OpenAILLMProvider;
