'use client';

import { Download, FileText } from 'lucide-react';

export const QUESTION_BANK_SAMPLE_CSV = [
  'code,type,stem_en,stem_hi,option_a,option_b,option_c,option_d,correct,explanation,difficulty,marks,negative_marks',
  'EG-MCQ-001,single_mcq,"What is the SI unit of electrical resistance?","विद्युत प्रतिरोध का SI मात्रक क्या है?",Ampere,Ohm,Volt,Watt,B,"By Ohm\'s law R = V/I, SI unit of resistance is Ohm.",1,1,0.33',
  'EG-MCQ-002,single_mcq,"Which gas is most abundant in Earth\'s atmosphere?","पृथ्वी के वायुमंडल में कौन सी गैस सबसे अधिक है?",Oxygen,Carbon Dioxide,Nitrogen,Argon,C,"Nitrogen makes up about 78% of dry air.",1,1,0.33',
  'EG-NUM-003,numerical,"Calculate current (in A) for 12 V across a 4 ohm resistor.","4 ओम प्रतिरोध पर 12 V वोल्टेज के लिए धारा (A में) निकालें।",,,,,3,"Using I = V / R = 12 / 4 = 3 A.",2,2,0',
].join('\n');

export const TEST_BULK_SAMPLE_CSV = [
  'type,stem,option_a,option_b,option_c,option_d,correct,explanation,marks,negative_marks,tolerance,partial_credit',
  'MCQ,"What is Ohm\'s Law?",V=IR,V=I/R,P=VI,Q=CV,A,"Voltage equals current times resistance.",1,0.33,,false',
  'MSQ,"Which of the following are universal logic gates?",NAND,AND,NOR,XOR,"A,C","NAND and NOR can implement any boolean function.",2,0,,true',
  'NAT,"Find load current (in A) for 12 V across a 4 ohm resistor.",,,,,3,"I = V / R = 12 / 4 = 3 A.",2,0,0.05,false',
].join('\n');

interface CsvGuideBoxProps {
  variant: 'bank' | 'test';
  onLoadExample: (csv: string) => void;
}

export default function CsvGuideBox({ variant, onLoadExample }: CsvGuideBoxProps) {
  const sample = variant === 'bank' ? QUESTION_BANK_SAMPLE_CSV : TEST_BULK_SAMPLE_CSV;
  const filename = variant === 'bank' ? 'sample-question-bank.csv' : 'sample-test-questions.csv';

  function downloadSample() {
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-2 rounded-lg border border-indigo-100 bg-indigo-50/60 p-3 text-[11px] leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-bold text-secondary dark:text-white">
          CSV Format Guide (Excel/Sheets → Save as CSV UTF-8):
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={downloadSample}
            className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-white px-2.5 py-1 text-[10px] font-bold text-primary hover:bg-primary/5 dark:bg-slate-900"
          >
            <Download className="h-3 w-3" /> Download Sample CSV
          </button>
          <button
            type="button"
            onClick={() => onLoadExample(sample)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
          >
            <FileText className="h-3 w-3" /> Load Example
          </button>
        </div>
      </div>

      {variant === 'bank' ? (
        <div className="grid grid-cols-1 gap-x-4 gap-y-0.5 sm:grid-cols-2 lg:grid-cols-3">
          <p><code className="font-mono font-bold text-primary">code</code> * — Unique ID (e.g. <code>EG-MCQ-001</code>)</p>
          <p><code className="font-mono font-bold text-primary">type</code> — <code>single_mcq</code> ya <code>numerical</code></p>
          <p><code className="font-mono font-bold text-primary">stem_en</code> * — English question</p>
          <p><code className="font-mono font-bold text-primary">stem_hi</code> — Hindi question (optional)</p>
          <p><code className="font-mono font-bold text-primary">option_a..d</code> — 2–4 MCQ options</p>
          <p><code className="font-mono font-bold text-primary">correct</code> * — <code>A/B/C/D</code> ya number</p>
          <p><code className="font-mono font-bold text-primary">explanation</code> * — Solution</p>
          <p><code className="font-mono font-bold text-primary">difficulty</code> — <code>1</code> Easy, <code>2</code> Med, <code>3</code> Hard</p>
          <p><code className="font-mono font-bold text-primary">marks / negative_marks</code> — e.g. <code>1</code> / <code>0.33</code></p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-4 gap-y-0.5 sm:grid-cols-2 lg:grid-cols-3">
          <p><code className="font-mono font-bold text-primary">type</code> — <code>MCQ</code>, <code>MSQ</code>, ya <code>NAT</code></p>
          <p><code className="font-mono font-bold text-primary">stem</code> * — Question text</p>
          <p><code className="font-mono font-bold text-primary">option_a..d</code> — MCQ/MSQ options</p>
          <p><code className="font-mono font-bold text-primary">correct</code> * — <code>A</code>, <code>&quot;A,C&quot;</code>, ya number</p>
          <p><code className="font-mono font-bold text-primary">explanation</code> — Solution (recommended)</p>
          <p><code className="font-mono font-bold text-primary">marks / negative_marks</code> — e.g. <code>1</code> / <code>0.33</code> (exact 1/3)</p>
          <p><code className="font-mono font-bold text-primary">tolerance</code> — NAT margin (e.g. <code>0.05</code>)</p>
          <p><code className="font-mono font-bold text-primary">partial_credit</code> — <code>true</code> / <code>false</code></p>
        </div>
      )}
    </div>
  );
}
