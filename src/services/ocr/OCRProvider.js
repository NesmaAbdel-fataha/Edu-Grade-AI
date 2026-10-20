export class OCRProvider {
  async extract() { throw new Error('OCRProvider.extract must be implemented'); }
  async extractDocument() { throw new Error('OCRProvider.extractDocument must be implemented'); }
}
export default OCRProvider;
