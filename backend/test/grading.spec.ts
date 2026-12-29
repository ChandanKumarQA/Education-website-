import {
  computeRankAndPercentile,
  grade,
  gradeAdvanced,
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
