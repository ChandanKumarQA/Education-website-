import * as ExcelJS from 'exceljs';

export interface ParsedBulkQuestion {
  type: 'single_mcq' | 'multiple_correct' | 'numerical';
  stem: string;
  options: string[];
  correctAnswer: string; // "A" for MCQ, "A,C" for MSQ, "3.14" for NAT
  numericalAnswer?: number;
  numericalTolerance?: number;
  explanation: string;
  marks: number;
  negativeMarks: number;
  partialCredit: boolean;
}

export interface BulkQuestionImportResult {
  totalRows: number;
  validRows: ParsedBulkQuestion[];
  errors: Array<{ row: number; message: string }>;
}

function normalizeType(raw: string): 'single_mcq' | 'multiple_correct' | 'numerical' {
  const v = (raw || '').trim().toLowerCase();
  if (v === 'msq' || v === 'multiple_correct' || v === 'multiple' || v === 'multi') return 'multiple_correct';
  if (v === 'nat' || v === 'numerical' || v === 'numeric') return 'numerical';
  return 'single_mcq';
}

function cellStr(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'object' && 'text' in (v as any)) return String((v as any).text || '').trim();
  if (typeof v === 'object' && 'result' in (v as any)) return String((v as any).result ?? '').trim();
  return String(v).trim();
}

export function validateQuestionRows(rows: Array<{ row: number; cols: string[] }>): BulkQuestionImportResult {
  const validRows: ParsedBulkQuestion[] = [];
  const errors: Array<{ row: number; message: string }> = [];
  const seenStems = new Set<string>();

  for (const { row, cols } of rows.slice(0, 5000)) {
    // Expected columns:
    // type, stem, option_a, option_b, option_c, option_d, correct, explanation, marks, negative_marks, tolerance, partial_credit
    const [typeRaw, stem, a, b, c, d, correct, explanation, marksRaw, negRaw, tolRaw, partialRaw] = cols;
    const type = normalizeType(typeRaw);
    if (!stem) {
      errors.push({ row, message: 'Question stem is required' });
      continue;
    }
    const key = stem.toLowerCase().replace(/\s+/g, ' ');
    if (seenStems.has(key)) {
      errors.push({ row, message: 'Duplicate question stem in uploaded file' });
      continue;
    }
    if (!correct) {
      errors.push({ row, message: 'Correct answer is required' });
      continue;
    }

    const marks = marksRaw ? Number(marksRaw) : 2;
    const negativeMarks = negRaw ? Number(negRaw) : type === 'single_mcq' ? 0.5 : 0;
    if (!Number.isFinite(marks) || marks <= 0 || !Number.isFinite(negativeMarks) || negativeMarks < 0) {
      errors.push({ row, message: 'Invalid marks or negative_marks' });
      continue;
    }

    if (type === 'numerical') {
      const num = Number(correct);
      if (!Number.isFinite(num)) {
        errors.push({ row, message: `Invalid numerical answer "${correct}" for NAT question` });
        continue;
      }
      const tol = tolRaw ? Number(tolRaw) : 0.01;
      seenStems.add(key);
      validRows.push({
        type,
        stem,
        options: [],
        correctAnswer: String(num),
        numericalAnswer: num,
        numericalTolerance: Number.isFinite(tol) && tol >= 0 ? tol : 0.01,
        explanation: explanation || '',
        marks,
        negativeMarks,
        partialCredit: false,
      });
      continue;
    }

    const options = [a, b, c, d].filter((x) => x !== undefined && x !== '');
    if (options.length < 2) {
      errors.push({ row, message: 'At least 2 options (option_a..option_d) required for MCQ/MSQ' });
      continue;
    }

    const letters = correct
      .toUpperCase()
      .split(/[,;\s]+/)
      .filter(Boolean);
    if (!letters.length || letters.some((l) => l.charCodeAt(0) - 65 < 0 || l.charCodeAt(0) - 65 >= options.length)) {
      errors.push({ row, message: `Correct answer "${correct}" does not match available options` });
      continue;
    }
    if (type === 'single_mcq' && letters.length !== 1) {
      errors.push({ row, message: 'MCQ requires exactly one correct option (use MSQ for multiple)' });
      continue;
    }

    seenStems.add(key);
    validRows.push({
      type,
      stem,
      options,
      correctAnswer: letters.join(','),
      explanation: explanation || '',
      marks,
      negativeMarks,
      partialCredit: ['true', '1', 'yes'].includes((partialRaw || '').toLowerCase()),
    });
  }

  return { totalRows: rows.length, validRows, errors };
}

export async function parseQuestionExcelBuffer(buffer: Buffer): Promise<BulkQuestionImportResult> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as any);
  const ws = wb.worksheets[0];
  if (!ws) {
    return { totalRows: 0, validRows: [], errors: [{ row: 1, message: 'Excel workbook has no worksheets' }] };
  }
  const rows: Array<{ row: number; cols: string[] }> = [];
  ws.eachRow((r, rowNum) => {
    if (rowNum === 1) return; // skip header
    const cols: string[] = [];
    for (let c = 1; c <= 12; c++) {
      cols.push(cellStr(r.getCell(c).value));
    }
    if (cols.some(Boolean)) rows.push({ row: rowNum, cols });
  });
  return validateQuestionRows(rows);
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

export function parseQuestionBulkCsv(csvText: string): BulkQuestionImportResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return { totalRows: 0, validRows: [], errors: [{ row: 1, message: 'CSV must include header and at least one data row' }] };
  }
  const rows = lines.slice(1).map((line, i) => ({ row: i + 2, cols: splitCsvLine(line) }));
  return validateQuestionRows(rows);
}
