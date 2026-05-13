import { describe, expect, it } from 'vitest';
import { normalizeNumberInput } from './numberInput';

describe('normalizeNumberInput', () => {
  it('clamps negative values to the minimum', () => {
    expect(normalizeNumberInput('-5', 0)).toBe(0);
  });

  it('allows negative values when the field permits them', () => {
    expect(normalizeNumberInput('-0.05', -10)).toBe(-0.05);
  });

  it('keeps blank input editable', () => {
    expect(normalizeNumberInput('', 0)).toBe('');
  });
});
