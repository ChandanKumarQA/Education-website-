import { grade } from '../src/modules/tests/grading';
import { verifyCheckoutSignature, hmacHex } from '../src/modules/payments/razorpay';

describe('grading', () => {
  it('applies negative marking and ignores unattempted', () => {
    const r = grade([
      { questionId: 'a', correctOptionId: '1', selectedOptionId: '1' },
      { questionId: 'b', correctOptionId: '2', selectedOptionId: '9' },
      { questionId: 'c', correctOptionId: '3', selectedOptionId: null },
    ], 4, 1);
    expect(r).toEqual({ score: 3, correct: 1, wrong: 1, unattempted: 1, accuracy: 50 });
  });
});
describe('razorpay signature', () => {
  it('accepts valid, rejects tampered', () => {
    const sig = hmacHex('secret', 'order_1|pay_1');
    expect(verifyCheckoutSignature('order_1', 'pay_1', sig, 'secret')).toBe(true);
    expect(verifyCheckoutSignature('order_1', 'pay_2', sig, 'secret')).toBe(false);
  });
});
