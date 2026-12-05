import { describe, it, expect } from 'vitest';
import { calculateGrahaMilan } from './grahaMilan';
import { makeFacts } from './testHelpers';

describe('Graha Milan', () => {
  it('category maxPoints sum to exactly 30', () => {
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0 });
    const b = makeFacts('B', { moonSign: 'Taurus', moonNakshatraIndex: 3 });
    const result = calculateGrahaMilan(a, b);
    expect(result.categories.reduce((s, c) => s + c.maxPoints, 0)).toBe(30);
  });

  it('scores full marks for an exact conjunction between the named planets', () => {
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0, planetLongitudes: { Venus: 50 } });
    const b = makeFacts('B', { moonSign: 'Taurus', moonNakshatraIndex: 3, planetLongitudes: { Mars: 50 } });
    const result = calculateGrahaMilan(a, b);
    const venusMars = result.categories.find((c) => c.name.startsWith('Venus-Mars'))!;
    expect(venusMars.result.available).toBe(true);
    expect((venusMars.result as any).obtainedPoints).toBe(8);
  });

  it('marks Atmakaraka unavailable when either profile lacks a known birth time, and excludes it from totalObtained/unavailableMax bookkeeping', () => {
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0, birthTimeKnown: false });
    const b = makeFacts('B', { moonSign: 'Taurus', moonNakshatraIndex: 3, birthTimeKnown: true });
    const result = calculateGrahaMilan(a, b);
    const atmakaraka = result.categories.find((c) => c.name.startsWith('Atmakaraka'))!;
    expect(atmakaraka.result.available).toBe(false);
    if (!atmakaraka.result.available) {
      expect(atmakaraka.result.reason).toContain('exact birth time');
    }
    expect(result.unavailableMax).toBe(4);
  });

  it('computes Atmakaraka and scores full marks when both charts share the same Atmakaraka planet', () => {
    // Both charts' highest-degree-in-sign planet among Sun..Saturn is Venus here.
    const a = makeFacts('A', {
      moonSign: 'Aries', moonNakshatraIndex: 0,
      planetLongitudes: { Sun: 1, Moon: 2, Mars: 3, Mercury: 4, Jupiter: 5, Venus: 29, Saturn: 6 },
    });
    const b = makeFacts('B', {
      moonSign: 'Taurus', moonNakshatraIndex: 3,
      planetLongitudes: { Sun: 31, Moon: 32, Mars: 33, Mercury: 34, Jupiter: 35, Venus: 59, Saturn: 36 },
    });
    const result = calculateGrahaMilan(a, b);
    const atmakaraka = result.categories.find((c) => c.name.startsWith('Atmakaraka'))!;
    expect(atmakaraka.result.available).toBe(true);
    if (atmakaraka.result.available) {
      expect(atmakaraka.result.obtainedPoints).toBe(4);
      expect(atmakaraka.result.basis).toContain('Venus');
    }
  });
});
