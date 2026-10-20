import LLMError from './LLMError.js';

export class LLMOutputValidator {
  static getJsonSchema(maximumMarks = 100) {
    return {
      type: 'object',
      properties: {
        awardedMarks: {
          type: 'number',
          description: `Score awarded to the student answer between 0 and ${maximumMarks}.`,
        },
        feedback: {
          type: 'string',
          description: 'Constructive academic evaluation feedback explaining score rationale.',
        },
        confidence: {
          type: 'number',
          description: 'Confidence score between 0.0 and 1.0 reflecting grading certainty.',
        },
      },
      required: ['awardedMarks', 'feedback', 'confidence'],
      additionalProperties: false,
    };
  }

  static stripMarkdownFences(raw) {
    if (typeof raw !== 'string') return '';
    let text = raw.trim();

    // Check for standard markdown code blocks
    const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
    if (fenceMatch && fenceMatch[1]) {
      text = fenceMatch[1].trim();
    }

    // If still contains text around a JSON object, extract the outermost JSON structure
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return jsonMatch[0].trim();
    }

    return text;
  }

  static parse(raw) {
    if (typeof raw === 'object' && raw !== null) {
      return raw;
    }

    const cleaned = this.stripMarkdownFences(raw);
    try {
      return JSON.parse(cleaned);
    } catch {
      throw new LLMError(
        'MALFORMED_RESPONSE',
        'LLM provider returned an invalid or unparseable JSON response.'
      );
    }
  }

  static validate(rawOutput, maximumMarks) {
    const parsed = this.parse(rawOutput);

    if (!parsed || typeof parsed !== 'object') {
      throw new LLMError('MALFORMED_RESPONSE', 'LLM provider output is not a valid JSON object.');
    }

    let marks = parsed.awardedMarks;
    if (typeof marks === 'string') {
      marks = Number(marks);
    }

    if (typeof marks !== 'number' || !Number.isFinite(marks)) {
      throw new LLMError('MALFORMED_RESPONSE', 'LLM provider response missing valid awardedMarks number.');
    }

    if (marks < 0) {
      throw new LLMError('INVALID_SCORE', 'LLM provider awarded negative marks.');
    }

    if (marks > maximumMarks) {
      throw new LLMError(
        'INVALID_SCORE',
        `LLM provider awarded marks (${marks}) exceeding configured question maximum (${maximumMarks}).`
      );
    }

    const normalizedMarks = Number(marks.toFixed(2));

    const feedback = typeof parsed.feedback === 'string'
      ? parsed.feedback.trim()
      : 'Evaluated by LLM provider.';

    let confidence = parsed.confidence;
    if (confidence !== undefined) {
      if (typeof confidence === 'string') confidence = Number(confidence);
      if (typeof confidence !== 'number' || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
        confidence = 0.8;
      }
    } else {
      confidence = 0.8;
    }

    return {
      awardedMarks: normalizedMarks,
      feedback,
      confidence,
    };
  }
}

export default LLMOutputValidator;
