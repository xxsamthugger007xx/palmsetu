import { describe, expect, it } from 'vitest';
import { detectTarotCard } from './intentDetection';

describe('detectTarotCard does not hijack astrology questions', () => {
  it('ignores card names inside other words or used as everyday/astrology words', () => {
    expect(detectTarotCard('Should I start a business this year?')).toBeNull();
    expect(detectTarotCard('What are my biggest strengths?')).toBeNull();
    expect(detectTarotCard('What does the Moon in my chart say about my mind?')).toBeNull();
    expect(detectTarotCard('Is the Sun strong in my chart?')).toBeNull();
  });
  it('still finds real tarot questions', () => {
    expect(detectTarotCard('I drew the Star card today, what does it mean?')?.name).toBe('The Star');
    expect(detectTarotCard('What does the Ace of Wands mean?')?.name).toMatch(/Ace of Wands/i);
  });
});
