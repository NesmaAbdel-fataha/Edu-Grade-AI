import LLMProvider from './LLMProvider.js';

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
}
export default MockLLMProvider;
