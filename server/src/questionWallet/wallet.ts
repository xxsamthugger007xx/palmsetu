import { randomUUID } from 'crypto';
import { db } from '../data/db';
import {
  questionWalletsByUser, questionTransactions, QuestionWallet, QuestionTransaction, QuestionTransactionType,
} from '../data/store';

/**
 * AI Astrologer question-credit wallet: the single source of truth for
 * "has this user got a question left to spend". Three buckets, spent in
 * this exact priority order:
 *   1. the one lifetime free question (never resets on logout/login/
 *      reinstall, since it's keyed by the real account userId)
 *   2. the active Premium subscription's per-billing-period allowance
 *      (replaced, never added to, each period - unused questions do not
 *      roll over, and it stops being usable the moment its period ends)
 *   3. purchased question-pack credits (never expire)
 *
 * Reserve -> commit/release is a real two-phase flow: a credit is deducted
 * the instant a question is accepted (reserveQuestion), BEFORE the AI
 * provider is ever called, so a user can never fire concurrent requests
 * against the same unit of credit. If AI generation then fails,
 * releaseReservation() puts the credit back; only a successful generation
 * calls commitReservation(), which is what finally counts the question as
 * "used" in totalUsed. Every step runs inside a better-sqlite3 transaction
 * (synchronous, no I/O yielded mid-callback), which is this single-process
 * app's equivalent of row locking - two concurrent requests for the same
 * user can never both observe and spend the same credit.
 */

function defaultWallet(userId: string): QuestionWallet {
  const now = new Date().toISOString();
  return {
    userId, freeQuestionUsedAt: null, purchasedBalance: 0, totalPurchased: 0, totalUsed: 0,
    subscriptionBalance: 0, subscriptionPeriodKey: null, subscriptionPeriodEnd: null,
    createdAt: now, updatedAt: now,
  };
}

/** The subscription-period bucket is only spendable while its stored
 * expiry is still in the future - an expired subscription loses its
 * unused subscription-period questions even though the number itself is
 * never physically zeroed (a later renewal just overwrites it). */
function usableSubscriptionBalance(wallet: QuestionWallet): number {
  if (!wallet.subscriptionPeriodEnd) return 0;
  if (new Date(wallet.subscriptionPeriodEnd).getTime() <= Date.now()) return 0;
  return wallet.subscriptionBalance;
}

export function getWallet(userId: string): QuestionWallet {
  return questionWalletsByUser.get(userId) ?? defaultWallet(userId);
}

function saveWallet(wallet: QuestionWallet): QuestionWallet {
  const updated = { ...wallet, updatedAt: new Date().toISOString() };
  questionWalletsByUser.set(updated.userId, updated);
  return updated;
}

function recordTx(
  userId: string, type: QuestionTransactionType, quantity: number,
  status: QuestionTransaction['status'], referenceId: string | null, idempotencyKey: string | null,
): QuestionTransaction {
  const tx: QuestionTransaction = {
    id: randomUUID(), userId, type, quantity, referenceId, idempotencyKey, status, createdAt: new Date().toISOString(),
  };
  questionTransactions.push(tx);
  return tx;
}

/** Overwrites an already-pushed transaction's status in place - persistentArray's
 * push() does `INSERT OR REPLACE` keyed by id, so re-pushing the same id with a
 * new status both updates the durable row and keeps the in-memory array from
 * holding two copies (the old entry is spliced out first). */
function updateTxStatus(txId: string, status: QuestionTransaction['status']): QuestionTransaction | null {
  const idx = questionTransactions.findIndex((t) => t.id === txId);
  if (idx === -1) return null;
  const updated = { ...questionTransactions[idx], status };
  questionTransactions.splice(idx, 1);
  questionTransactions.push(updated);
  return updated;
}

export interface WalletBalance {
  freeQuestionAvailable: boolean;
  /** Usable NOW - already zero if the stored period has expired. */
  subscriptionRemaining: number;
  subscriptionPeriodEnd: string | null;
  purchasedBalance: number;
  totalPurchased: number;
  totalUsed: number;
}

export function balanceFor(userId: string): WalletBalance {
  const w = getWallet(userId);
  return {
    freeQuestionAvailable: w.freeQuestionUsedAt === null,
    subscriptionRemaining: usableSubscriptionBalance(w),
    subscriptionPeriodEnd: w.subscriptionPeriodEnd,
    purchasedBalance: w.purchasedBalance,
    totalPurchased: w.totalPurchased,
    totalUsed: w.totalUsed,
  };
}

export interface ReserveResult {
  ok: boolean;
  code?: 'PAYMENT_REQUIRED' | 'DUPLICATE_REQUEST';
  transactionId?: string;
  source?: 'free' | 'subscription' | 'purchased';
  balance?: WalletBalance;
}

/**
 * Reserves exactly one question, in priority order: the one lifetime free
 * question, then an active subscription-period question, then a purchased
 * credit - PAYMENT_REQUIRED (never calls into the AI provider) only once
 * all three are exhausted/unavailable. `idempotencyKey`, when provided by
 * the client, is checked against every prior transaction for this user so
 * a network retry of the exact same submit can never debit twice.
 */
export function reserveQuestion(userId: string, idempotencyKey?: string | null, options: { skipFree?: boolean } = {}): ReserveResult {
  return db.transaction((): ReserveResult => {
    if (idempotencyKey && questionTransactions.some((t) => t.userId === userId && t.idempotencyKey === idempotencyKey)) {
      return { ok: false, code: 'DUPLICATE_REQUEST' };
    }
    const wallet = getWallet(userId);
    if (!options.skipFree && wallet.freeQuestionUsedAt === null) {
      saveWallet({ ...wallet, freeQuestionUsedAt: new Date().toISOString() }); // marks reserved immediately - never a window where two requests both see it free
      const tx = recordTx(userId, 'FREE_QUESTION', 1, 'pending', null, idempotencyKey ?? null);
      return { ok: true, transactionId: tx.id, source: 'free', balance: balanceFor(userId) };
    }
    if (usableSubscriptionBalance(wallet) > 0) {
      saveWallet({ ...wallet, subscriptionBalance: wallet.subscriptionBalance - 1 });
      const tx = recordTx(userId, 'SUBSCRIPTION_DEBIT', 1, 'pending', null, idempotencyKey ?? null);
      return { ok: true, transactionId: tx.id, source: 'subscription', balance: balanceFor(userId) };
    }
    if (wallet.purchasedBalance > 0) {
      saveWallet({ ...wallet, purchasedBalance: wallet.purchasedBalance - 1 });
      const tx = recordTx(userId, 'QUESTION_DEBIT', 1, 'pending', null, idempotencyKey ?? null);
      return { ok: true, transactionId: tx.id, source: 'purchased', balance: balanceFor(userId) };
    }
    return { ok: false, code: 'PAYMENT_REQUIRED', balance: balanceFor(userId) };
  })();
}

/** Finalizes a reservation after a successful, valid AI response - only
 * this call increments totalUsed; a reservation that is only ever released
 * (never committed) never counts as a used question. */
export function commitReservation(userId: string, transactionId: string): void {
  db.transaction(() => {
    const tx = questionTransactions.find((t) => t.id === transactionId && t.userId === userId);
    if (!tx || tx.status !== 'pending') return; // already settled (or a stale/foreign id) - never double-commit
    updateTxStatus(transactionId, 'committed');
    const wallet = getWallet(userId);
    saveWallet({ ...wallet, totalUsed: wallet.totalUsed + 1 });
  })();
}

/** Refunds a reservation - failed AI generation, timeout, or an aborted
 * request must never cost the user their question. Puts the free-question
 * eligibility or the purchased credit back exactly as it was. */
export function releaseReservation(userId: string, transactionId: string): void {
  db.transaction(() => {
    const tx = questionTransactions.find((t) => t.id === transactionId && t.userId === userId);
    if (!tx || tx.status !== 'pending') return; // already committed/released - never refund twice
    updateTxStatus(transactionId, 'released');
    const wallet = getWallet(userId);
    if (tx.type === 'FREE_QUESTION') saveWallet({ ...wallet, freeQuestionUsedAt: null });
    else if (tx.type === 'QUESTION_DEBIT') saveWallet({ ...wallet, purchasedBalance: wallet.purchasedBalance + 1 });
    else if (tx.type === 'SUBSCRIPTION_DEBIT') saveWallet({ ...wallet, subscriptionBalance: wallet.subscriptionBalance + 1 });
  })();
}

/**
 * Sweeps reservations that have been 'pending' for too long (an abandoned
 * request - the process crashed, the client disconnected mid-stream - never
 * followed up with a commit or release) and refunds them. Called lazily
 * from the balance/message routes rather than on a timer, which is enough
 * at this app's scale and needs no background scheduler.
 */
const ABANDONED_RESERVATION_MS = 2 * 60 * 1000;
export function recoverAbandonedReservations(userId: string): void {
  const cutoff = Date.now() - ABANDONED_RESERVATION_MS;
  const stale = questionTransactions.filter(
    (t) => t.userId === userId && t.status === 'pending' && new Date(t.createdAt).getTime() < cutoff
    && (t.type === 'FREE_QUESTION' || t.type === 'QUESTION_DEBIT' || t.type === 'SUBSCRIPTION_DEBIT'),
  );
  for (const tx of stale) releaseReservation(userId, tx.id);
}

/** Credits a confirmed purchase - called only after real, server-verified
 * payment (see routes/questions.ts). `referenceId` is the question-pack
 * order id; idempotency against double-crediting the same payment is
 * enforced by the caller via isQuestionPackPaymentIdUsed() before this runs. */
export function creditPurchase(userId: string, quantity: number, referenceId: string): void {
  db.transaction(() => {
    const wallet = getWallet(userId);
    saveWallet({ ...wallet, purchasedBalance: wallet.purchasedBalance + quantity, totalPurchased: wallet.totalPurchased + quantity });
    recordTx(userId, 'PURCHASE', quantity, 'committed', referenceId, null);
  })();
}

export interface GrantSubscriptionAllowanceResult {
  granted: boolean;
}

/**
 * Grants a Premium subscription's per-billing-period question allowance -
 * called only after routes/billing.ts has independently re-verified the
 * entitlement against RevenueCat's own API (never from a client-reported
 * status alone). `periodKey` must uniquely identify this exact billing
 * period (e.g. `${productId}:${entitlement.expires_date}`) - RevenueCat's
 * confirm-purchase re-check fires on every app open/restore, not just once
 * per renewal, so this is the ONLY thing standing between "grant once per
 * period" and granting a fresh allowance on every single app launch: a
 * period whose key has already produced a committed SUBSCRIPTION_GRANT
 * transaction is a pure no-op here.
 *
 * REPLACES (never adds to) subscriptionBalance - unused questions from a
 * prior period never roll over into the new one, per spec. This is also
 * what correctly reconciles a mid-cycle plan change: switching products
 * produces a different periodKey, so the old plan's leftover balance is
 * simply overwritten with the new plan's fresh allowance, with no risk of
 * double-granting since the old period's key was already consumed.
 */
export function grantSubscriptionAllowance(
  userId: string, quantity: number, periodKey: string, periodEndIso: string,
): GrantSubscriptionAllowanceResult {
  return db.transaction((): GrantSubscriptionAllowanceResult => {
    const alreadyGranted = questionTransactions.some(
      (t) => t.userId === userId && t.type === 'SUBSCRIPTION_GRANT' && t.referenceId === periodKey,
    );
    if (alreadyGranted) return { granted: false };

    const wallet = getWallet(userId);
    saveWallet({ ...wallet, subscriptionBalance: quantity, subscriptionPeriodKey: periodKey, subscriptionPeriodEnd: periodEndIso });
    recordTx(userId, 'SUBSCRIPTION_GRANT', quantity, 'committed', periodKey, null);
    return { granted: true };
  })();
}
