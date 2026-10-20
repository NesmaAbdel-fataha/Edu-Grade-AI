import OCRProvider from './OCRProvider.js';
import { readFile } from 'node:fs/promises';
export class MockOCRProvider extends OCRProvider {
  constructor() { super(); this.name = 'mock'; }
  async extract(imageUrls) {
    if (imageUrls.some((url) => url.includes('ocr-fail'))) throw new Error('Mock OCR provider failure');
    const pages = imageUrls.map((url, index) => ({ page: index + 1, text: `Mock OCR text extracted from page ${index + 1}`, confidence: 0.95, source: url }));
    return { pages, extractedText: pages.map((page) => page.text).join('\n'), confidence: 0.95, metadata: { deterministic: true, pageCount: pages.length } };
  }
  async extractDocument({ filePath, purpose = 'exam-paper' }) {
    const bytes = await readFile(filePath);
    if (!bytes.length) throw new Error('Uploaded exam paper is empty.');
    if (filePath.includes('ocr-fail')) throw new Error('Mock OCR provider failure');
    const extractedText = purpose === 'answer-key'
      ? 'Question 1: Mock extracted first answer.\nQuestion 2: Mock extracted second answer.'
      : 'Question 1: Mock extracted first question.\nQuestion 2: Mock extracted second question.';
    return {
      pages: [{ page: 1, text: extractedText }],
      extractedText,
      metadata: { deterministic: true, pageCount: 1 },
    };
  }
}
export default MockOCRProvider;
