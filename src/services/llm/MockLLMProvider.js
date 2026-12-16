import LLMProvider from './LLMProvider.js';
import LLMError from './LLMError.js';

export class MockLLMProvider extends LLMProvider {
  constructor() { super(); this.name = 'mock-llm'; this.model = 'deterministic-v1'; }
  async evaluateQuestion(input) {
    if (input.studentAnswer.includes('llm-fail')) throw new Error('Mock LLM provider failure');
    if (input.studentAnswer.includes('llm-over-max')) return { awardedMarks: input.maximumMarks + 1, feedback: 'Invalid mock score', confidence: 0.9 };
    if (input.studentAnswer.includes('llm-negative')) return { awardedMarks: -1, feedback: 'Invalid mock score', confidence: 0.9 };
    return {
      awardedMarks: Number((input.maximumMarks * 0.8).toFixed(2)),
      feedback: 'Deterministic mock evaluation proposal.',
      confidence: 0.8,
    };
  }
  // The mock provider has no language model, so answer extraction falls back to the
  // local pattern parser instead of pretending to read the sheet.
  async complete() {
    throw new LLMError('PROVIDER_UNAVAILABLE', 'The mock LLM provider cannot extract student answers.', 503);
  }
}
export default MockLLMProvider;
