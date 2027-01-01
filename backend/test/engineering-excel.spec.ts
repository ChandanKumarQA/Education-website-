import { parseQuestionBulkCsv } from '../src/modules/engineering/excel-question-import';
import { gradeAdvanced } from '../src/modules/tests/grading';

describe('Engineering Bulk Question Import & MCQ/MSQ/NAT Grading', () => {
  it('parses MCQ, MSQ and NAT rows and rejects invalid rows', () => {
    const csv = [
      'type,stem,option_a,option_b,option_c,option_d,correct,explanation,marks,negative_marks,tolerance,partial_credit',
      'MCQ,What is Ohm Law?,V=IR,V=I/R,P=VI,Q=CV,A,V equals I times R,1,0.33,,false',
      'MSQ,Which are universal gates?,NAND,AND,NOR,XOR,"A,C",NAND and NOR are universal,2,0,,true',
      'NAT,Load current for 12V and 4 ohm total,,,,,3,I = 12/4 = 3 A,2,0,0.05,false',
      'MCQ,Missing options,,,,,A,Bad row,1,0.25,,false',
      'NAT,Bad numeric answer,,,,,abc,Not a number,2,0,0.01,false',
    ].join('\n');

    const res = parseQuestionBulkCsv(csv);
    expect(res.totalRows).toBe(5);
    expect(res.validRows.length).toBe(3);
    expect(res.errors.length).toBe(2);
    expect(res.validRows[0].type).toBe('single_mcq');
    expect(res.validRows[1].type).toBe('multiple_correct');
    expect(res.validRows[1].correctAnswer).toBe('A,C');
    expect(res.validRows[2].type).toBe('numerical');
    expect(res.validRows[2].numericalAnswer).toBe(3);
    expect(res.validRows[2].numericalTolerance).toBe(0.05);
  });

  it('grades mixed GATE-style MCQ + MSQ + NAT test accurately', () => {
    const res = gradeAdvanced(
      [
        { questionId: 'q1', type: 'single_mcq', correctAnswer: 'optA', submittedAnswer: 'optA', marks: 1, negativeMarks: 0.33 },
        { questionId: 'q2', type: 'multiple_correct', correctAnswer: ['o1', 'o3'], submittedAnswer: ['o1', 'o3'], marks: 2, negativeMarks: 0 },
        { questionId: 'q3', type: 'numerical', correctAnswer: 18.0, submittedAnswer: '18.05', tolerance: 0.1, marks: 2, negativeMarks: 0 },
        { questionId: 'q4', type: 'single_mcq', correctAnswer: 'optB', submittedAnswer: 'optC', marks: 2, negativeMarks: 0.66 },
      ],
      { floorZero: false, timeSpentSec: 120 },
    );

    expect(res.correct).toBe(3);
    expect(res.wrong).toBe(1);
    expect(res.unattempted).toBe(0);
    expect(res.totalMarks).toBe(7);
    expect(res.score).toBe(4.33); // 1 + 2 + 2 - 2/3 = 4.333... -> 4.33
    expect(res.accuracy).toBe(75);
  });

  it('handles UTF-8 BOM and reordered/aliased CSV headers', () => {
    const csv = '\uFEFFquestion,answer,option_a,option_b,option_c,option_d,question_type,solution,positive_marks,negative\n' +
      'Unit of Resistance?,B,Ampere,Ohm,Volt,Watt,MCQ,SI unit is Ohm,2,0.5';
    const res = parseQuestionBulkCsv(csv);
    expect(res.errors.length).toBe(0);
    expect(res.validRows.length).toBe(1);
    expect(res.validRows[0].correctAnswer).toBe('B');
    expect(res.validRows[0].marks).toBe(2);
    expect(res.validRows[0].negativeMarks).toBe(0.5);
  });
});
