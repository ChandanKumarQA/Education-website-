export interface MCQQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface DummyTest {
  id: string;
  title: string;
  seriesName: string;
  courseName: 'Digital Electronics' | 'SystemVerilog';
  subject: string;
  durationMin: number;
  marksPerQuestion: number;
  negativeMarks: number;
  accessType: 'FREE' | 'PAID';
  questions: MCQQuestion[];
}

function makeQuestions(prefix: string, pairs: Array<[string, [string, string, string, string], number, string]>): MCQQuestion[] {
  return pairs.map(([question, options, correctIndex, explanation], idx) => ({
    id: `${prefix}-q${idx + 1}`,
    question,
    options,
    correctIndex,
    explanation,
  }));
}

const DE_NUMBER_SYSTEMS = makeQuestions('de-ns', [
  ['What is the binary equivalent of decimal 10?', ['1000', '1010', '1100', '1110'], 1, '10 in binary is 8 + 2 = 1010.'],
  ['How many bits are present in one byte?', ['4', '8', '16', '32'], 1, '1 byte equals 8 bits.'],
  ['What is the hexadecimal equivalent of binary 1111?', ['E', 'F', '10', 'D'], 1, '1111 in binary = 15 in decimal = F in hex.'],
  ['Which number system has base 8?', ['Binary', 'Octal', 'Decimal', 'Hexadecimal'], 1, 'Octal uses base 8 (digits 0–7).'],
  ['What is the 2s complement of binary 0101 (4-bit)?', ['1010', '1011', '1100', '0110'], 1, 'Invert 0101 -> 1010, add 1 -> 1011.'],
  ['Decimal 25 in binary is:', ['11001', '10101', '11010', '10011'], 0, '16 + 8 + 1 = 25 -> 11001.'],
  ['Which code is a unit-distance code?', ['BCD', 'Gray Code', 'ASCII', 'Excess-3'], 1, 'Gray code changes only 1 bit between consecutive values.'],
  ['What is the base of the hexadecimal system?', ['2', '8', '10', '16'], 3, 'Hexadecimal is base 16.'],
  ['How many unique values can 4 bits represent?', ['8', '16', '32', '4'], 1, '2^4 = 16 unique values.'],
  ['BCD stands for:', ['Binary Coded Decimal', 'Bitwise Code Data', 'Binary Carry Digit', 'Base Coded Decimal'], 0, 'BCD = Binary Coded Decimal.'],
]);

const SV_DATA_TYPES = makeQuestions('sv-dt', [
  ['Which data type is a 4-state data type in SystemVerilog?', ['bit', 'logic', 'int', 'byte'], 1, 'logic is 4-state (0, 1, X, Z).'],
  ['Which keyword is used to declare a random variable?', ['rand', 'random', 'constraint', 'automatic'], 0, 'rand or randc declares random variables.'],
  ['What is the default value of a 2-state `int` in SystemVerilog?', ['X', 'Z', '0', '1'], 2, '2-state types initialize to 0.'],
  ['Which type is a 32-bit signed 2-state integer?', ['integer', 'int', 'logic', 'reg'], 1, 'int is 32-bit signed 2-state.'],
  ['Which keyword defines a fixed-size array?', ['int arr[4]', 'int arr[]', 'int arr[$]', 'int arr[string]'], 0, 'int arr[4] is a packed/unpacked fixed-size array.'],
  ['`string` in SystemVerilog is:', ['Fixed-size', 'Dynamic', '4-state', 'Signed'], 1, 'SystemVerilog string is dynamically sized.'],
  ['Which data type represents a queue?', ['int q[$]', 'int q[]', 'int q[int]', 'int q[8]'], 0, '[$] denotes a queue.'],
  ['`byte` in SystemVerilog is:', ['8-bit signed', '8-bit unsigned', '16-bit signed', '4-state'], 0, 'byte is 8-bit signed 2-state.'],
  ['Which keyword creates an enumerated type?', ['typedef', 'enum', 'struct', 'union'], 1, 'enum defines enumerated types.'],
  ['`void` function return type means:', ['Returns 0', 'Returns X', 'Returns nothing', 'Returns bit'], 2, 'void functions do not return a value.'],
]);

export const DUMMY_TESTS: DummyTest[] = [
  {
    id: 'test-001',
    title: 'Test 1: Number Systems',
    seriesName: 'Digital Electronics Practice Tests',
    courseName: 'Digital Electronics',
    subject: 'Digital Electronics',
    durationMin: 15,
    marksPerQuestion: 2,
    negativeMarks: 0.5,
    accessType: 'FREE',
    questions: DE_NUMBER_SYSTEMS,
  },
  {
    id: 'test-002',
    title: 'Test 2: Boolean Algebra',
    seriesName: 'Digital Electronics Practice Tests',
    courseName: 'Digital Electronics',
    subject: 'Digital Electronics',
    durationMin: 15,
    marksPerQuestion: 2,
    negativeMarks: 0.5,
    accessType: 'PAID',
    questions: DE_NUMBER_SYSTEMS,
  },
  {
    id: 'test-003',
    title: 'Test 3: Logic Gates',
    seriesName: 'Digital Electronics Practice Tests',
    courseName: 'Digital Electronics',
    subject: 'Digital Electronics',
    durationMin: 15,
    marksPerQuestion: 2,
    negativeMarks: 0.5,
    accessType: 'PAID',
    questions: DE_NUMBER_SYSTEMS,
  },
  {
    id: 'test-004',
    title: 'Mock Test 1: Digital Electronics Full',
    seriesName: 'Digital Electronics Mock Tests',
    courseName: 'Digital Electronics',
    subject: 'Digital Electronics',
    durationMin: 30,
    marksPerQuestion: 4,
    negativeMarks: 1,
    accessType: 'PAID',
    questions: DE_NUMBER_SYSTEMS,
  },
  {
    id: 'sv-001',
    title: 'Test 1: Data Types',
    seriesName: 'SystemVerilog Practice Tests',
    courseName: 'SystemVerilog',
    subject: 'SystemVerilog',
    durationMin: 15,
    marksPerQuestion: 2,
    negativeMarks: 0.5,
    accessType: 'FREE',
    questions: SV_DATA_TYPES,
  },
  {
    id: 'sv-002',
    title: 'Test 2: Arrays & Queues',
    seriesName: 'SystemVerilog Practice Tests',
    courseName: 'SystemVerilog',
    subject: 'SystemVerilog',
    durationMin: 15,
    marksPerQuestion: 2,
    negativeMarks: 0.5,
    accessType: 'PAID',
    questions: SV_DATA_TYPES,
  },
  {
    id: 'sv-003',
    title: 'Test 3: Classes and Objects',
    seriesName: 'SystemVerilog Practice Tests',
    courseName: 'SystemVerilog',
    subject: 'SystemVerilog',
    durationMin: 15,
    marksPerQuestion: 2,
    negativeMarks: 0.5,
    accessType: 'PAID',
    questions: SV_DATA_TYPES,
  },
  {
    id: 'sv-004',
    title: 'UVM Mock Test 1',
    seriesName: 'UVM Mock Tests',
    courseName: 'SystemVerilog',
    subject: 'UVM',
    durationMin: 30,
    marksPerQuestion: 4,
    negativeMarks: 1,
    accessType: 'PAID',
    questions: SV_DATA_TYPES,
  },
];
