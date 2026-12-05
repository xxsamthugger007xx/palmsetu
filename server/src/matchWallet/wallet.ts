import { randomUUID } from 'crypto';
import { db } from '../data/db';
import {
  matchCreditWalletsByUser, matchCreditTransactions, MatchCreditWallet, MatchCreditTransaction, MatchCreditTransactionType,
} from '../data/store';

/**
 * Match-credit wallet for Palm Setu Marriage Compatibility reports. This is
 * a deliberately SEPARATE wallet from questionWallet/wallet.ts, not a reuse
 * of it - a compatibility report is a distinct, more expensive one-off
 * purchase (Spark/Flame/Eternal packages), not part of the AI Astrologer
 * per-question credit system, and has no free-question/subscription-
 * allowance buckets at all: just purchased credits.
 *
 * Same two-phase reserve -> commit/release flow as the question wallet,
 * for the same reason: a credit is debited the instant a compatibility
 * calculation starts (reserveMatchCredit), before the (deterministic +
 * AI-interpretation) work runs, so two concurrent requests for the same
 * user can never both spend the same credit. commitMatchCredit() is only
 * called after the report is successfully persisted as 'completed';
 * releaseMatchCredit() refunds the credit on any failure. Opening an
 * already-completed past report is a pure read and never touches this
 * wallet at all (see routes/matching.ts's GET /reports/:id).
 */

function defaultWallet(userId: string): MatchCreditWallet {
  const now = new Date().toISOString();
  return { userId, availableCredits: 0, totalPurchased: 0, totalUsed: 0, createdAt: now, updatedAt: now };
}

export function getMatchWallet(userId: string): MatchCreditWallet {
  return matchCreditWalletsByUser.get(userId) ?? defaultWallet(userId);
}

function saveWallet(wallet: MatchCreditWallet): MatchCreditWallet {
  const updated = { ...wallet, updatedAt: new Date().toISOString() };
  matchCreditWalletsByUser.set(updated.userId, updated);
  return updated;
}

function recordTx(
  userId: string, type: MatchCreditTransactionType, quantity: number,
  status: MatchCreditTransaction['status'], referenceId: string | null, idempotencyKey: string | null,
): MatchCreditTransaction {
  const tx: MatchCreditTransaction = {
    id: randomUUID(), userId, type, quantity, referenceId, idempotencyKey, status, createdAt: new Date().toISOString(),
  };
  matchCreditTransactions.push(tx);
  return tx;
}

/** Overwrites an already-pushed transaction's status in place - same
 * splice+re-push pattern as questionWallet/wallet.ts's updateTxStatus,
 * relying on persistentArray.push() doing INSERT OR REPLACE keyed by id. */
function updateTxStatus(txId: string, status: MatchCreditTransaction['status']): MatchCreditTransaction | null {
  const idx = matchCreditTransactions.findIndex((t) => t.id === txId);
  if (idx === -1) return null;
  const updated = { ...matchCreditTransactions[idx], status };
  matchCreditTransactions.splice(idx, 1);
  matchCreditTransactions.push(updated);
  return updated;
}

export interface MatchWalletBalance {
  availableCredits: number;
  totalPurchased: number;
  totalUsed: number;
}

export function matchBalanceFor(userId: string): MatchWalletBalance {
  const w = getMatchWallet(userId);
  return { availableCredits: w.availableCredits, totalPurchased: w.totalPurchased, totalUsed: w.totalUsed };
}

export interface ReserveMatchCreditResult {
  ok: boolean;
  code?: 'INSUFFICIENT_CREDITS' | 'DUPLICATE_REQUEST';
  transactionId?: string;
  balance?: MatchWalletBalance;
}

/**
 * Reserves exactly one match credit, atomically. `idempotencyKey`, when
 * provided, is checked against every prior transaction for this user so a
 * network retry of the exact same compatibility submit can never debit
 * twice (the retry gets the SAME reservation back as a no-op duplicate,
 * never a second debit) - mirrors reserveQuestion()'s idempotency contract.
 */
export function reserveMatchCredit(userId: string, idempotencyKey?: string | null): ReserveMatchCreditResult {
  return db.transaction((): ReserveMatchCreditResult => {
    if (idempotencyKey) {
      const existing = matchCreditTransactions.find(
        (t) => t.userId === userId && t.idempotencyKey === idempotencyKey && t.type === 'MATCH_DEBIT',
      );
      if (existing) return { ok: false, code: 'DUPLICATE_REQUEST', transactionId: existing.id, balance: matchBalanceFor(userId) };
    }
    const wallet = getMatchWallet(userId);
    if (wallet.availableCredits <= 0) {
      return { ok: false, code: 'INSUFFICIENT_CREDITS', balance: matchBalanceFor(userId) };
    }
    saveWallet({ ...wallet, availableCredits: wallet.availableCredits - 1 });
    const tx = recordTx(userId, 'MATCH_DEBIT', 1, 'pending', null, idempotencyKey ?? null);
    return { ok: true, transactionId: tx.id, balance: matchBalanceFor(userId) };
  })();
}

/** Finalizes a reservation after a report is successfully persisted as
 * 'completed' - only this call increments totalUsed. */
export function commitMatchCredit(userId: string, transactionId: string): void {
  db.transaction(() => {
    const tx = matchCreditTransactions.find((t) => t.id === transactionId && t.userId === userId);
    if (!tx || tx.status !== 'pending') return; // already settled, or a stale/foreign id - never double-commit
    updateTxStatus(transactionId, 'committed');
    const wallet = getMatchWallet(userId);
    saveWallet({ ...wallet, totalUsed: wallet.totalUsed + 1 });
  })();
}

/** Refunds a reservation - calculation failure, AI step throwing, or any
 * other failure after reserving must never cost the user a credit. */
export function releaseMatchCredit(userId: string, transactionId: string): void {
  db.transaction(() => {
    const tx = matchCreditTransactions.find((t) => t.id === transactionId && t.userId === userId);
    if (!tx || tx.status !== 'pending') return; // already committed/released - never refund twice
    updateTxStatus(transactionId, 'released');
    const wallet = getMatchWallet(userId);
    saveWallet({ ...wallet, availableCredits: wallet.availableCredits + 1 });
  })();
}

/** Credits a confirmed purchase - called only after a real, server-verified
 * Razorpay payment (see routes/matching.ts). Idempotency against
 * double-crediting the same payment is enforced by the caller via
 * isMatchPackagePaymentIdUsed() before this runs, same as creditPurchase()
 * in questionWallet/wallet.ts. */
export function creditMatchPurchase(userId: string, quantity: number, referenceId: string): void {
  db.transaction(() => {
    const wallet = getMatchWallet(userId);
    saveWallet({ ...wallet, availableCredits: wallet.availableCredits + quantity, totalPurchased: wallet.totalPurchased + quantity });
    recordTx(userId, 'PURCHASE', quantity, 'committed', referenceId, null);
  })();
}

/** Support/testing admin adjustment - can grant or revoke credits directly
 * (positive or negative delta), always leaving a real audit-trail
 * transaction row, never a silent balance edit. */
export function adminAdjustMatchCredits(userId: string, delta: number, reason: string): MatchWalletBalance {
  return db.transaction((): MatchWalletBalance => {
    const wallet = getMatchWallet(userId);
    const next = Math.max(0, wallet.availableCredits + delta);
    saveWallet({ ...wallet, availableCredits: next });
    recordTx(userId, 'ADMIN_ADJUSTMENT', delta, 'committed', reason, null);
    return matchBalanceFor(userId);
  })();
}
