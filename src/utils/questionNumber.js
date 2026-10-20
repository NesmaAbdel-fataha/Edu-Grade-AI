const QUESTION_NUMBER_PATTERN = /^(?:question|q)?\s*(\d+(?:[.-]\d+|[a-z])?)\s*[.)]?$/i;

export function normalizeQuestionNumber(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;

  const normalizedDigits = String(value).replace(/\p{Nd}/gu, (digit) => {
    const codePoint = digit.codePointAt(0);
    if (codePoint >= 0x06f0 && codePoint <= 0x06f9) return String(codePoint - 0x06f0);
    if (codePoint >= 0x0660 && codePoint <= 0x0669) return String(codePoint - 0x0660);
    if (codePoint >= 0xff10 && codePoint <= 0xff19) return String(codePoint - 0xff10);
    return digit;
  });
  const match = normalizedDigits.trim().match(QUESTION_NUMBER_PATTERN);
  return match ? match[1].toLowerCase() : null;
}
