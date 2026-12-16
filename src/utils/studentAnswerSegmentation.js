import { normalizeDigits, normalizeQuestionNumber } from './questionNumber.js';
import { isNonQuestionLine, readQuestionMarker, splitMarksAnnotation } from './questionMarker.js';

// A line that only restates the marks column once the brackets are gone, e.g. "٢ درجة".
const MARKS_ONLY_LINE = /^[\p{Nd}\s.,:]*?(?:درجة|درجه|درجات|علامة|علامات|marks?|points?|pts?)[\s\p{Nd}.,:]*$/iu;

// "Q1", "(١)", "سؤال ٣" and "1." all address the same authored question number.
export function normalizeAnswerQuestionNumber(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const stripped = normalizeDigits(String(value))
    .replace(/[\u200e\u200f\u061c\u202a-\u202e]/g, '')
    .replace(/^(?:question|q|سؤال|س)\s*/i, '')
    .replace(/^[([{]\s*/, '')
    .replace(/\s*[)\]}]$/, '')
    .trim();
  const firstToken = stripped.split(/[\s,;:]+/)[0] ?? '';
  return normalizeQuestionNumber(firstToken);
}

// One extracted answer: the marks column, closing notes and answer rules belong to the
// printed sheet, never to the student's answer.
export function cleanStudentAnswerText(text) {
  const kept = [];
  for (const line of String(text ?? '').split(/\r?\n/)) {
    if (isNonQuestionLine(line)) continue;
    // A line can carry the marks column twice once OCR duplicates a column.
    let cleaned = splitMarksAnnotation(line).text;
    cleaned = splitMarksAnnotation(cleaned).text;
    cleaned = cleaned.replace(/[ \t]+/g, ' ').trim();
    if (!cleaned || MARKS_ONLY_LINE.test(cleaned)) continue;
    kept.push(cleaned);
  }
  return kept.join('\n').trim();
}

/**
 * Local pattern parser, used when the model extraction is unavailable.
 *
 * It reads authored question markers wherever they start a line and treats the first
 * line of a block as the printed question with the student's answer below it. Layouts
 * it cannot resolve (an answer written beside the question number, for instance) come
 * back with no answer text, which flags the question for review instead of scoring it.
 */
export function parseAuthoredQuestionAnswers(extractedText, authoredQuestions) {
  const text = String(extractedText ?? '');
  const authoredNumbers = new Map();
  for (const question of authoredQuestions) {
    const normalized = normalizeAnswerQuestionNumber(question.questionNumber);
    // The stored number keeps the authored digits but drops a "Question"/"سؤال" label.
    const label = String(question.questionNumber ?? '').trim().replace(/^(?:question|q|سؤال|س)\s*/i, '');
    if (normalized && !authoredNumbers.has(normalized)) authoredNumbers.set(normalized, label || normalized);
  }
  if (!authoredNumbers.size) return [];

  const lines = [];
  let offset = 0;
  for (const line of text.split('\n')) {
    lines.push({ line, start: offset });
    offset += line.length + 1;
  }

  const blocks = [];
  let current = null;
  for (const { line, start } of lines) {
    // Digits are normalised one-for-one, so line offsets still match the original text.
    const normalizedLine = normalizeDigits(line);
    const marker = readQuestionMarker(normalizedLine);
    const markerNumber = marker ? normalizeAnswerQuestionNumber(marker.questionNumber) : null;
    if (markerNumber && authoredNumbers.has(markerNumber)) {
      // Keep the original wording and digits: the marker text is the same tail of the line.
      const remainder = marker.text ? line.slice(line.length - marker.text.length) : '';
      current = { questionNumber: authoredNumbers.get(markerNumber), remainder, start, lines: [] };
      blocks.push(current);
      continue;
    }
    if (current) current.lines.push(line);
  }

  return blocks.map((block, index) => {
    const contentEnd = blocks[index + 1]?.start ?? text.length;
    const bodyLines = [block.remainder, ...block.lines];
    const firstFilled = bodyLines.findIndex((line) => line.trim());

    if (firstFilled === -1) {
      return {
        questionNumber: block.questionNumber,
        questionText: '',
        answerText: '',
        answerUnreadable: true,
        sourceTextRange: `${block.start}:${contentEnd}`,
      };
    }

    const questionText = splitMarksAnnotation(bodyLines[firstFilled]).text;
    const answerText = cleanStudentAnswerText(bodyLines.slice(firstFilled + 1).join('\n'));

    return {
      questionNumber: block.questionNumber,
      questionText,
      answerText,
      answerUnreadable: answerText.length === 0,
      sourceTextRange: `${block.start}:${contentEnd}`,
    };
  });
}
