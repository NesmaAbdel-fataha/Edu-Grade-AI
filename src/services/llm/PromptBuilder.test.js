import test from 'node:test';
import assert from 'node:assert/strict';
import PromptBuilder from './PromptBuilder.js';

const baseInput = {
  maximumMarks: 5,
  questionText: 'Question text',
  expectedAnswer: 'Reference answer',
  studentAnswer: 'Student response',
};

test('Arabic response language localizes generated feedback instruction only', () => {
  const { systemPrompt, userPrompt } = PromptBuilder.build({ ...baseInput, responseLanguage: 'ar' });
  assert.match(systemPrompt, /feedback value in Arabic/);
  assert.match(systemPrompt, /Preserve all student answers/);
  assert.match(userPrompt, /Reference answer/);
  assert.match(userPrompt, /Student response/);
});

test('English response behavior remains the default', () => {
  const { systemPrompt } = PromptBuilder.build(baseInput);
  assert.doesNotMatch(systemPrompt, /feedback value in Arabic/);
});
