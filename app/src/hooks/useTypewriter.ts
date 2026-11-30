import { useEffect, useRef, useState } from 'react';
import { useReduceMotion } from './useReduceMotion';

const CHARS_PER_TICK = 1;
const TICK_MS = 28;

/**
 * Reveals `text` a few characters at a time instead of snapping it in all at
 * once, for a "typing" feel on assistant replies. Catches up instantly to
 * whatever `text` already is whenever `active` is false (streaming finished,
 * or reduce-motion is on), so a finished/retried message never gets stuck
 * mid-reveal or replays from scratch.
 */
export function useTypewriter(text: string, active: boolean): string {
  const reduceMotion = useReduceMotion();
  const [shown, setShown] = useState(active && !reduceMotion ? '' : text);
  const shownLenRef = useRef(shown.length);

  useEffect(() => {
    if (!active || reduceMotion) {
      shownLenRef.current = text.length;
      setShown(text);
      return;
    }
    // Never re-reveal from zero when more text streams in - only the newly
    // arrived tail animates in, already-shown text stays put.
    if (shownLenRef.current > text.length) shownLenRef.current = text.length;

    const interval = setInterval(() => {
      shownLenRef.current = Math.min(text.length, shownLenRef.current + CHARS_PER_TICK);
      setShown(text.slice(0, shownLenRef.current));
      if (shownLenRef.current >= text.length) clearInterval(interval);
    }, TICK_MS);
    return () => clearInterval(interval);
  }, [text, active, reduceMotion]);

  return shown;
}
