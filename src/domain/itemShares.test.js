import { describe, expect, it } from 'vitest';
import { normalizeItemForMode, toggleItemShare } from './itemShares';

describe('item share rules', () => {
  it('keeps individual items assigned to one participant at a time', () => {
    const item = { id: 'i1', mode: 'individual', shares: ['p1'] };

    expect(toggleItemShare(item, 'p2').shares).toEqual(['p2']);
  });

  it('allows shared items to have multiple participants', () => {
    const item = { id: 'i1', mode: 'shared', shares: ['p1'] };

    expect(toggleItemShare(item, 'p2').shares).toEqual(['p1', 'p2']);
  });

  it('collapses multiple shares when switching back to individual mode', () => {
    const item = { id: 'i1', mode: 'shared', shares: ['p1', 'p2', 'p3'] };

    expect(normalizeItemForMode(item, 'individual')).toMatchObject({
      mode: 'individual',
      shares: ['p1'],
    });
  });
});
