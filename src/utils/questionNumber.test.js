import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeQuestionNumber } from './questionNumber.js';

test('normalizes Q-prefixed authored question numbers', () => {
  assert.equal(normalizeQuestionNumber('Q1'), normalizeQuestionNumber('1'));
  assert.equal(normalizeQuestionNumber('Q2'), normalizeQuestionNumber('2'));
});

test('normalizes Question prefix and common trailing punctuation', () => {
  assert.equal(normalizeQuestionNumber('Question 1'), normalizeQuestionNumber('1'));
  assert.equal(normalizeQuestionNumber('1.'), normalizeQuestionNumber('1'));
  assert.equal(normalizeQuestionNumber('1)'), normalizeQuestionNumber('1'));
});

test('normalizes surrounding whitespace and case', () => {
  assert.equal(normalizeQuestionNumber('  q 1.  '), normalizeQuestionNumber('1'));
  assert.equal(normalizeQuestionNumber(' QUESTION 2 '), normalizeQuestionNumber('Q2'));
});

test('does not match unrelated numbers or numeric answer expressions', () => {
  assert.notEqual(normalizeQuestionNumber('Q12'), normalizeQuestionNumber('2'));
  assert.notEqual(normalizeQuestionNumber('347'), normalizeQuestionNumber('2'));
  assert.equal(normalizeQuestionNumber('347 + 286 = 633'), null);
  assert.equal(normalizeQuestionNumber('answer 2'), null);
});

test('normalizes lettered and nested identifiers without truncating them', () => {
  assert.equal(normalizeQuestionNumber('Question 2a'), normalizeQuestionNumber('2a'));
  assert.equal(normalizeQuestionNumber('Q2.1'), normalizeQuestionNumber('2.1'));
  assert.notEqual(normalizeQuestionNumber('2.1'), normalizeQuestionNumber('2'));
});

test('normalizes Arabic-Indic and full-width digits to ASCII question numbers', () => {
  assert.equal(normalizeQuestionNumber('٥'), '5');
  assert.equal(normalizeQuestionNumber('Ｑ２'), null);
  assert.equal(normalizeQuestionNumber('٢.'), '2');
  assert.equal(normalizeQuestionNumber('２'), '2');
});
