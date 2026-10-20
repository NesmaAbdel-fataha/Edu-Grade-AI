import env from '../../config/environment.js';
import GeminiOCRProvider from './GeminiOCRProvider.js';
import MockOCRProvider from './MockOCRProvider.js';

export class OCRProviderFactory {
  static getProvider(overrideType, options = {}) {
    const type = (overrideType || env.OCR_PROVIDER).toLowerCase();
    if (type === 'mock') return new MockOCRProvider();
    if (type === 'gemini') {
      return new GeminiOCRProvider({
        ...options,
        apiKey: options.apiKey !== undefined ? options.apiKey : env.OCR_API_KEY || env.LLM_API_KEY,
      });
    }
    throw new Error(`Unsupported OCR provider "${type}".`);
  }
}

export default OCRProviderFactory;
