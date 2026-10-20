import MockLLMProvider from './MockLLMProvider.js';
import OpenAILLMProvider from './OpenAILLMProvider.js';
import GeminiLLMProvider from './GeminiLLMProvider.js';
import LLMError from './LLMError.js';
import env from '../../config/environment.js';

export class LLMProviderFactory {
  static getProvider(overrideType, options = {}) {
    const isTestEnv = process.env.NODE_ENV === 'test';
    const type = (overrideType || (isTestEnv ? 'mock' : env.LLM_PROVIDER) || 'mock').toLowerCase();

    switch (type) {
      case 'gemini': {
        const apiKey = options.apiKey !== undefined ? options.apiKey : env.LLM_API_KEY;
        if (!apiKey) {
          throw new LLMError(
            'CONFIGURATION_ERROR',
            'LLM_API_KEY is required when LLM_PROVIDER is configured to "gemini".',
            500
          );
        }
        return new GeminiLLMProvider(options);
      }

      case 'openai': {
        const apiKey = options.apiKey !== undefined ? options.apiKey : env.LLM_API_KEY;
        if (!apiKey) {
          throw new LLMError(
            'CONFIGURATION_ERROR',
            'LLM_API_KEY is required when LLM_PROVIDER is configured to "openai".',
            500
          );
        }
        return new OpenAILLMProvider(options);
      }

      case 'openrouter': {
        const apiKey = options.apiKey !== undefined ? options.apiKey : env.LLM_API_KEY;
        if (!apiKey) {
          throw new LLMError(
            'CONFIGURATION_ERROR',
            'LLM_API_KEY is required when LLM_PROVIDER is configured to "openrouter".',
            500
          );
        }
        return new OpenAILLMProvider({
          name: 'openrouter',
          baseURL: options.baseURL || env.LLM_BASE_URL || 'https://openrouter.ai/api/v1',
          model: options.model || (env.LLM_MODEL !== 'gpt-4o-mini' && env.LLM_MODEL !== 'gemini-1.5-flash' ? env.LLM_MODEL : 'openai/gpt-4o-mini'),
          ...options,
        });
      }

      case 'mock':
      default:
        return new MockLLMProvider();
    }
  }
}

export default LLMProviderFactory;
