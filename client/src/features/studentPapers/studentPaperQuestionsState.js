export const EMPTY_PAPER_QUESTIONS = Object.freeze([]);

export function getQuestionsForPaper(state, paperId) {
  return state.paperId === paperId ? state.questions : EMPTY_PAPER_QUESTIONS;
}
