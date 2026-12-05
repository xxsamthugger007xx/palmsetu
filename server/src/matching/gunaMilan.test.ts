import { describe, it, expect } from 'vitest';
import { calculateGunaMilan } from './gunaMilan';
import { makeFacts } from './testHelpers';

function koota(result: ReturnType<typeof calculateGunaMilan>, name: string) {
  const k = result.kootas.find((x) => x.name === name);
  if (!k) throw new Error(`missing koota ${name}`);
  return k;
}

describe('Guna Milan kootas', () => {
  it('Varna: Brahmin (A) vs Shudra (B) scores 1; reversed scores 0', () => {
    const a = makeFacts('A', { moonSign: 'Cancer', moonNakshatraIndex: 0 }); // Brahmin
    const b = makeFacts('B', { moonSign: 'Gemini', moonNakshatraIndex: 1 }); // Shudra
    expect(koota(calculateGunaMilan(a, b), 'Varna').obtainedPoints).toBe(1);
    expect(koota(calculateGunaMilan(b, a), 'Varna').obtainedPoints).toBe(0);
  });

  it('Vashya: same group scores full 2; incompatible groups score 0', () => {
    const aries = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0 });
    const aries2 = makeFacts('B', { moonSign: 'Aries', moonNakshatraIndex: 1 });
    expect(koota(calculateGunaMilan(aries, aries2), 'Vashya').obtainedPoints).toBe(2);

    const leo = makeFacts('B', { moonSign: 'Leo', moonNakshatraIndex: 1 });
    expect(koota(calculateGunaMilan(aries, leo), 'Vashya').obtainedPoints).toBe(0);
  });

  it('Tara: same nakshatra (Janma position both directions) is fully inauspicious -> 0/3', () => {
    const a = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0 });
    const b = makeFacts('B', { moonSign: 'Aries', moonNakshatraIndex: 0 });
    expect(koota(calculateGunaMilan(a, b), 'Tara').obtainedPoints).toBe(0);
  });

  it('Yoni: same animal (different nakshatra) scores 4; enemy pair scores 0; friend pair scores 3', () => {
    const elephantA = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 1 }); // Elephant
    const elephantB = makeFacts('B', { moonSign: 'Aries', moonNakshatraIndex: 26 }); // Elephant
    expect(koota(calculateGunaMilan(elephantA, elephantB), 'Yoni').obtainedPoints).toBe(4);

    const horse = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0 }); // Horse
    const buffalo = makeFacts('B', { moonSign: 'Aries', moonNakshatraIndex: 12 }); // Buffalo (enemy of Horse)
    expect(koota(calculateGunaMilan(horse, buffalo), 'Yoni').obtainedPoints).toBe(0);

    const horseFriend = makeFacts('B', { moonSign: 'Aries', moonNakshatraIndex: 1 }); // Elephant (friend of Horse)
    expect(koota(calculateGunaMilan(horse, horseFriend), 'Yoni').obtainedPoints).toBe(3);
  });

  it('Graha Maitri: mutually friendly Moon-sign lords score 5; one neutral/one enemy scores 0.5', () => {
    const cancer = makeFacts('A', { moonSign: 'Cancer', moonNakshatraIndex: 0 }); // lord Moon
    const leo = makeFacts('B', { moonSign: 'Leo', moonNakshatraIndex: 1 }); // lord Sun (mutual friend of Moon)
    expect(koota(calculateGunaMilan(cancer, leo), 'Graha Maitri').obtainedPoints).toBe(5);

    const capricorn = makeFacts('B', { moonSign: 'Capricorn', moonNakshatraIndex: 1 }); // lord Saturn (enemy of Moon)
    expect(koota(calculateGunaMilan(cancer, capricorn), 'Graha Maitri').obtainedPoints).toBe(0.5);
  });

  it('Gana: Deva vs Rakshasa scores 1 (asymmetric groom/bride table)', () => {
    const deva = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0 });
    const rakshasa = makeFacts('B', { moonSign: 'Aries', moonNakshatraIndex: 2 });
    expect(koota(calculateGunaMilan(deva, rakshasa), 'Gana').obtainedPoints).toBe(1);
  });

  it('Bhakoot: good sign distance scores full 7; bad distance with enemy lords scores 0', () => {
    const aries = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0 });
    const gemini = makeFacts('B', { moonSign: 'Gemini', moonNakshatraIndex: 1 }); // distance 3 - good
    expect(koota(calculateGunaMilan(aries, gemini), 'Bhakoot').obtainedPoints).toBe(7);

    const virgo = makeFacts('B', { moonSign: 'Virgo', moonNakshatraIndex: 1 }); // distance 6 - bad, Mars/Mercury are enemies
    expect(koota(calculateGunaMilan(aries, virgo), 'Bhakoot').obtainedPoints).toBe(0);
  });

  it('Nadi: same Nadi scores 0/8 (and is the same rule Nadi Dosha reuses); different Nadi scores 8', () => {
    const ashwini = makeFacts('A', { moonSign: 'Aries', moonNakshatraIndex: 0 }); // Adi
    const ashwini2 = makeFacts('B', { moonSign: 'Aries', moonNakshatraIndex: 0 }); // Adi
    expect(koota(calculateGunaMilan(ashwini, ashwini2), 'Nadi').obtainedPoints).toBe(0);

    const bharani = makeFacts('B', { moonSign: 'Aries', moonNakshatraIndex: 1 }); // Madhya
    expect(koota(calculateGunaMilan(ashwini, bharani), 'Nadi').obtainedPoints).toBe(8);
  });

  it('totals sum each koota maxPoints to exactly 36 and totalObtained never exceeds it', () => {
    const a = makeFacts('A', { moonSign: 'Cancer', moonNakshatraIndex: 3 });
    const b = makeFacts('B', { moonSign: 'Scorpio', moonNakshatraIndex: 17 });
    const result = calculateGunaMilan(a, b);
    expect(result.kootas.reduce((s, k) => s + k.maxPoints, 0)).toBe(36);
    expect(result.totalObtained).toBeLessThanOrEqual(36);
    expect(result.totalObtained).toBeGreaterThanOrEqual(0);
  });
});
