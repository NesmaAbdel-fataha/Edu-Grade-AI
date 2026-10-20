export const PROMPT_VERSION = 'evaluation-v2';

export class PromptBuilder {
  static getPromptVersion() {
    return PROMPT_VERSION;
  }

  static build(input) {
    if (!input || typeof input !== 'object') {
      throw new Error('PromptBuilder requires a valid input object');
    }

    const maximumMarks = Number(input.maximumMarks);
    if (!Number.isFinite(maximumMarks) || maximumMarks <= 0) {
      throw new Error('PromptBuilder requires a valid positive maximumMarks');
    }

    const questionText = String(input.questionText || '').trim();
    const expectedAnswer = String(input.expectedAnswer || '').trim();
    const rubric = String(input.rubric || '').trim();
    const subject = String(input.subject || '').trim();
    const studentAnswerRaw = String(input.studentAnswer || '').trim();

    // Sanitize student answer: limit length to prevent prompt flooding
    const studentAnswer = studentAnswerRaw.slice(0, 10000);

    const criteriaList = Array.isArray(input.markingCriteria)
      ? input.markingCriteria.map((c) => `- ${String(c).trim()}`).join('\n')
      : 'None specified';

    const outcome = input.learningOutcome || {};
    const outcomeText = outcome.code
      ? `${outcome.code}: ${outcome.title || ''}${outcome.description ? ` (${outcome.description})` : ''}`
      : 'None specified';

    const systemPrompt = [
      'You are an objective, expert academic evaluator for the EduGrade AI assessment system.',
      'Your task is to evaluate a student\'s answer strictly against the provided authored question, expected answer, marking criteria, and rubric.',
      ...(input.responseLanguage === 'ar'
        ? ['Write the feedback value in Arabic. Preserve all student answers and authored educational content without translating them.']
        : []),
      '',
      'EVALUATION RULES:',
      `1. Award marks between 0 and ${maximumMarks}. Decimals (up to 2 places) are allowed for partial credit.`,
      `2. Never award less than 0 or more than ${maximumMarks} marks.`,
      '3. Compare the student answer directly against the expected answer and marking criteria.',
      '4. Provide concise, constructive academic feedback explaining why marks were awarded or deducted.',
      '5. Provide a confidence score between 0.0 and 1.0 reflecting your grading certainty.',
      '6. Output must be strictly valid JSON with no markdown formatting, no conversational preamble, and no trailing comments.',
      '',
      'JSON RESPONSE SCHEMA:',
      '{',
      '  "awardedMarks": <number between 0 and maximumMarks>,',
      '  "feedback": "<concise academic evaluation feedback>",',
      '  "confidence": <number between 0.0 and 1.0>',
      '}',
    ].join('\n');

    const userPrompt = [
      `Subject: ${subject || 'Not specified'}`,
      `Target Learning Outcome: ${outcomeText}`,
      `Question: ${questionText}`,
      `Maximum Configured Marks: ${maximumMarks}`,
      '',
      'Expected / Reference Answer:',
      expectedAnswer || 'None provided',
      '',
      'Marking Criteria:',
      criteriaList,
      '',
      'Rubric:',
      rubric || 'Standard evidence-based criteria',
      '',
      'Student Submitted Answer:',
      '"""',
      studentAnswer || '(No answer provided / blank)',
      '"""',
      '',
      'Evaluate the student answer and output the JSON evaluation:',
    ].join('\n');

    return {
      systemPrompt,
      userPrompt,
      promptVersion: PROMPT_VERSION,
    };
  }
}

export default PromptBuilder;
