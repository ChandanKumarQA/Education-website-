export interface GradeInput { questionId: string; correctOptionId: string; selectedOptionId?: string | null }
export interface GradeResult { score: number; correct: number; wrong: number; unattempted: number; accuracy: number }

export function grade(items: GradeInput[], marksPerQuestion: number, negativeMarks: number): GradeResult {
  let correct = 0, wrong = 0, unattempted = 0;
  for (const i of items) {
    if (!i.selectedOptionId) unattempted++;
    else if (i.selectedOptionId === i.correctOptionId) correct++;
    else wrong++;
  }
  const attempted = correct + wrong;
  return {
    score: Math.round((correct * marksPerQuestion - wrong * negativeMarks) * 100) / 100,
    correct, wrong, unattempted,
    accuracy: attempted ? Math.round((correct / attempted) * 10000) / 100 : 0,
  };
}
export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
