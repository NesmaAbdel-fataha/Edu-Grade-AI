import assert from 'node:assert/strict';
import test from 'node:test';
import { getQuestionsForPaper } from './studentPaperQuestionsState.js';

test('badge states remain isolated when switching between papers with the same question count', () => {
  const studentAQuestions = [
    { _id: 'answer-a-1', questionNumber: '1' },
    { _id: 'answer-a-2', questionNumber: '2' },
  ];
  const studentBQuestions = [
    { _id: 'answer-b-1', questionNumber: '1' },
    { _id: 'answer-b-2', questionNumber: '2' },
  ];
  const savedBadgesByAnswer = new Map([
    ['answer-a-1', 'Approved'],
    ['answer-a-2', 'Proposed'],
  ]);
  const getBadges = (state, paperId) =>
    getQuestionsForPaper(state, paperId).map((answer) => (
      savedBadgesByAnswer.get(answer._id) || 'Pending'
    ));
  const stateForA = { paperId: 'paper-a', questions: studentAQuestions };

  assert.deepEqual(getBadges(stateForA, 'paper-a'), ['Approved', 'Proposed']);
  assert.deepEqual(getBadges(stateForA, 'paper-b'), []);

  const stateForB = { paperId: 'paper-b', questions: studentBQuestions };
  assert.deepEqual(getBadges(stateForB, 'paper-b'), ['Pending', 'Pending']);
  savedBadgesByAnswer.set('answer-b-1', 'Approved');

  assert.deepEqual(getBadges(stateForA, 'paper-a'), ['Approved', 'Proposed']);
  assert.deepEqual(getBadges(stateForB, 'paper-b'), ['Approved', 'Pending']);
  assert.deepEqual(getBadges(stateForA, 'paper-a'), ['Approved', 'Proposed']);
});

test('a paper without loaded answers starts with no inherited badges', () => {
  const stateForA = {
    paperId: 'paper-a',
    questions: [{ _id: 'answer-a-1', questionNumber: '1' }],
  };

  assert.deepEqual(getQuestionsForPaper(stateForA, 'paper-b'), []);
});
