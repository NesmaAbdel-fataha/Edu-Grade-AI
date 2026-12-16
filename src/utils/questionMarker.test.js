import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isNonQuestionLine,
  readQuestionMarker,
  splitMarksAnnotation,
  stripBidiMarks,
} from './questionMarker.js';

test('reads the parenthesized Arabic marker the OCR returns for printed Arabic papers', () => {
  assert.deepEqual(
    readQuestionMarker('(١) ما اسم أصغر جزء من العنصر يحتفظ بخصائص ذلك العنصر؟ (٢ درجة)'),
    { questionNumber: '١', text: 'ما اسم أصغر جزء من العنصر يحتفظ بخصائص ذلك العنصر؟ (٢ درجة)' }
  );
  assert.deepEqual(readQuestionMarker('(5) Explain the result.'), { questionNumber: '5', text: 'Explain the result.' });
});

test('reads bare, labelled, bidi-wrapped and dash markers', () => {
  assert.deepEqual(readQuestionMarker('٢) ما نوع المخلوط؟'), { questionNumber: '٢', text: 'ما نوع المخلوط؟' });
  assert.deepEqual(readQuestionMarker('٣. ما التحول الطاقي؟'), { questionNumber: '٣', text: 'ما التحول الطاقي؟' });
  assert.deepEqual(readQuestionMarker('٤- ما اسم القوة؟'), { questionNumber: '٤', text: 'ما اسم القوة؟' });
  assert.deepEqual(readQuestionMarker('Question 2: Explain the result.'), { questionNumber: '2', text: 'Explain the result.' });
  assert.deepEqual(readQuestionMarker('Q4 Fourth question'), { questionNumber: '4', text: 'Fourth question' });
  assert.deepEqual(readQuestionMarker('سؤال ٣: ما التحول الطاقي؟'), { questionNumber: '٣', text: 'ما التحول الطاقي؟' });
  assert.deepEqual(readQuestionMarker('\u200f(١) ما اسم العنصر؟\u200f'), { questionNumber: '١', text: 'ما اسم العنصر؟' });
});

test('does not mistake the marks column or decimal content for a question marker', () => {
  assert.equal(readQuestionMarker('(٢ درجة)'), null);
  assert.equal(readQuestionMarker('(2 marks)'), null);
  assert.equal(readQuestionMarker('1.5 meters is the measured distance.'), null);
  assert.equal(readQuestionMarker('The value is 1.5 meters.'), null);
  assert.equal(readQuestionMarker('الاسم: ....................  الدرجة: ١٠'), null);
});

test('moves the marks annotation out of the question wording', () => {
  assert.deepEqual(splitMarksAnnotation('ما اسم العنصر؟ (٢ درجة)'), {
    text: 'ما اسم العنصر؟',
    maximumMarks: 2,
  });
  assert.deepEqual(splitMarksAnnotation('Explain gravity. (3 marks)'), {
    text: 'Explain gravity.',
    maximumMarks: 3,
  });
  assert.deepEqual(splitMarksAnnotation('Define mass.'), { text: 'Define mass.', maximumMarks: null });
});

test('skips answer rules and closing notes', () => {
  assert.equal(isNonQuestionLine('....................................................................'), true);
  assert.equal(isNonQuestionLine('____ ____'), true);
  assert.equal(isNonQuestionLine('انتهت الأسئلة'), true);
  assert.equal(isNonQuestionLine('انتهى نموذج الإجابة'), true);
  assert.equal(isNonQuestionLine('End of questions'), true);
  assert.equal(isNonQuestionLine('ما اسم العنصر؟'), false);
});

test('strips bidi control characters without touching the text', () => {
  assert.equal(stripBidiMarks('\u200f(١) ما اسم العنصر؟\u200e'), '(١) ما اسم العنصر؟');
});
