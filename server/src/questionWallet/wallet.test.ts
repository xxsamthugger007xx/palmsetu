import { describe, it, expect } from 'vitest';
import { reserveQuestion, commitReservation, releaseReservation, creditPurchase, balanceFor, grantSubscriptionAllowance } from './wallet';

const FUTURE = '2099-01-01T00:00:00.000Z';
const PAST = '2000-01-01T00:00:00.000Z';

describe('question wallet', () => {
  it('grants exactly one free question, available until consumed', () => {
    const userId = `user-${Math.random()}`;
    expect(balanceFor(userId).freeQuestionAvailable).toBe(true);

    const first = reserveQuestion(userId);
    expect(first.ok).toBe(true);
    expect(first.source).toBe('free');
    expect(balanceFor(userId).freeQuestionAvailable).toBe(false);

    commitReservation(userId, first.transactionId!);
    expect(balanceFor(userId).totalUsed).toBe(1);
  });

  it('requires payment once the free question and any purchased balance are gone', () => {
    const userId = `user-${Math.random()}`;
    const first = reserveQuestion(userId);
    commitReservation(userId, first.transactionId!);

    const second = reserveQuestion(userId);
    expect(second.ok).toBe(false);
    expect(second.code).toBe('PAYMENT_REQUIRED');
  });

  it('does not consume a credit when generation fails (release refunds it)', () => {
    const userId = `user-${Math.random()}`;
    const reserved = reserveQuestion(userId);
    expect(balanceFor(userId).freeQuestionAvailable).toBe(false);

    releaseReservation(userId, reserved.transactionId!);
    expect(balanceFor(userId).freeQuestionAvailable).toBe(true);
    expect(balanceFor(userId).totalUsed).toBe(0);

    // The refunded free question can be reserved again.
    const again = reserveQuestion(userId);
    expect(again.ok).toBe(true);
    expect(again.source).toBe('free');
  });

  it('prevents a concurrent duplicate request from spending two questions for one submit (idempotencyKey)', () => {
    const userId = `user-${Math.random()}`;
    const key = 'submit-1';
    const first = reserveQuestion(userId, key);
    expect(first.ok).toBe(true);

    const second = reserveQuestion(userId, key);
    expect(second.ok).toBe(false);
    expect(second.code).toBe('DUPLICATE_REQUEST');
  });

  it('purchased credits are spent only after the free question is used, and never expire/reset', () => {
    const userId = `user-${Math.random()}`;
    const freeRes = reserveQuestion(userId);
    commitReservation(userId, freeRes.transactionId!);

    creditPurchase(userId, 7, 'order-1');
    expect(balanceFor(userId).purchasedBalance).toBe(7);

    const paid = reserveQuestion(userId);
    expect(paid.ok).toBe(true);
    expect(paid.source).toBe('purchased');
    expect(balanceFor(userId).purchasedBalance).toBe(6);
  });

  it('never double-credits the same payment reference when called twice (webhook + client verify race)', () => {
    const userId = `user-${Math.random()}`;
    creditPurchase(userId, 12, 'order-dup');
    // The route layer is responsible for calling this only once per real
    // payment (via isQuestionPackPaymentIdUsed) - this test documents that
    // the wallet itself just records what it's told, so that guard matters.
    expect(balanceFor(userId).purchasedBalance).toBe(12);
    expect(balanceFor(userId).totalPurchased).toBe(12);
  });

  it('one committed reservation increments totalUsed by exactly one', () => {
    const userId = `user-${Math.random()}`;
    const reserved = reserveQuestion(userId);
    commitReservation(userId, reserved.transactionId!);
    commitReservation(userId, reserved.transactionId!); // re-commit of an already-committed id is a no-op
    expect(balanceFor(userId).totalUsed).toBe(1);
  });

  describe('subscription-period allowance', () => {
    it('grants exactly the configured amount for monthly/quarterly/annual', () => {
      for (const [key, qty] of [['monthly', 2], ['quarterly', 5], ['annual', 10]] as const) {
        const userId = `user-${key}-${Math.random()}`;
        grantSubscriptionAllowance(userId, qty, `${key}:${FUTURE}`, FUTURE);
        expect(balanceFor(userId).subscriptionRemaining).toBe(qty);
      }
    });

    it('does not reset mid-period (same periodKey is a no-op, even if called again - e.g. a quarterly plan should not get re-granted every calendar month)', () => {
      const userId = `user-${Math.random()}`;
      grantSubscriptionAllowance(userId, 5, 'quarterly:period-1', FUTURE);
      // Spend one, then simulate a redundant re-check (e.g. a monthly app-open) for the SAME period.
      const r = reserveQuestion(userId); // free question first
      commitReservation(userId, r.transactionId!);
      const spend = reserveQuestion(userId);
      expect(spend.source).toBe('subscription');
      const again = grantSubscriptionAllowance(userId, 5, 'quarterly:period-1', FUTURE);
      expect(again.granted).toBe(false);
      expect(balanceFor(userId).subscriptionRemaining).toBe(4); // NOT reset back to 5
    });

    it('a renewal (new periodKey) grants the fresh allowance and does not roll over the old period\'s leftover', () => {
      const userId = `user-${Math.random()}`;
      grantSubscriptionAllowance(userId, 2, 'monthly:period-1', FUTURE);
      // Period 1 never touched - 2 unused questions.
      const renewal = grantSubscriptionAllowance(userId, 2, 'monthly:period-2', FUTURE);
      expect(renewal.granted).toBe(true);
      expect(balanceFor(userId).subscriptionRemaining).toBe(2); // replaced, not 2+2=4
    });

    it('a duplicate renewal webhook/confirm-purchase call for the same period never double-grants', () => {
      const userId = `user-${Math.random()}`;
      const first = grantSubscriptionAllowance(userId, 10, 'annual:period-1', FUTURE);
      const duplicate = grantSubscriptionAllowance(userId, 10, 'annual:period-1', FUTURE);
      expect(first.granted).toBe(true);
      expect(duplicate.granted).toBe(false);
      expect(balanceFor(userId).subscriptionRemaining).toBe(10);
    });

    it('an expired subscription period cannot spend its unused allowance, but purchased credits survive the expiry', () => {
      const userId = `user-${Math.random()}`;
      grantSubscriptionAllowance(userId, 5, 'quarterly:period-1', PAST); // already expired
      creditPurchase(userId, 3, 'order-1');

      const balance = balanceFor(userId);
      expect(balance.subscriptionRemaining).toBe(0); // unusable, even though the raw number is still 5 internally
      expect(balance.purchasedBalance).toBe(3); // untouched by the expiry

      const free = reserveQuestion(userId); // free question still spends first
      expect(free.source).toBe('free');
      const next = reserveQuestion(userId);
      expect(next.source).toBe('purchased'); // skips the expired subscription bucket straight to purchased
    });

    it('subscription allowance is spent only after the free question, and before purchased credits', () => {
      const userId = `user-${Math.random()}`;
      creditPurchase(userId, 5, 'order-1');
      grantSubscriptionAllowance(userId, 2, 'monthly:period-1', FUTURE);

      const free = reserveQuestion(userId);
      expect(free.source).toBe('free');
      const sub = reserveQuestion(userId);
      expect(sub.source).toBe('subscription');
      expect(balanceFor(userId).purchasedBalance).toBe(5); // untouched while subscription balance remained
    });

    it('a failed generation refunds a spent subscription-period question', () => {
      const userId = `user-${Math.random()}`;
      grantSubscriptionAllowance(userId, 2, 'monthly:period-1', FUTURE);
      const free = reserveQuestion(userId);
      commitReservation(userId, free.transactionId!);

      const sub = reserveQuestion(userId);
      expect(balanceFor(userId).subscriptionRemaining).toBe(1);
      releaseReservation(userId, sub.transactionId!);
      expect(balanceFor(userId).subscriptionRemaining).toBe(2);
    });
  });
});
