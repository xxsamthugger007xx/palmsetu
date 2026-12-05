import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { questionsApi } from '../services/questionsApi';

/**
 * Question packs, match packs and the Soulmate Sketch are paid through Razorpay. Google Play requires its own billing
 * for digital items sold inside an app, so the Android app neither sells nor advertises them.
 */
export const SELLS_PAID_EXTRAS = Platform.OS !== 'android';

/** Whether to show the features that are only available by buying them. The owner's test access shows them everywhere. */
export function usePaidExtrasVisible(): boolean {
  const [owner, setOwner] = useState(false);
  useFocusEffect(useCallback(() => {
    if (SELLS_PAID_EXTRAS) return;
    questionsApi.getBalance().then((b) => setOwner(!!b.ownerAccess)).catch(() => {});
  }, []));
  return SELLS_PAID_EXTRAS || owner;
}
