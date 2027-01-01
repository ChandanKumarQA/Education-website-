export interface GradeInput {
  questionId: string;
  correctOptionId: string;
  selectedOptionId?: string | null;
}

export interface GradeResult {
  score: number;
  correct: number;
  wrong: number;
  unattempted: number;
  accuracy: number;
}

/**
 * Converts truncated decimal representations of repeating third/sixth fractions
 * (e.g. 0.33 / 0.333 -> 1/3, 0.66 / 0.667 / 0.67 -> 2/3, 0.16 / 0.167 -> 1/6)
 * back to exact fractions so cumulative penalties never drift
 * (e.g. 3 wrong * 1/3 = 1.00, 19 wrong * 1/3 = 6.333... -> 25 - 6.33 = 18.67).
 */
export function normalizeNegativePenalty(negativeMarks: number): number {
  const raw = Math.abs(Number(negativeMarks) || 0);
  if (raw === 0) return 0;

  const nearestThird = Math.round(raw * 3) / 3;
  if (
    nearestThird > 0 &&
    Math.abs(nearestThird - Math.round(nearestThird)) > 0.1 &&
    Math.abs(raw - nearestThird) <= 0.007
  ) {
    return nearestThird;
  }

  const nearestSixth = Math.round(raw * 6) / 6;
  if (
    nearestSixth > 0 &&
    Math.abs(nearestSixth - Math.round(nearestSixth)) > 0.1 &&
    Math.abs(raw - nearestSixth) <= 0.007
  ) {
    return nearestSixth;
  }

  return raw;
}

export function grade(items: GradeInput[], marksPerQuestion: number, negativeMarks: number): GradeResult {
  let correct = 0;
  let wrong = 0;
  let unattempted = 0;
  for (const i of items) {
    if (!i.selectedOptionId) unattempted++;
    else if (i.selectedOptionId === i.correctOptionId) correct++;
    else wrong++;
  }
  const attempted = correct + wrong;
  const penalty = normalizeNegativePenalty(negativeMarks);
  return {
    score: Math.round((correct * marksPerQuestion - wrong * penalty) * 100) / 100,
    correct,
    wrong,
    unattempted,
    accuracy: attempted ? Math.round((correct / attempted) * 10000) / 100 : 0,
  };
}

export type QuestionType =
  | 'single_mcq'
  | 'multiple_correct'
  | 'true_false'
  | 'numerical'
  | 'assertion_reason'
  | 'match_following';

export interface AdvancedGradeItem {
  questionId: string;
  type: QuestionType;
  correctAnswer: any;
  submittedAnswer: any;
  marks: number;
  negativeMarks: number;
  markedForReview?: boolean;
  partialCredit?: boolean;
  tolerance?: number;
}

export interface AdvancedGradeResult extends GradeResult {
  totalMarks: number;
  speedPerMin: number;
  itemOutcomes: Array<{ questionId: string; isCorrect: boolean | null; marksAwarded: number; exactMarksAwarded: number }>;
}

/**
 * Supports single MCQ, true/false, assertion-reason, multiple-correct (all-or-nothing or partial),
 * numerical (within tolerance), and match-the-following (ENG-006..007, TEST-005).
 */
export function gradeAdvanced(
  items: AdvancedGradeItem[],
  opts: { floorZero?: boolean; evaluateMarkedAnswered?: boolean; timeSpentSec?: number } = {},
): AdvancedGradeResult {
  let score = 0;
  let totalMarks = 0;
  let correct = 0;
  let wrong = 0;
  let unattempted = 0;
  const itemOutcomes: Array<{ questionId: string; isCorrect: boolean | null; marksAwarded: number; exactMarksAwarded: number }> = [];

  for (const item of items) {
    totalMarks += item.marks;
    const raw = item.submittedAnswer;
    const empty =
      raw === undefined ||
      raw === null ||
      raw === '' ||
      (Array.isArray(raw) && raw.length === 0) ||
      (typeof raw === 'object' && !Array.isArray(raw) && Object.keys(raw).length === 0);

    if (empty || (item.markedForReview && opts.evaluateMarkedAnswered === false)) {
      unattempted++;
      itemOutcomes.push({ questionId: item.questionId, isCorrect: null, marksAwarded: 0, exactMarksAwarded: 0 });
      continue;
    }

    let awarded = 0;
    let isCorrect = false;
    const penalty = normalizeNegativePenalty(item.negativeMarks);

    if (item.type === 'multiple_correct') {
      const expected = new Set<string>(Array.isArray(item.correctAnswer) ? item.correctAnswer : []);
      const got = new Set<string>(Array.isArray(raw) ? raw : []);
      const allInExpected = [...got].every((v) => expected.has(v));
      if (got.size === expected.size && allInExpected) {
        isCorrect = true;
        awarded = item.marks;
      } else if (item.partialCredit && allInExpected && got.size > 0 && expected.size > 0) {
        awarded = (item.marks * got.size) / expected.size;
        isCorrect = true;
      } else {
        awarded = -penalty;
      }
    } else if (item.type === 'numerical') {
      const expectedNum = Number(item.correctAnswer);
      const gotNum = Number(raw);
      const tol = Number(item.tolerance ?? 0.01);
      if (Number.isFinite(expectedNum) && Number.isFinite(gotNum) && Math.abs(gotNum - expectedNum) <= tol) {
        isCorrect = true;
        awarded = item.marks;
      } else {
        awarded = -penalty;
      }
    } else if (item.type === 'match_following') {
      const expectedObj = (item.correctAnswer || {}) as Record<string, string>;
      const gotObj = (raw || {}) as Record<string, string>;
      const keys = Object.keys(expectedObj);
      const allMatch = keys.length > 0 && keys.every((k) => gotObj[k] === expectedObj[k]);
      if (allMatch) {
        isCorrect = true;
        awarded = item.marks;
      } else {
        awarded = -penalty;
      }
    } else {
      if (String(raw) === String(item.correctAnswer)) {
        isCorrect = true;
        awarded = item.marks;
      } else {
        awarded = -penalty;
      }
    }

    if (isCorrect) correct++;
    else wrong++;
    score += awarded;
    itemOutcomes.push({
      questionId: item.questionId,
      isCorrect,
      marksAwarded: Math.round(awarded * 100) / 100,
      exactMarksAwarded: awarded,
    });
  }

  score = Math.round(score * 100) / 100;
  if (opts.floorZero && score < 0) score = 0;

  const attempted = correct + wrong;
  const accuracy = attempted ? Math.round((correct / attempted) * 10000) / 100 : 0;
  const mins = opts.timeSpentSec && opts.timeSpentSec > 0 ? opts.timeSpentSec / 60 : 0;
  const speedPerMin = mins > 0 ? Math.round((attempted / mins) * 100) / 100 : 0;

  return { score, totalMarks: Math.round(totalMarks * 100) / 100, correct, wrong, unattempted, accuracy, speedPerMin, itemOutcomes };
}

export interface RankCandidate {
  id: string;
  score: number;
  accuracy: number;
  timeSpentSec: number;
  submittedAtMs: number;
}

/**
 * LQ-004 & ENG-008 tie-break: higher score, higher accuracy, less time, earlier submission.
 */
export function computeRankAndPercentile(
  target: RankCandidate,
  cohort: RankCandidate[],
): { rank: number; percentile: number; totalCandidates: number } {
  const total = Math.max(1, cohort.length);
  let ahead = 0;
  let lower = 0;
  for (const c of cohort) {
    if (c.score < target.score) lower++;
    if (c.id === target.id) continue;
    if (
      c.score > target.score ||
      (c.score === target.score && c.accuracy > target.accuracy) ||
      (c.score === target.score && c.accuracy === target.accuracy && c.timeSpentSec < target.timeSpentSec) ||
      (c.score === target.score &&
        c.accuracy === target.accuracy &&
        c.timeSpentSec === target.timeSpentSec &&
        c.submittedAtMs < target.submittedAtMs)
    ) {
      ahead++;
    }
  }
  return {
    rank: 1 + ahead,
    percentile: Math.round((lower / total) * 10000) / 100,
    totalCandidates: cohort.length,
  };
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Deterministic seeded Fisher-Yates shuffle so resume & solutions keep exact order (ENG-002). */
export function seededShuffle<T>(arr: T[], seedInput: number): T[] {
  const a = [...arr];
  let seed = (Math.abs(Math.floor(seedInput)) || 1) >>> 0;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
