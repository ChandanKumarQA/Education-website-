/**
 * Zero-dependency pure-JS PDF 1.4 generator for EngineersGuru Study Notes & Formula Sheets.
 * Produces valid, multi-page downloadable PDFs using standard Helvetica / Helvetica-Bold fonts.
 */

function escapePdfText(raw: string): string {
  // Replace common Unicode symbols with crisp ASCII equivalents for Helvetica Type1 encoding
  const normalized = String(raw || '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '*')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00F7/g, '/')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\u2260/g, '!=')
    .replace(/\u221E/g, 'inf')
    .replace(/\u03C0/g, 'pi')
    .replace(/\u03C9/g, 'w')
    .replace(/\u03A9/g, 'Ohm')
    .replace(/\u03BC/g, 'u')
    .replace(/\u0394/g, 'Delta')
    .replace(/\u03B8/g, 'theta')
    .replace(/\u03B1/g, 'alpha')
    .replace(/\u03B2/g, 'beta')
    .replace(/\u03B3/g, 'gamma')
    .replace(/\u03BB/g, 'lambda')
    .replace(/\u03C3/g, 'sigma')
    .replace(/\u03C1/g, 'rho')
    .replace(/\u03B7/g, 'eta')
    .replace(/\u03C6/g, 'phi')
    .replace(/\u221A/g, 'sqrt')
    .replace(/\u222B/g, 'int')
    .replace(/\u2211/g, 'sum')
    .replace(/\u2192/g, '->')
    .replace(/\u00B2/g, '^2')
    .replace(/\u00B3/g, '^3')
    .replace(/[^\x20-\x7E]/g, ' ');

  return normalized
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLine(line: string, maxChars: number): string[] {
  const text = line.replace(/\r/g, '');
  if (text.trim().length === 0) return [''];
  const words = text.split(/\s+/);
  const out: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if ((cur + ' ' + w).length <= maxChars) {
      cur += ' ' + w;
    } else {
      out.push(cur);
      cur = w;
    }
  }
  if (cur) out.push(cur);
  return out;
}

export interface PdfNoteInput {
  title: string;
  examLabel?: string;
  noteType?: string;
  summary?: string;
  body: string;
  updatedAt?: string;
}

export function buildStudyNotePdfBuffer(input: PdfNoteInput): Buffer {
  const pageWidth = 595; // A4
  const pageHeight = 842;
  const marginX = 48;
  const linesPerPage = 44;

  // Prepare wrapped text lines with simple style tags
  type PdfLine = { text: string; font: 'F1' | 'F2'; size: number; color?: string };
  const allLines: PdfLine[] = [];

  if (input.summary) {
    allLines.push({ text: 'OVERVIEW', font: 'F2', size: 11, color: '0.26 0.22 0.79 rg' });
    for (const w of wrapLine(input.summary, 84)) {
      allLines.push({ text: w, font: 'F1', size: 10 });
    }
    allLines.push({ text: '', font: 'F1', size: 10 });
  }

  const rawBodyLines = String(input.body || 'No content available.').split('\n');
  for (const raw of rawBodyLines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      allLines.push({ text: '', font: 'F1', size: 10 });
      continue;
    }
    const isHeading =
      /^#{1,3}\s+/.test(trimmed) ||
      (/^[A-Z0-9][A-Z0-9 &/(),.-]{3,55}:?$/.test(trimmed) && !trimmed.includes('='));
    if (isHeading) {
      const clean = trimmed.replace(/^#{1,3}\s+/, '');
      for (const w of wrapLine(clean, 68)) {
        allLines.push({ text: w, font: 'F2', size: 11.5, color: '0.09 0.13 0.29 rg' });
      }
    } else {
      for (const w of wrapLine(trimmed, 86)) {
        allLines.push({ text: w, font: 'F1', size: 9.8 });
      }
    }
  }

  // Paginate lines
  const pages: PdfLine[][] = [];
  for (let i = 0; i < allLines.length; i += linesPerPage) {
    pages.push(allLines.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) pages.push([{ text: 'Empty study note.', font: 'F1', size: 10 }]);

  // Build PDF objects
  // Obj 1: Catalog, Obj 2: Pages, Obj 3: F1 Helvetica, Obj 4: F2 Helvetica-Bold
  const objects: string[] = [];
  const pageObjNums: number[] = [];
  const contentObjNums: number[] = [];

  let nextObj = 5;
  for (let p = 0; p < pages.length; p++) {
    pageObjNums.push(nextObj++);
    contentObjNums.push(nextObj++);
  }

  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj`);
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj`,
  );
  objects.push(`3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj`);
  objects.push(`4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj`);

  for (let p = 0; p < pages.length; p++) {
    const pNum = pageObjNums[p];
    const cNum = contentObjNums[p];
    const streamCmds: string[] = [];

    // Header band on page 1 (compact bar on subsequent pages)
    if (p === 0) {
      streamCmds.push('0.09 0.13 0.29 rg');
      streamCmds.push(`0 ${pageHeight - 108} ${pageWidth} 108 re f`);
      streamCmds.push('0.98 0.75 0.14 rg');
      streamCmds.push(`0 ${pageHeight - 112} ${pageWidth} 4 re f`);

      streamCmds.push('BT /F2 9 Tf 0.65 0.75 1 rg');
      streamCmds.push(`1 0 0 1 ${marginX} ${pageHeight - 30} Tm (${escapePdfText(`ENGINEERSGURU STUDY NOTES  |  ${(input.examLabel || 'COMPETITIVE EXAMS').toUpperCase()}  |  ${(input.noteType || 'NOTES').toUpperCase()}`)}) Tj ET`);

      const titleWrapped = wrapLine(input.title, 52).slice(0, 2);
      streamCmds.push('BT /F2 16.5 Tf 1 1 1 rg');
      streamCmds.push(`1 0 0 1 ${marginX} ${pageHeight - 58} Tm (${escapePdfText(titleWrapped[0] || input.title)}) Tj ET`);
      if (titleWrapped[1]) {
        streamCmds.push('BT /F2 16.5 Tf 1 1 1 rg');
        streamCmds.push(`1 0 0 1 ${marginX} ${pageHeight - 78} Tm (${escapePdfText(titleWrapped[1])}) Tj ET`);
      }

      streamCmds.push('BT /F1 8.5 Tf 0.8 0.85 0.95 rg');
      const stamp = input.updatedAt ? `Updated: ${input.updatedAt.slice(0, 10)}` : 'EngineersGuru Digital Library';
      streamCmds.push(`1 0 0 1 ${marginX} ${pageHeight - 98} Tm (${escapePdfText(`${stamp}  |  Sample / Revision PDF — preparena-web.vercel.app`)}) Tj ET`);
    } else {
      streamCmds.push('0.09 0.13 0.29 rg');
      streamCmds.push(`0 ${pageHeight - 38} ${pageWidth} 38 re f`);
      streamCmds.push('BT /F2 9.5 Tf 1 1 1 rg');
      streamCmds.push(`1 0 0 1 ${marginX} ${pageHeight - 24} Tm (${escapePdfText(input.title.slice(0, 80))}) Tj ET`);
    }

    // Body lines
    let y = p === 0 ? pageHeight - 138 : pageHeight - 66;
    for (const ln of pages[p]) {
      if (ln.text) {
        const color = ln.color || '0.12 0.16 0.22 rg';
        streamCmds.push(`BT /${ln.font} ${ln.size} Tf ${color}`);
        streamCmds.push(`1 0 0 1 ${marginX} ${y} Tm (${escapePdfText(ln.text)}) Tj ET`);
      }
      y -= ln.font === 'F2' ? 16 : 14;
    }

    // Footer
    streamCmds.push('0.85 0.88 0.92 rg');
    streamCmds.push(`${marginX} 44 ${pageWidth - marginX * 2} 0.8 re f`);
    streamCmds.push('BT /F1 8.2 Tf 0.42 0.47 0.55 rg');
    streamCmds.push(`1 0 0 1 ${marginX} 30 Tm (${escapePdfText('EngineersGuru — Crack Your Dream Govt. & Engineering Exam  |  SAMPLE / REVISION NOTES')}) Tj ET`);
    streamCmds.push('BT /F2 8.2 Tf 0.26 0.22 0.79 rg');
    streamCmds.push(`1 0 0 1 ${pageWidth - marginX - 52} 30 Tm (${escapePdfText(`Page ${p + 1} / ${pages.length}`)}) Tj ET`);

    const streamStr = streamCmds.join('\n');
    const streamBytes = Buffer.byteLength(streamStr, 'utf8');

    objects.push(
      `${pNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cNum} 0 R >>\nendobj`,
    );
    objects.push(
      `${cNum} 0 obj\n<< /Length ${streamBytes} >>\nstream\n${streamStr}\nendstream\nendobj`,
    );
  }

  // Assemble PDF with accurate xref byte offsets
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj + '\n';
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}
