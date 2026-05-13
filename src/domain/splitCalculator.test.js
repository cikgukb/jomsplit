import { describe, expect, it } from 'vitest';
import { calculateSettlements, cents } from './splitCalculator';

const participants = [
  { id: 'p1', name: 'Amir' },
  { id: 'p2', name: 'Aina' },
  { id: 'p3', name: 'Farid' },
];

describe('calculateSettlements', () => {
  it('splits individual and shared items using integer cents', () => {
    const settlements = calculateSettlements({
      participants,
      items: [
        { id: 'i1', amount: 10, shares: ['p1'] },
        { id: 'i2', amount: 9, shares: ['p1', 'p2', 'p3'] },
      ],
      taxAmount: 0,
      serviceAmount: 0,
      roundingAmount: 0,
      paymentStates: {},
    });

    expect(settlements.map((settlement) => settlement.subtotal)).toEqual([1300, 300, 300]);
  });

  it('allocates tax, service, and rounding while preserving the grand total', () => {
    const settlements = calculateSettlements({
      participants,
      items: [
        { id: 'i1', amount: 10.01, shares: ['p1', 'p2', 'p3'] },
        { id: 'i2', amount: 20.02, shares: ['p1'] },
      ],
      taxAmount: 1.23,
      serviceAmount: 2.34,
      roundingAmount: 0.01,
      paymentStates: {},
    });

    const grandTotal = cents(10.01) + cents(20.02) + cents(1.23) + cents(2.34) + cents(0.01);
    expect(settlements.reduce((sum, settlement) => sum + settlement.total, 0)).toBe(grandTotal);
  });

  it('keeps manual and provider payment provenance visible', () => {
    const settlements = calculateSettlements({
      participants,
      items: [{ id: 'i1', amount: 15, shares: ['p1', 'p2', 'p3'] }],
      taxAmount: 0,
      serviceAmount: 0,
      roundingAmount: 0,
      paymentStates: { p1: 'paid', p2: 'manual_paid' },
    });

    expect(settlements.map((settlement) => settlement.status)).toEqual(['paid', 'manual_paid', 'ready']);
  });
});
