import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createAuthoredQuestionLookup,
  normalizeQuestionNumber,
  resolveAuthoredQuestion,
} from './questionNumber.js';

test('normalises Latin, Arabic-Indic, Eastern Arabic-Indic and fullwidth digits', () => {
  assert.equal(normalizeQuestionNumber('Q1'), '1');
  assert.equal(normalizeQuestionNumber('١'), '1');
  assert.equal(normalizeQuestionNumber('Q٣.'), '3');
  assert.equal(normalizeQuestionNumber('question ٤'), '4');
  assert.equal(normalizeQuestionNumber('٥)'), '5');
  assert.equal(normalizeQuestionNumber('۱۰'), '10');
  assert.equal(normalizeQuestionNumber('６'), '6');
  assert.equal(normalizeQuestionNumber('abc'), null);
  assert.equal(normalizeQuestionNumber(null), null);
});

test('each Arabic-numbered card resolves to its own authored question', () => {
  const authoredQuestions = [
    { _id: 'q1', questionNumber: '١', questionText: 'First' },
    { _id: 'q2', questionNumber: '٢', questionText: 'Second' },
    { _id: 'q3', questionNumber: '٣', questionText: 'Third' },
  ];
  const lookup = createAuthoredQuestionLookup(authoredQuestions);

  assert.equal(resolveAuthoredQuestion(lookup, { questionNumber: '١' }).questionText, 'First');
  assert.equal(resolveAuthoredQuestion(lookup, { questionNumber: '٢' }).questionText, 'Second');
  assert.equal(resolveAuthoredQuestion(lookup, { questionNumber: '٣' }).questionText, 'Third');
});

test('the evaluation assessmentQuestion id wins over the question number', () => {
  const authoredQuestions = [
    { _id: 'q1', questionNumber: '1', questionText: 'First' },
    { _id: 'q2', questionNumber: '2', questionText: 'Second' },
  ];
  const lookup = createAuthoredQuestionLookup(authoredQuestions);

  assert.equal(
    resolveAuthoredQuestion(lookup, { assessmentQuestionId: 'q2', questionNumber: '1' }).questionText,
    'Second'
  );
});

test('an unmatched or ambiguous question number resolves to null instead of another question', () => {
  const authoredQuestions = [
    { _id: 'q1', questionNumber: '1', questionText: 'First' },
    { _id: 'q2', questionNumber: '2', questionText: 'Second' },
  ];
  const lookup = createAuthoredQuestionLookup(authoredQuestions);

  assert.equal(resolveAuthoredQuestion(lookup, { questionNumber: '٩' }), null);
  assert.equal(resolveAuthoredQuestion(lookup, { questionNumber: 'not a number' }), null);
  assert.equal(resolveAuthoredQuestion(lookup, { assessmentQuestionId: 'missing' }), null);

  const ambiguous = createAuthoredQuestionLookup([
    { _id: 'a', questionNumber: '1' },
    { _id: 'b', questionNumber: 'Q1' },
  ]);
  assert.equal(resolveAuthoredQuestion(ambiguous, { questionNumber: '1' }), null);
});
