export class LLMProvider {
  async evaluateQuestion() { throw new Error('LLMProvider.evaluateQuestion must be implemented'); }
  async complete() { throw new Error('LLMProvider.complete must be implemented'); }
}
export default LLMProvider;
