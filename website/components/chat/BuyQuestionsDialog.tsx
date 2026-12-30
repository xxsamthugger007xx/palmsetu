'use client';

import { useEffect, useState } from 'react';
import { questions, type ApiError, type Balance, type Coupon, type QuestionPack } from '@/lib/api';
import { useSession } from '@/lib/session';
import { SITE } from '@/lib/content';
import { Dialog, FormError, Spinner } from '@/components/ui/Dialog';

// Real question-pack purchase via Razorpay Checkout, using the same server
// endpoints as the app's Buy Questions sheet. The server creates the order and
// verifies the payment signature before any question is credited.

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: any) => void) => void };
  }
}

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('Could not load the payment window. Check your connection and try again.'));
    document.body.appendChild(s);
  });
}

const inr = (cents: number) => `₹${(cents / 100).toLocaleString('en-IN')}`;

const tierName = (p: QuestionPack) => p.label.replace(/\s*plan$/i, '') || p.id;

export function BuyQuestionsDialog({
  open,
  onClose,
  onPurchased,
  onNeedLogin,
  resumePack,
  onResumed,
}: {
  open: boolean;
  onClose: () => void;
  onPurchased: (b: Balance) => void;
  /** Called when a signed-out visitor presses Proceed to pay. */
  onNeedLogin: (packId: string) => void;
  /** Pack chosen before logging in: reopens its summary and starts payment. */
  resumePack?: string | null;
  onResumed?: () => void;
}) {
  const { token, account, expire } = useSession();
  const [packs, setPacks] = useState<QuestionPack[] | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  // Step 1 picks a pack, step 2 is the payment summary.
  const [step, setStep] = useState<'pick' | 'summary'>('pick');
  // Coupon applied in the summary, checked by the server for the chosen pack.
  const [coupon, setCoupon] = useState<Coupon | null>(null);

  // Prices are public, so the packs load before login too.
  useEffect(() => {
    if (!open) return;
    setError(null);
    setDone(null);
    setStep('pick');
    // A fresh visit starts without a coupon; coming back from sign-in keeps it.
    if (!resumePack) setCoupon(null);
    questions
      .packages(token)
      .then((r) => {
        setPacks(r.items);
        setSelected((cur) => (cur && r.items.some((p) => p.id === cur) ? cur : r.items.find((p) => p.badge === 'BEST_VALUE')?.id ?? r.items[0]?.id ?? null));
      })
      .catch((e: ApiError) => {
        if (e.status === 401) expire();
        setError(e.message);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, token, expire]);

  async function buy(packId: string | null = selected) {
    if (!packId) return;
    if (!token) {
      onNeedLogin(packId);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const order = await questions.purchase(token, packId, coupon?.code);
      if (order.free) {
        const p = packs?.find((x) => x.id === packId);
        onPurchased(order.balance);
        setDone(`Coupon ${coupon?.code ?? ''} applied. ${p?.questions ?? ''} questions added to your account, no payment needed.`.replace(/  +/g, ' '));
        setCoupon(null);
        return;
      }
      if (!order.razorpayKeyId) throw new Error('Online payments are not switched on yet. You can buy questions in the Palm Setu app.');
      await loadRazorpay();
      const pack = packs?.find((p) => p.id === packId);
      await new Promise<void>((resolve, reject) => {
        const rzp = new window.Razorpay!({
          key: order.razorpayKeyId,
          order_id: order.orderId,
          amount: order.amountCents,
          currency: order.currency,
          name: SITE.name,
          description: pack ? `${pack.questions} AI Astrologer questions` : 'AI Astrologer questions',
          prefill: { email: account?.email },
          theme: { color: '#6A5AF0' },
          modal: { ondismiss: () => reject(new Error('dismissed')) },
          handler: async (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
            try {
              const v = await questions.verify(token, order.order.id, {
                razorpayOrderId: r.razorpay_order_id,
                razorpayPaymentId: r.razorpay_payment_id,
                razorpaySignature: r.razorpay_signature,
              });
              onPurchased(v.balance);
              setDone(`Payment confirmed. ${pack?.questions ?? ''} questions added to your account.`.replace('  ', ' '));
              resolve();
            } catch (e) {
              reject(e);
            }
          },
        });
        rzp.on('payment.failed', (r: any) => reject(new Error(r?.error?.description || 'The payment did not go through. You have not been charged.')));
        rzp.open();
      });
    } catch (e) {
      const err = e as ApiError;
      if (err.message !== 'dismissed') {
        if (err.status === 401) expire();
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  }

  // Back from logging in after "Proceed to pay": reopen the summary and carry
  // on to Razorpay, since that is what they had already asked for.
  useEffect(() => {
    if (!open || !token || !resumePack || !packs) return;
    onResumed?.();
    if (!packs.some((p) => p.id === resumePack)) return;
    setSelected(resumePack);
    setStep('summary');
    void buy(resumePack);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, token, resumePack, packs]);

  // The discount depends on the pack, so a different pack re-checks the code.
  useEffect(() => {
    if (!coupon || !selected) return;
    let live = true;
    questions
      .coupon(token, coupon.code, selected)
      .then((c) => live && setCoupon((cur) => (cur && cur.code === c.code ? c : cur)))
      .catch(() => live && setCoupon(null));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  function next() {
    if (!selected) return;
    setError(null);
    setStep('summary');
  }

  const chosen = packs?.find((p) => p.id === selected) ?? null;
  const cols = packs && packs.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2';

  const footer = done || step === 'summary' ? null : (
    <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-center font-mono text-[10px] uppercase tracking-[0.1em] text-text-muted sm:text-left sm:text-[10.5px] sm:tracking-[0.16em]">
        Secure payment · Razorpay · Never expires
      </p>
      <button
        type="button"
        onClick={next}
        disabled={!chosen}
        className="flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-pill bg-cta px-6 font-medium text-white transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? <Spinner /> : null}
        {chosen ? (
          <>
            Continue with {chosen.questions} questions
            <span aria-hidden="true" className="opacity-60">·</span>
            {inr(chosen.priceCents)}
          </>
        ) : (
          'Continue'
        )}
        <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
          <path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow={done ? undefined : step === 'summary' ? 'Step 2 of 2' : 'Step 1 of 2'}
      title={done ? (done.startsWith('Coupon') ? 'Questions added' : 'Payment confirmed') : step === 'summary' ? 'Payment summary' : 'Buy more questions'}
      description={step === 'pick' && !done ? 'One-time purchase. Questions never expire, every answer is read from your own chart, and they work in the app too.' : undefined}
      onBack={step === 'summary' && !done && !busy ? () => setStep('pick') : undefined}
      footer={footer}
    >
      {done ? (
        <div className="space-y-5">
          <p role="status" className="rounded-md border border-status-success/40 bg-status-success/10 px-3 py-3 text-small text-[#A6DDBC]">
            {done}
          </p>
          <button type="button" onClick={onClose} className="flex h-12 w-full items-center justify-center rounded-pill bg-cta font-medium text-white hover:brightness-110">
            Back to my questions
          </button>
        </div>
      ) : step === 'summary' && chosen ? (
        <PaymentSummary
          pack={chosen}
          email={account?.email ?? null}
          busy={busy}
          error={error}
          coupon={coupon}
          onCoupon={setCoupon}
          onChange={() => setStep('pick')}
          onPay={() => void buy()}
        />
      ) : (
        <div className="space-y-4">
          {!packs && !error ? (
            <p className="flex items-center gap-2 text-small text-text-muted">
              <Spinner /> Loading packs...
            </p>
          ) : null}
          {packs ? (
            <fieldset className={`grid gap-3 pt-3 ${cols}`}>
              <legend className="sr-only">Question pack</legend>
              {packs.map((p) => {
                const active = selected === p.id;
                return (
                  <label key={p.id} className="relative block cursor-pointer">
                    <input type="radio" name="pack" value={p.id} checked={active} onChange={() => setSelected(p.id)} className="peer sr-only" />
                    {p.badge ? (
                      <span className="absolute -top-3 left-5 z-10 rounded-md bg-brand-gold px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.16em] text-bg">
                        {p.badge === 'BEST_VALUE' ? 'Best value' : 'Popular'}
                      </span>
                    ) : null}
                    <span className="flex h-full flex-col rounded-lg border border-border bg-bg/40 p-4 transition-colors sm:p-5 hover:border-brand-accentBorder peer-checked:border-brand-accent peer-checked:bg-brand-accentMuted peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-accent">
                      <span className="flex items-start justify-between gap-3 pt-1">
                        <span className="font-mono text-[12px] uppercase tracking-[0.24em] text-text-secondary">{tierName(p)}</span>
                        <span
                          aria-hidden="true"
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            active ? 'border-transparent bg-cta text-white' : 'border-text-muted/60 text-transparent'
                          }`}
                        >
                          <svg viewBox="0 0 20 20" className="h-3.5 w-3.5">
                            <path d="m5 10.5 3 3 7-7" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </span>
                      </span>
                      <span className="mt-3 block font-display text-[36px] leading-none sm:mt-4 sm:text-[44px] text-text-primary">{p.questions}</span>
                      <span className="mt-1.5 block text-small text-text-secondary">questions</span>
                      <span className="my-3 block h-px bg-border sm:my-4" />
                      <span className="flex items-baseline gap-2">
                        <span className="font-display text-[26px] leading-none text-text-primary">{inr(p.priceCents)}</span>
                        {p.originalPriceCents && p.originalPriceCents > p.priceCents ? (
                          <span className="text-small text-text-muted line-through">{inr(p.originalPriceCents)}</span>
                        ) : null}
                      </span>
                      <span className="mt-1.5 block text-small text-text-secondary">₹{(p.priceCents / p.questions / 100).toLocaleString('en-IN', p.priceCents % p.questions === 0 && (p.priceCents / p.questions) % 100 === 0 ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })} per question</span>
                      {p.couponCode ? (
                        <span className="mt-3 block font-mono text-[11px] uppercase tracking-[0.18em] text-text-muted">
                          Code <span className="text-text-secondary">{p.couponCode}</span>
                        </span>
                      ) : null}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          ) : null}
          <FormError message={error} />
                  </div>
      )}
    </Dialog>
  );
}

function PaymentSummary({
  pack,
  email,
  busy,
  error,
  coupon,
  onCoupon,
  onChange,
  onPay,
}: {
  pack: QuestionPack;
  email: string | null;
  busy: boolean;
  error: string | null;
  coupon: Coupon | null;
  onCoupon: (c: Coupon | null) => void;
  onChange: () => void;
  onPay: () => void;
}) {
  // Every figure comes from the pack the server returned; the amount charged
  // is the same priceCents the server uses to create the Razorpay order.
  const original = pack.originalPriceCents && pack.originalPriceCents > pack.priceCents ? pack.originalPriceCents : null;
  const saving = original ? original - pack.priceCents : 0;
  const eyebrow = 'font-mono text-[11px] uppercase tracking-[0.22em] text-text-muted';
  const total = coupon ? coupon.priceCents : pack.priceCents;
  const couponSaving = coupon ? pack.priceCents - coupon.priceCents : 0;
  const free = Boolean(coupon?.free);
  return (
    <div className="-mx-6 -mb-6 grid border-t border-border sm:-mx-7 sm:-mb-7 md:grid-cols-[1.35fr_1fr]">
      <div className="space-y-5 p-6 sm:space-y-6 sm:p-7">
        <div>
          <div className="flex items-center justify-between">
            <p className={eyebrow}>Your pack</p>
            <button type="button" onClick={onChange} disabled={busy} className="font-mono text-[11px] uppercase tracking-[0.22em] text-brand-highlight hover:brightness-110 disabled:opacity-50">
              Change ›
            </button>
          </div>
          <div className="mt-3 flex items-center gap-4 rounded-lg border border-brand-accentBorder bg-brand-accentMuted p-4">
            <span aria-hidden="true" className="hidden h-12 w-12 shrink-0 sm:flex items-center justify-center rounded-md border border-brand-accentBorder bg-bg/40 text-brand-highlight">
              ✦
            </span>
            <div>
              <p className="font-display text-[22px] leading-tight text-text-primary">
                {tierName(pack)} · {pack.questions} questions
              </p>
              <p className="mt-1 text-small text-text-secondary">{free ? 'Never expires · added to your account as soon as you confirm' : 'Never expires · added to your account as soon as payment is confirmed'}</p>
            </div>
          </div>
        </div>
        <div className="border-t border-border-subtle pt-6">
          <p className={eyebrow}>Account</p>
          <p className="mt-2 text-small text-text-secondary">
            {email ? (
              <>
                Questions are added to <span className="text-text-primary">{email}</span> and work on the website and in the app.
              </>
            ) : (
              <>When you proceed, log in or create a free account so the questions can be added to it. They work on the website and in the app.</>
            )}
          </p>
        </div>
        <CouponField packId={pack.id} coupon={coupon} onCoupon={onCoupon} disabled={busy} eyebrow={eyebrow} />
        <div className={`hidden border-t border-border-subtle pt-6 ${free ? '' : 'md:block'}`}>
          <p className={eyebrow}>Payment methods</p>
          <p className="mt-2 text-small text-text-secondary">UPI, cards and netbanking, in Razorpay’s secure window.</p>
        </div>
      </div>

      <div className="flex flex-col border-t border-border bg-bg/30 p-6 sm:p-7 md:border-l md:border-t-0">
        <p className={eyebrow}>Order</p>
        <dl className="mt-4 space-y-3 text-small">
          <div className="flex justify-between gap-4">
            <dt className="text-text-secondary">{pack.questions} questions</dt>
            <dd className="text-text-primary">{inr(original ?? pack.priceCents)}</dd>
          </div>
          {saving > 0 ? (
            <div className="flex justify-between gap-4 text-status-success">
              <dt>Discount ({pack.discountPercent}% off)</dt>
              <dd>- {inr(saving)}</dd>
            </div>
          ) : null}
          {coupon && couponSaving > 0 ? (
            <div className="flex justify-between gap-4 text-status-success">
              <dt>
                Coupon {coupon.code} ({coupon.percentOff}% off)
              </dt>
              <dd>- {inr(couponSaving)}</dd>
            </div>
          ) : null}
        </dl>
        <div className="mt-5 flex items-end justify-between gap-4 border-t border-border-subtle pt-5">
          <p className={eyebrow}>Total</p>
          <p className="font-display text-[40px] leading-none text-text-primary">{free ? 'Free' : inr(total)}</p>
        </div>
        <div className="mt-6 space-y-3 md:mt-auto md:pt-8">
          <FormError message={error} />
          <button
            type="button"
            onClick={onPay}
            disabled={busy}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-pill bg-cta font-medium text-white transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? <Spinner /> : null}
            {free ? `Get ${pack.questions} questions free` : `Proceed to pay ${inr(total)}`}
            <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
              <path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <p className="flex items-center justify-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.18em] text-text-muted">
            <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" aria-hidden="true">
              <rect x="4.5" y="9" width="11" height="8" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="M7 9V6.5a3 3 0 0 1 6 0V9" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            {free ? 'No payment needed' : 'Secured by Razorpay'}
          </p>
        </div>
      </div>
    </div>
  );
}

function CouponField({
  packId,
  coupon,
  onCoupon,
  disabled,
  eyebrow,
}: {
  packId: string;
  coupon: Coupon | null;
  onCoupon: (c: Coupon | null) => void;
  disabled: boolean;
  eyebrow: string;
}) {
  const { token } = useSession();
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function apply(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim();
    if (!c) return;
    setChecking(true);
    setErr(null);
    try {
      onCoupon(await questions.coupon(token, c, packId));
      setCode('');
    } catch (ex) {
      setErr((ex as ApiError).message);
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="border-t border-border-subtle pt-6">
      <label htmlFor="coupon-code" className={eyebrow}>
        Coupon code
      </label>
      {coupon ? (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-status-success/40 bg-status-success/10 px-4 py-3">
          <p className="text-small text-[#A6DDBC]">
            <span className="font-mono font-medium tracking-[0.12em]">{coupon.code}</span> applied, {coupon.free ? 'this pack is free' : `${coupon.percentOff}% off`}
          </p>
          <button
            type="button"
            onClick={() => onCoupon(null)}
            disabled={disabled}
            className="font-mono text-[11px] uppercase tracking-[0.18em] text-text-secondary hover:text-text-primary disabled:opacity-50"
          >
            Remove
          </button>
        </div>
      ) : (
        <form onSubmit={apply} className="mt-3 flex gap-2">
          <input
            id="coupon-code"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              setErr(null);
            }}
            maxLength={40}
            autoComplete="off"
            spellCheck={false}
            placeholder="Enter code"
            aria-invalid={err ? true : undefined}
            aria-describedby={err ? 'coupon-error' : undefined}
            className="h-11 min-w-0 flex-1 rounded-pill border border-border bg-bg/40 px-4 font-mono text-small uppercase tracking-[0.12em] text-text-primary placeholder:normal-case placeholder:tracking-normal placeholder:text-text-muted focus:border-brand-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={disabled || checking || !code.trim()}
            className="flex h-11 shrink-0 items-center gap-2 rounded-pill border border-brand-accentBorder px-5 text-small font-medium text-brand-highlight transition-colors hover:bg-brand-accentMuted disabled:cursor-not-allowed disabled:opacity-50"
          >
            {checking ? <Spinner /> : null}
            Apply
          </button>
        </form>
      )}
      {err ? (
        <p id="coupon-error" role="alert" className="mt-2 text-caption text-status-danger">
          {err}
        </p>
      ) : null}
    </div>
  );
}
