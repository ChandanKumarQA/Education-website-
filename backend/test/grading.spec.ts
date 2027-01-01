import {
  computeRankAndPercentile,
  grade,
  gradeAdvanced,
  normalizeNegativePenalty,
  seededShuffle,
} from '../src/modules/tests/grading';
import { verifyCheckoutSignature, hmacHex, verifyWebhookSignature } from '../src/modules/payments/razorpay';

describe('grading', () => {
  it('applies negative marking and ignores unattempted', () => {
    const r = grade(
      [
        { questionId: 'a', correctOptionId: '1', selectedOptionId: '1' },
        { questionId: 'b', correctOptionId: '2', selectedOptionId: '9' },
        { questionId: 'c', correctOptionId: '3', selectedOptionId: null },
      ],
      4,
      1,
    );
    expect(r).toEqual({ score: 3, correct: 1, wrong: 1, unattempted: 1, accuracy: 50 });
  });

  it('grades multiple-correct, numerical tolerance, match-following, and floors zero', () => {
    const r = gradeAdvanced(
      [
        {
          questionId: 'm1',
          type: 'multiple_correct',
          correctAnswer: ['A', 'C'],
          submittedAnswer: ['A', 'C'],
          marks: 4,
          negativeMarks: 1,
        },
        {
          questionId: 'm2',
          type: 'multiple_correct',
          correctAnswer: ['A', 'C'],
          submittedAnswer: ['A'],
          marks: 4,
          negativeMarks: 1,
          partialCredit: true,
        },
        {
          questionId: 'n1',
          type: 'numerical',
          correctAnswer: 3.14,
          submittedAnswer: 3.15,
          marks: 2,
          negativeMarks: 0.5,
          tolerance: 0.02,
        },
        {
          questionId: 'mf1',
          type: 'match_following',
          correctAnswer: { '1': 'B', '2': 'A' },
          submittedAnswer: { '1': 'A', '2': 'B' },
          marks: 4,
          negativeMarks: 1,
        },
      ],
      { timeSpentSec: 120 },
    );
    expect(r.score).toBe(7); // 4 + 2 + 2 - 1
    expect(r.correct).toBe(3);
    expect(r.wrong).toBe(1);
    expect(r.accuracy).toBe(75);
    expect(r.speedPerMin).toBe(2);

    const floored = gradeAdvanced(
      [{ questionId: 'w', type: 'single_mcq', correctAnswer: 'A', submittedAnswer: 'B', marks: 2, negativeMarks: 1 }],
      { floorZero: true },
    );
    expect(floored.score).toBe(0);
  });

  it('breaks ties using LQ-004 order (score -> accuracy -> time -> earlier submission)', () => {
    const cohort = [
      { id: 'u1', score: 130, accuracy: 80, timeSpentSec: 3000, submittedAtMs: 1000 },
      { id: 'u2', score: 130, accuracy: 80, timeSpentSec: 2500, submittedAtMs: 2000 },
      { id: 'u3', score: 110, accuracy: 70, timeSpentSec: 2000, submittedAtMs: 500 },
    ];
    expect(computeRankAndPercentile(cohort[1], cohort).rank).toBe(1);
    expect(computeRankAndPercentile(cohort[0], cohort).rank).toBe(2);
    expect(computeRankAndPercentile(cohort[2], cohort).percentile).toBe(0);
  });

  it('produces deterministic shuffle order for the same seed', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(seededShuffle(items, 42)).toEqual(seededShuffle(items, 42));
    expect(seededShuffle(items, 42)).not.toEqual(seededShuffle(items, 99));
  });

  it('normalizes repeating third/sixth negative marking fractions without altering exact decimals', () => {
    expect(normalizeNegativePenalty(0.33)).toBeCloseTo(1 / 3, 12);
    expect(normalizeNegativePenalty(0.333)).toBeCloseTo(1 / 3, 12);
    expect(normalizeNegativePenalty(0.3333)).toBeCloseTo(1 / 3, 12);
    expect(normalizeNegativePenalty(0.66)).toBeCloseTo(2 / 3, 12);
    expect(normalizeNegativePenalty(0.667)).toBeCloseTo(2 / 3, 12);
    expect(normalizeNegativePenalty(0.67)).toBeCloseTo(2 / 3, 12);
    expect(normalizeNegativePenalty(1.33)).toBeCloseTo(4 / 3, 12);
    expect(normalizeNegativePenalty(0.16)).toBeCloseTo(1 / 6, 12);
    expect(normalizeNegativePenalty(0.166)).toBeCloseTo(1 / 6, 12);
    expect(normalizeNegativePenalty(0.167)).toBeCloseTo(1 / 6, 12);

    expect(normalizeNegativePenalty(0)).toBe(0);
    expect(normalizeNegativePenalty(0.25)).toBe(0.25);
    expect(normalizeNegativePenalty(0.5)).toBe(0.5);
    expect(normalizeNegativePenalty(0.3)).toBe(0.3);
    expect(normalizeNegativePenalty(0.35)).toBe(0.35);
    expect(normalizeNegativePenalty(0.65)).toBe(0.65);
    expect(normalizeNegativePenalty(0.7)).toBe(0.7);
    expect(normalizeNegativePenalty(0.15)).toBe(0.15);
    expect(normalizeNegativePenalty(0.2)).toBe(0.2);
    expect(normalizeNegativePenalty(1)).toBe(1);
  });

  it('calculates exact 1/3 and 2/3 negative marking totals before rounding once at the end', () => {
    const buildItems = (correctCount: number, wrongCount: number) => [
      ...Array.from({ length: correctCount }, (_, i) => ({
        questionId: `c${i}`,
        correctOptionId: '1',
        selectedOptionId: '1',
      })),
      ...Array.from({ length: wrongCount }, (_, i) => ({
        questionId: `w${i}`,
        correctOptionId: '1',
        selectedOptionId: '2',
      })),
    ];

    // 25 correct, 19 wrong at 1/3 => 25 - 6.333... = 18.67 (not 18.73 or 18.673)
    expect(grade(buildItems(25, 19), 1, 0.33).score).toBe(18.67);
    expect(grade(buildItems(25, 19), 1, 0.333).score).toBe(18.67);

    // 3 wrong at 1/3 deducts exactly 1 mark (not 0.99)
    expect(grade(buildItems(0, 3), 1, 0.33).score).toBe(-1);
    expect(grade(buildItems(0, 3), 1, 0.333).score).toBe(-1);
    expect(grade(buildItems(2, 3), 1, 0.33).score).toBe(1);

    // Advanced grading keeps exact unrounded accumulation for score & subject breakdowns
    for (const neg of [0.33, 0.333]) {
      const adv = gradeAdvanced(
        [
          ...Array.from({ length: 25 }, (_, i) => ({
            questionId: `c${i}`,
            type: 'single_mcq' as const,
            correctAnswer: 'A',
            submittedAnswer: 'A',
            marks: 1,
            negativeMarks: neg,
          })),
          ...Array.from({ length: 19 }, (_, i) => ({
            questionId: `w${i}`,
            type: 'single_mcq' as const,
            correctAnswer: 'A',
            submittedAnswer: 'B',
            marks: 1,
            negativeMarks: neg,
          })),
        ],
      );
      expect(adv.score).toBe(18.67);
      const exactSum = adv.itemOutcomes.reduce((s, o) => s + o.exactMarksAwarded, 0);
      expect(Math.round(exactSum * 100) / 100).toBe(18.67);
    }

    // 10 correct (2 marks each), 3 wrong at 2/3 => 20 - 2 = 18 exact
    for (const neg of [0.66, 0.67]) {
      const adv2 = gradeAdvanced([
        ...Array.from({ length: 10 }, (_, i) => ({
          questionId: `c${i}`,
          type: 'single_mcq' as const,
          correctAnswer: 'A',
          submittedAnswer: 'A',
          marks: 2,
          negativeMarks: neg,
        })),
        ...Array.from({ length: 3 }, (_, i) => ({
          questionId: `w${i}`,
          type: 'single_mcq' as const,
          correctAnswer: 'A',
          submittedAnswer: 'B',
          marks: 2,
          negativeMarks: neg,
        })),
      ]);
      expect(adv2.score).toBe(18);
    }
  });
});

describe('razorpay signatures', () => {
  it('accepts valid checkout & webhook HMAC and rejects tampered payloads', () => {
    const sig = hmacHex('secret', 'order_1|pay_1');
    expect(verifyCheckoutSignature('order_1', 'pay_1', sig, 'secret')).toBe(true);
    expect(verifyCheckoutSignature('order_1', 'pay_2', sig, 'secret')).toBe(false);

    const raw = '{"event":"payment.captured"}';
    const wSig = hmacHex('whsec', raw);
    expect(verifyWebhookSignature(raw, wSig, 'whsec')).toBe(true);
    expect(verifyWebhookSignature(raw + ' ', wSig, 'whsec')).toBe(false);
  });
});
