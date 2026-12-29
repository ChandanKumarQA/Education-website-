export interface CsvQuestionRow {
  code: string;
  type: string;
  stemEn: string;
  stemHi?: string;
  optionsEn: string[];
  optionsHi?: string[];
  correctAnswer: string;
  explanationEn: string;
  difficulty: number;
  marks: number;
  negativeMarks: number;
}

export interface CsvImportResult {
  totalRows: number;
  validRows: CsvQuestionRow[];
  errors: Array<{ row: number; message: string }>;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

/**
 * Validates Question Bank CSV bulk import rows (max 5,000 rows, duplicate stem detection).
 * Columns: code,type,stem_en,stem_hi,option_a,option_b,option_c,option_d,correct,explanation,difficulty,marks,negative_marks
 */
export function parseQuestionCsv(csvText: string): CsvImportResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return { totalRows: 0, validRows: [], errors: [{ row: 1, message: 'CSV must include header and at least one data row' }] };
  }
  const dataLines = lines.slice(1, 5001);
  const validRows: CsvQuestionRow[] = [];
  const errors: Array<{ row: number; message: string }> = [];
  const seenStems = new Set<string>();
  const seenCodes = new Set<string>();

  dataLines.forEach((line, idx) => {
    const rowNum = idx + 2;
    const cols = splitCsvLine(line);
    const [code, typeRaw, stemEn, stemHi, a, b, c, d, correct, explanation, diffRaw, marksRaw, negRaw] = cols;
    const type = (typeRaw || 'single_mcq').toLowerCase();

    if (!code || !stemEn || !explanation) {
      errors.push({ row: rowNum, message: 'code, stem_en, and explanation are required' });
      return;
    }
    if (seenCodes.has(code.toUpperCase())) {
      errors.push({ row: rowNum, message: `Duplicate code: ${code}` });
      return;
    }
    const stemKey = stemEn.toLowerCase().replace(/\s+/g, ' ');
    if (seenStems.has(stemKey)) {
      errors.push({ row: rowNum, message: 'Duplicate question stem detected in file' });
      return;
    }

    const optionsEn = [a, b, c, d].filter((x) => x !== undefined && x !== '');
    if (type !== 'numerical' && optionsEn.length < 2) {
      errors.push({ row: rowNum, message: 'At least 2 options are required for MCQ questions' });
      return;
    }
    if (!correct) {
      errors.push({ row: rowNum, message: 'correct answer is required' });
      return;
    }

    const difficulty = Number(diffRaw || 2);
    const marks = Number(marksRaw || 2);
    const negativeMarks = Number(negRaw || 0.5);
    if (![1, 2, 3].includes(difficulty)) {
      errors.push({ row: rowNum, message: 'difficulty must be 1 (easy), 2 (medium), or 3 (hard)' });
      return;
    }
    if (!Number.isFinite(marks) || marks <= 0 || !Number.isFinite(negativeMarks) || negativeMarks < 0) {
      errors.push({ row: rowNum, message: 'Invalid marks or negative_marks value' });
      return;
    }

    seenCodes.add(code.toUpperCase());
    seenStems.add(stemKey);
    validRows.push({
      code: code.toUpperCase(),
      type,
      stemEn,
      stemHi: stemHi || undefined,
      optionsEn,
      correctAnswer: correct,
      explanationEn: explanation,
      difficulty,
      marks,
      negativeMarks,
    });
  });

  return { totalRows: dataLines.length, validRows, errors };
}
