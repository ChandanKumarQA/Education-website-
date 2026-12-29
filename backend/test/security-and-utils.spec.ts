import {
  isValidIndianMobile,
  normalizeIndianMobile,
  validatePassword,
} from '../src/modules/auth/password-policy';
import { parseQuestionCsv } from '../src/modules/catalogue/csv-import';
import { predictRank } from '../src/modules/engagement/rank-predictor';

describe('identity validation helpers', () => {
  it('enforces password policy', () => {
    expect(validatePassword('short1').ok).toBe(false);
    expect(validatePassword('onlyletters').ok).toBe(false);
    expect(validatePassword('password123').ok).toBe(false);
    expect(validatePassword('PrepArena2026').ok).toBe(true);
  });

  it('normalizes and validates Indian 10-digit mobile numbers', () => {
    expect(normalizeIndianMobile('+91 98765-43210')).toBe('9876543210');
    expect(isValidIndianMobile('+919876543210')).toBe(true);
    expect(isValidIndianMobile('5123456789')).toBe(false);
    expect(isValidIndianMobile('12345')).toBe(false);
  });
});

describe('question bank CSV import', () => {
  it('parses valid rows and flags duplicates & invalid rows', () => {
    const csv = [
      'code,type,stem_en,stem_hi,option_a,option_b,option_c,option_d,correct,explanation,difficulty,marks,negative_marks',
      'Q1,single_mcq,"What is 2+2?",,2,3,4,5,C,"2+2 equals 4",1,2,0.5',
      'Q2,single_mcq,"What is 2+2?",,2,3,4,5,C,"Duplicate stem",1,2,0.5',
      'Q3,single_mcq,"Capital of India?",,Delhi,Mumbai,Kolkata,Chennai,A,"New Delhi",5,2,0.5',
    ].join('\n');

    const res = parseQuestionCsv(csv);
    expect(res.totalRows).toBe(3);
    expect(res.validRows).toHaveLength(1);
    expect(res.errors).toHaveLength(2);
    expect(res.errors[0].message).toContain('Duplicate');
    expect(res.errors[1].message).toContain('difficulty');
  });
});

describe('rank predictor', () => {
  it('warns when sample size < 500 and filters outlier peer marks', () => {
    const r = predictRank({
      marks: 145,
      maxMarks: 200,
      markStep: 0.5,
      category: 'UR',
      totalCandidates: 100000,
      distribution: [],
      categoryCutoffs: { UR: { min: 138, max: 146 } },
      peerMarks: [120, 140, 999, -5, 160],
    });
    expect(r.confidence).toBe('low');
    expect(r.sampleSize).toBe(3);
    expect(r.lowConfidenceWarning).toBeTruthy();
    expect(r.estimatedRankLow).toBeLessThan(r.estimatedRankHigh);
    expect(r.expectedCutoffLow).toBe(138);
  });
});
