const QUESTION_NUMBER_PATTERN = /^(?:question|q)?\s*(\d+(?:[.-]\d+|[a-z])?)\s*[.)]?$/i;

// Arabic-Indic (٠-٩), Eastern Arabic-Indic (۰-۹) and fullwidth (０-９) digits all
// map to the same ASCII value, so an authored "٣" and a typed "3" compare equal.
const DIGIT_RANGES = [
  { first: 0x0660, ascii: 0x0030 },
  { first: 0x06f0, ascii: 0x0030 },
  { first: 0xff10, ascii: 0x0030 },
];

function toAsciiDigits(value) {
  return String(value).replace(/\p{Nd}/gu, (digit) => {
    const codePoint = digit.codePointAt(0);
    const range = DIGIT_RANGES.find(({ first }) => codePoint >= first && codePoint <= first + 9);
    return range ? String.fromCharCode(codePoint - range.first + range.ascii) : digit;
  });
}

export function normalizeQuestionNumber(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;

  const match = toAsciiDigits(value).trim().match(QUESTION_NUMBER_PATTERN);
  return match ? match[1].toLowerCase() : null;
}

function questionId(question) {
  return String(question?._id || question?.id || '');
}

/**
 * Index authored questions by id and by normalised question number.
 * A number shared by two authored questions is stored as ambiguous (null) so a
 * lookup can never silently pick one of them.
 */
export function createAuthoredQuestionLookup(authoredQuestions = []) {
  const byId = new Map();
  const byNumber = new Map();

  for (const question of authoredQuestions) {
    const id = questionId(question);
    if (id) byId.set(id, question);

    const number = normalizeQuestionNumber(question?.questionNumber);
    if (!number) continue;
    byNumber.set(number, byNumber.has(number) ? null : question);
  }

  return { byId, byNumber };
}

/**
 * Resolve the authored question a review card belongs to.
 * The evaluation's assessmentQuestion id wins; a question number is only a
 * fallback, and it must resolve to exactly one authored question. No match
 * returns null so the card can say the question is missing instead of showing
 * an unrelated question.
 */
export function resolveAuthoredQuestion(lookup, { assessmentQuestionId, questionNumber } = {}) {
  const id = assessmentQuestionId ? String(assessmentQuestionId) : '';
  if (id && lookup.byId.has(id)) return lookup.byId.get(id);

  const number = normalizeQuestionNumber(questionNumber);
  if (!number) return null;

  return lookup.byNumber.get(number) || null;
}
