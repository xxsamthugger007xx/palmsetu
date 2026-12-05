import { describe, expect, it } from 'vitest';
import { chandraBala, describeDayForPrompt, taraBala } from './dayStrength';
import { isDayQuestion } from '../assistant/responseBuilder';
import { describeChoghadiyaForPrompt } from './choghadiya';

describe('day strength', () => {
  it('counts Chandra Bala from the birth Moon sign', () => {
    expect(chandraBala('Cancer', 'Cancer')).toEqual({ position: 1, verdict: 'supportive' });
    expect(chandraBala('Cancer', 'Libra')).toEqual({ position: 4, verdict: 'draining' });
    expect(chandraBala('Cancer', 'Aquarius')?.verdict).toBe('difficult (Chandrashtama)');
  });

  it('counts Tara Bala from the birth nakshatra in groups of nine', () => {
    expect(taraBala('Ashwini', 'Ashwini')?.name).toBe('Janma');
    expect(taraBala('Ashwini', 'Bharani')?.name).toBe('Sampat');
    expect(taraBala('Ashwini', 'Magha')?.name).toBe('Janma'); // the 10th star starts the next group
    expect(taraBala('Revati', 'Ashwini')?.name).toBe('Sampat'); // wraps round
  });

  it('includes the computed facts and the editable guide', () => {
    const text = describeDayForPrompt({ moonSign: 'Cancer', nakshatra: 'Ashlesha' }, new Date('2026-12-06T10:00:00Z'), 'Asia/Kolkata');
    expect(text).toContain('Chandra Bala from the birth Moon sign Cancer');
    expect(text).toContain('Tara Bala from the birth nakshatra Ashlesha');
    expect(text).toContain('HOW TO JUDGE A PARTICULAR DAY');
  });

  it('treats near-term questions as day questions, not years-ahead predictions', () => {
    expect(isDayQuestion('How will my meeting go today?')).toBe(true);
    expect(isDayQuestion('will my interview tomorrow go well')).toBe(true);
    expect(isDayQuestion('I have a call at 4pm')).toBe(true);
    expect(isDayQuestion('When will I get married?')).toBe(false);
  });

  it('shows the schedule of the user calendar day even before dawn (2:30 AM in India)', () => {
    const text = describeChoghadiyaForPrompt(new Date('2026-12-05T21:00:00Z'), 28.61, 77.2, 'Asia/Kolkata')!;
    expect(text).toContain('TODAY (12/6/2026)');
    expect(text.split('TOMORROW')[0]).toContain('9:36 AM-10:54 AM: Labh');
  });
});
