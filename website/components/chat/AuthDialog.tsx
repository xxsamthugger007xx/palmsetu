'use client';

import { useEffect, useState } from 'react';
import { auth, identity, profile, ApiError, type Gender } from '@/lib/api';
import { BIRTHPLACES } from '@/lib/birthplaces';
import { useSession } from '@/lib/session';
import { SITE } from '@/lib/content';
import { Dialog, FormError, Spinner, inputCls, labelCls } from '@/components/ui/Dialog';
import { Turnstile, TURNSTILE_SITE_KEY } from './Turnstile';
import { GOOGLE_CLIENT_ID, GoogleSignIn } from './GoogleSignIn';
import { AboutStep, BirthStep, OnboardingAside, StepProgress, type BirthInput } from './OnboardingSteps';

type Mode = 'signup' | 'login' | 'forgot';

/** Google or email sign-up / sign-in against the app's own /auth endpoints. Same account works in the app. */
/** onClose(true) after a successful sign-in, onClose(false) when dismissed. */
/**
 * Three steps for a new account: sign in, then name and gender, then birth
 * details. Steps 2 and 3 are skipped when the account already has them.
 */
export function AuthDialog({
  open,
  onClose,
  onProfileSaved,
}: {
  open: boolean;
  onClose: (signedIn: boolean) => void;
  /** Called after birth details are saved, so the page can reload them. */
  onProfileSaved?: () => void;
}) {
  const { signIn, token } = useSession();
  const [step, setStep] = useState<'auth' | 'about' | 'birth'>('auth');
  const [known, setKnown] = useState<{ name: string; gender: Gender | null; hasProfile: boolean }>({ name: '', gender: null, hasProfile: false });

  useEffect(() => {
    if (open) setStep('auth');
  }, [open]);
  const [mode, setMode] = useState<Mode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [captchaKey, setCaptchaKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setNotice(null);
  };

  const needsCaptcha = Boolean(TURNSTILE_SITE_KEY) && !captcha;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (mode === 'forgot') {
        await auth.forgotPassword(email, captcha);
        setNotice('If an account exists for that email, a reset link is on its way.');
      } else {
        const res = mode === 'signup' ? await auth.signup(email, password, captcha) : await auth.login(email, password, captcha);
        signIn(res.token, res.account);
        setPassword('');
        await afterSignIn(res.token);
      }
    } catch (err) {
      const e2 = err as ApiError;
      if (e2.code === 'EMAIL_TAKEN') setMode('login');
      setError(e2.message);
    } finally {
      setBusy(false);
      // A Turnstile token is single-use, so get a fresh one for any retry.
      setCaptcha(null);
      setCaptchaKey((k) => k + 1);
    }
  }

  // Ask only for what the account is missing; an existing, set-up account
  // closes straight away.
  async function afterSignIn(t: string) {
    const [id, prof] = await Promise.all([identity.get(t).catch(() => null), profile.get(t).catch(() => null)]);
    const next = { name: id?.name ?? '', gender: id?.gender ?? null, hasProfile: Boolean(prof) };
    setKnown(next);
    setError(null);
    if (!id?.name || !id.gender) setStep('about');
    else if (!next.hasProfile) setStep('birth');
    else onClose(true);
  }

  async function saveAbout(name: string, gender: Gender) {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      await identity.save(token, { name, gender });
      setKnown((k) => ({ ...k, name, gender }));
      onProfileSaved?.();
      if (known.hasProfile) onClose(true);
      else setStep('birth');
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  async function saveBirth(b: BirthInput) {
    if (!token) return;
    const p = BIRTHPLACES[b.placeIndex];
    setBusy(true);
    setError(null);
    try {
      await profile.save(token, {
        birthDate: b.date,
        birthTime: b.time,
        birthPlace: `${p.city}, ${p.country}`,
        latitude: p.latitude,
        longitude: p.longitude,
        timezone: p.timezone,
        preferredSystem: 'vedic',
      });
      onProfileSaved?.();
      onClose(true);
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  }

  async function google(idToken: string) {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const res = await auth.google(idToken, captcha);
      signIn(res.token, res.account);
      await afterSignIn(res.token);
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
      setCaptcha(null);
      setCaptchaKey((k) => k + 1);
    }
  }

  const titles: Record<Mode, { title: string; desc: string; cta: string }> = {
    signup: {
      title: 'Create your free account',
      desc: 'Your first AI Astrologer question is free. The same account works in the Palm Setu app.',
      cta: 'Create account',
    },
    login: { title: 'Welcome back', desc: 'Sign in with the email you use in the Palm Setu app.', cta: 'Sign in' },
    forgot: { title: 'Reset your password', desc: 'We will email you a link to choose a new password.', cta: 'Send reset link' },
  };
  const t = titles[mode];

  return (
    <Dialog
      open={open}
      // Closing after step 1 still leaves them signed in.
      onClose={() => onClose(step !== 'auth')}
      size="xl"
      aside={<OnboardingAside />}
      top={<StepProgress step={step === 'auth' ? 1 : step === 'about' ? 2 : 3} total={3} label={step === 'auth' ? 'Account' : step === 'about' ? 'About you' : 'Birth details'} />}
      onBack={step === 'birth' && !busy ? () => setStep('about') : undefined}
      title={step === 'auth' ? t.title : step === 'about' ? 'A little about you' : 'Your birth details'}
      description={
        step === 'auth'
          ? t.desc
          : step === 'about'
            ? 'So your AI Astrologer can address you the right way.'
            : 'Vedic astrology reads your chart from the exact moment and place you were born.'
      }
    >
      {step === 'about' ? (
        <AboutStep key={`${known.name}|${known.gender}`} initialName={known.name} initialGender={known.gender} busy={busy} error={error} onSubmit={(n, g) => void saveAbout(n, g)} />
      ) : step === 'birth' ? (
        <BirthStep busy={busy} error={error} onSubmit={(b) => void saveBirth(b)} />
      ) : (
      <>
      {/* Shown only once Google sign-in is configured, so nobody taps a button that cannot work. */}
      {mode !== 'forgot' && GOOGLE_CLIENT_ID ? (
        <div className="mb-5">
          <GoogleSignIn
            label={mode === 'signup' ? 'signup_with' : 'signin_with'}
            disabled={busy || needsCaptcha}
            onCredential={(t) => void google(t)}
            onError={(m) => setError(m)}
          />
          <div className="mt-5 flex items-center gap-3 text-caption text-text-muted" aria-hidden="true">
            <span className="h-px flex-1 bg-border" />
            or use your email
            <span className="h-px flex-1 bg-border" />
          </div>
        </div>
      ) : null}
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="auth-email" className={labelCls}>
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputCls}
            placeholder="you@example.com"
          />
        </div>
        {mode !== 'forgot' ? (
          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="auth-password" className={labelCls}>
                Password
              </label>
              {mode === 'login' ? (
                <button type="button" onClick={() => switchMode('forgot')} className="text-caption text-brand-accent hover:text-brand-highlight">
                  Forgot password?
                </button>
              ) : null}
            </div>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputCls}
              placeholder={mode === 'signup' ? 'At least 8 characters' : ''}
            />
          </div>
        ) : null}

        <Turnstile onToken={setCaptcha} resetKey={captchaKey} />
        <FormError message={error} />
        {notice ? (
          <p role="status" className="rounded-md border border-status-success/40 bg-status-success/10 px-3 py-2 text-small text-[#A6DDBC]">
            {notice}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy || !email || (mode !== 'forgot' && password.length < 8) || needsCaptcha}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-pill bg-cta font-medium text-white transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? <Spinner /> : null}
          {t.cta}
        </button>
      </form>

      <p className="mt-5 text-center text-small text-text-secondary">
        {mode === 'signup' ? (
          <>
            Already have an account?{' '}
            <button type="button" onClick={() => switchMode('login')} className="font-medium text-brand-accent hover:text-brand-highlight">
              Sign in
            </button>
          </>
        ) : (
          <>
            New to Palm Setu?{' '}
            <button type="button" onClick={() => switchMode('signup')} className="font-medium text-brand-accent hover:text-brand-highlight">
              Create an account
            </button>
          </>
        )}
      </p>
      {mode === 'signup' ? (
        <p className="mt-4 text-center text-caption text-text-muted">
          By continuing you agree to our{' '}
          <a href={SITE.termsUrl} className="underline underline-offset-2 hover:text-text-secondary">Terms</a> and{' '}
          <a href={SITE.privacyUrl} className="underline underline-offset-2 hover:text-text-secondary">Privacy Policy</a>.
        </p>
      ) : null}
      </>
      )}
    </Dialog>
  );
}
