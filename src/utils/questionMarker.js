import { normalizeDigits } from './questionNumber.js';

// A question number as OCR prints it: digits in any script, optionally with a decimal
// part or a sub-part letter, e.g. 5, ٥, 1.5, Q1(a), ٢(ب).
const QUESTION_NUMBER = String.raw`[\p{Nd}]+(?:[.\u066B][\p{Nd}]+)*(?:\([a-z\p{Nd}]+\))?`;
const NOT_A_DECIMAL = String.raw`(?![.\u066B]\p{Nd})`;
const QUESTION_LABEL = String.raw`(?:question|q|سؤال|س)`;

// Arabic question papers are frequently printed with the marker wrapped in parentheses,
// "(١)", and the OCR returns it that way. All three shapes address the same question.
const MARKER_PATTERNS = [
  new RegExp(
    String.raw`^\s*${QUESTION_LABEL}\s*\(?\s*(${QUESTION_NUMBER})${NOT_A_DECIMAL}\s*\)?(?:\s*[.):\-–]\s*|\s+|$)(.*)$`,
    'iu'
  ),
  new RegExp(
    String.raw`^\s*\(\s*(${QUESTION_NUMBER})${NOT_A_DECIMAL}\s*\)\s*[.):\-–]?\s*(.*)$`,
    'u'
  ),
  new RegExp(
    String.raw`^\s*(${QUESTION_NUMBER})${NOT_A_DECIMAL}\s*[.):\-–]\s*(.*)$`,
    'u'
  ),
];

const PARENTHESIZED_MARKER = 1;
const MARKS_ANNOTATION = /[([]\s*([\p{Nd}]+)\s*(?:درجة|درجه|درجات|علامة|علامات|marks?|points?|pts?)\s*[)\]]/iu;
const MARKS_ONLY_TEXT = /^(?:درجة|درجه|درجات|علامة|علامات|marks?|points?|pts?)\b/i;
// Answer rules and the closing note are not part of any question.
const SEPARATOR_LINE = /^[\s._\-–—…·]+$/;
const FOOTER_LINE = new RegExp(
  String.raw`^(?:(?:انتهت|انتهى|تمت|نهاية)\s+[\p{L}\s]{0,30}|end of (?:the )?[\p{L}\s]{0,30}|page\s+\p{Nd}+)\s*[.:]?\s*$`,
  'iu'
);

// OCR sprinkles bidi control characters around Arabic numbers; they carry no meaning
// for parsing and hide the marker from a line-anchored pattern.
export function stripBidiMarks(text) {
  return String(text ?? '').replace(/[\u200e\u200f\u061c\u202a-\u202e]/g, '');
}

// Returns the question number and the text that follows the marker on the same line,
// or null when the line does not open a question.
export function readQuestionMarker(line) {
  const text = stripBidiMarks(line);
  for (let index = 0; index < MARKER_PATTERNS.length; index += 1) {
    const match = text.match(MARKER_PATTERNS[index]);
    if (!match) continue;
    const rest = match[2].trim();
    // "(٢ درجة)" is the marks column of the paper, never a question of its own.
    if (index === PARENTHESIZED_MARKER && rest && MARKS_ONLY_TEXT.test(rest)) return null;
    return { questionNumber: match[1].trim(), text: rest };
  }
  return null;
}

// Pulls "(٢ درجة)" / "(2 marks)" out of the question text so the marks land in their
// own field instead of the question wording.
export function splitMarksAnnotation(text) {
  const source = String(text ?? '');
  const match = source.match(MARKS_ANNOTATION);
  if (!match) return { text: source.trim(), maximumMarks: null };
  const marks = Number(normalizeDigits(match[1]));
  const remainder = source.replace(match[0], ' ').replace(/\s+/g, ' ').trim();
  return { text: remainder, maximumMarks: Number.isFinite(marks) && marks > 0 ? marks : null };
}

export function isNonQuestionLine(line) {
  const text = String(line ?? '').trim();
  return SEPARATOR_LINE.test(text) || FOOTER_LINE.test(text);
}
