/**
 * Meditation is hidden until its audio exists: every session still has no recording, and showing (or selling) silent
 * sessions would mislead people. To bring it back: upload audio, wire expo-audio in MeditationPlayerScreen, then set
 * this to true and restore the paywall line that mentions guided meditations.
 */
export const MEDITATION_AVAILABLE: boolean = false;
