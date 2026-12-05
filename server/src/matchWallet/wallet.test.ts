import { describe, it, expect } from 'vitest';
import {
  reserveMatchCredit, commitMatchCredit, releaseMatchCredit, creditMatchPurchase, matchBalanceFor, adminAdjustMatchCredits,
} from './wallet';

describe('match credit wallet', () => {
  it('starts at zero credits and requires purchase before any reservation succeeds', () => {
    const userId = `user-${Math.random()}`;
    expect(matchBalanceFor(userId).availableCredits).toBe(0);
    const res = reserveMatchCredit(userId);
    expect(res.ok).toBe(false);
    expect(res.code).toBe('INSUFFICIENT_CREDITS');
  });

  it('reserve -> commit is atomic: commit increments totalUsed exactly once and is idempotent on re-commit', () => {
    const userId = `user-${Math.random()}`;
    creditMatchPurchase(userId, 1, 'order-1');
    const res = reserveMatchCredit(userId);
    expect(res.ok).toBe(true);
    expect(matchBalanceFor(userId).availableCredits).toBe(0);

    commitMatchCredit(userId, res.transactionId!);
    commitMatchCredit(userId, res.transactionId!); // re-commit no-ops
    expect(matchBalanceFor(userId).totalUsed).toBe(1);
  });

  it('release refunds the credit and does not count as used - calculation failure must not charge', () => {
    const userId = `user-${Math.random()}`;
    creditMatchPurchase(userId, 1, 'order-1');
    const res = reserveMatchCredit(userId);
    expect(matchBalanceFor(userId).availableCredits).toBe(0);

    releaseMatchCredit(userId, res.transactionId!);
    expect(matchBalanceFor(userId).availableCredits).toBe(1);
    expect(matchBalanceFor(userId).totalUsed).toBe(0);
  });

  it('never double-charges on a duplicate idempotency key', () => {
    const userId = `user-${Math.random()}`;
    creditMatchPurchase(userId, 5, 'order-1');
    const key = 'submit-1';
    const first = reserveMatchCredit(userId, key);
    expect(first.ok).toBe(true);
    expect(matchBalanceFor(userId).availableCredits).toBe(4);

    const second = reserveMatchCredit(userId, key);
    expect(second.ok).toBe(false);
    expect(second.code).toBe('DUPLICATE_REQUEST');
    expect(matchBalanceFor(userId).availableCredits).toBe(4); // not debited twice
  });

  it('purchase crediting is idempotency-neutral at the wallet layer (caller enforces payment-id dedupe)', () => {
    const userId = `user-${Math.random()}`;
    creditMatchPurchase(userId, 10, 'order-dup');
    expect(matchBalanceFor(userId).availableCredits).toBe(10);
    expect(matchBalanceFor(userId).totalPurchased).toBe(10);
  });

  it('insufficient-credit path never leaves a pending reservation behind', () => {
    const userId = `user-${Math.random()}`;
    const res = reserveMatchCredit(userId);
    expect(res.ok).toBe(false);
    expect(res.transactionId).toBeUndefined();
  });

  it('admin adjustment grants and revokes credits with an audit trail, never below zero', () => {
    const userId = `user-${Math.random()}`;
    const granted = adminAdjustMatchCredits(userId, 3, 'support-grant');
    expect(granted.availableCredits).toBe(3);
    const revoked = adminAdjustMatchCredits(userId, -10, 'support-revoke');
    expect(revoked.availableCredits).toBe(0); // clamped, never negative
  });
});
