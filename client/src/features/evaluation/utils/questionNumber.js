const QUESTION_NUMBER_PATTERN = /^(?:question|q)?\s*(\d+(?:[.-]\d+|[a-z])?)\s*[.)]?$/i;

export function normalizeQuestionNumber(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;

  const match = String(value).trim().match(QUESTION_NUMBER_PATTERN);
  return match ? match[1].toLowerCase() : null;
}
