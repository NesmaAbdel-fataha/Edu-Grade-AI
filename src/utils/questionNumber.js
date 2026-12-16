const QUESTION_NUMBER_PATTERN = /^(?:question|q)?\s*(\d+(?:[.-]\d+|[a-z])?)\s*[.)]?$/i;

// One code point in, one ASCII digit out, so indices in the normalised text match
// the original. Covers Arabic-Indic, extended Arabic-Indic and full-width digits.
export function normalizeDigits(text) {
  return String(text ?? '').replace(/\p{Nd}/gu, (digit) => {
    const codePoint = digit.codePointAt(0);
    if (codePoint >= 0x06f0 && codePoint <= 0x06f9) return String(codePoint - 0x06f0);
    if (codePoint >= 0x0660 && codePoint <= 0x0669) return String(codePoint - 0x0660);
    if (codePoint >= 0xff10 && codePoint <= 0xff19) return String(codePoint - 0xff10);
    return digit;
  });
}

export function normalizeQuestionNumber(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;

  const match = normalizeDigits(value).trim().match(QUESTION_NUMBER_PATTERN);
  return match ? match[1].toLowerCase() : null;
}
