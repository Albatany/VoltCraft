import { store, useStore } from '../store';
import { dayOf } from './dice';
import { QUIZ_KEY, readSave, type QuizSave } from './score';

/** Null until the browser has been asked, so the server and the first paint agree. */
const quiz = store<{ save: QuizSave | null }>({ save: null });
export const useQuiz = () => useStore(quiz, (s) => s.save);
/** Reads what this device knows about today. A round that is under way stays, even past midnight. */
export function openQuiz() {
  const { save } = quiz.get(), today = dayOf(Date.now());
  if (save && (save.day === today || (save.done.length > 0 && save.done.length < 10))) return;
  let raw: string | null = null;
  try { raw = localStorage.getItem(QUIZ_KEY); } catch { /* private windows may refuse */ }
  quiz.set({ save: readSave(raw, today) });
}
export function keepQuiz(save: QuizSave) {
  quiz.set({ save });
  try { localStorage.setItem(QUIZ_KEY, JSON.stringify(save)); } catch { /* the round goes on without being kept */ }
}
