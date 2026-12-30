'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { auth, type Account } from '@/lib/api';

// Web session for the signed-in visitor. The JWT is the same one the app uses
// (issued by /auth/login or /auth/signup). It is kept in localStorage so a
// visitor stays signed in across visits; storage failures (private mode,
// blocked storage) just mean a sign-in that lasts for this tab only.

const KEY = 'palmsetu.session';

type Session = {
  token: string | null;
  account: Account | null;
  ready: boolean;
  signIn: (token: string, account: Account) => void;
  signOut: () => Promise<void>;
  /** Called when the server says the session is no longer valid. */
  expire: () => void;
};

const Ctx = createContext<Session | null>(null);

function read(): { token: string; account: Account } | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(v: { token: string; account: Account } | null) {
  try {
    if (v) localStorage.setItem(KEY, JSON.stringify(v));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage unavailable: session lives in memory only */
  }
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [ready, setReady] = useState(false);

  // Restore and re-validate a saved session (the server may have revoked it,
  // or may hand back a refreshed token).
  useEffect(() => {
    const saved = read();
    if (!saved) {
      setReady(true);
      return;
    }
    setToken(saved.token);
    setAccount(saved.account);
    setReady(true);
    auth
      .me(saved.token)
      .then((me) => {
        if (me.isGuest || !me.account) throw new Error('not an account');
        const next = { token: me.token ?? saved.token, account: me.account };
        setToken(next.token);
        setAccount(next.account);
        write(next);
      })
      .catch((e) => {
        // Only drop the session when the server rejected it, not on a network blip.
        if (e?.status === 401 || e?.status === 404 || e?.message === 'not an account') {
          setToken(null);
          setAccount(null);
          write(null);
        }
      });
  }, []);

  const signIn = useCallback((t: string, a: Account) => {
    setToken(t);
    setAccount(a);
    write({ token: t, account: a });
  }, []);

  const expire = useCallback(() => {
    setToken(null);
    setAccount(null);
    write(null);
  }, []);

  const signOut = useCallback(async () => {
    const t = token;
    expire();
    if (t) await auth.logout(t).catch(() => undefined);
  }, [token, expire]);

  const value = useMemo(() => ({ token, account, ready, signIn, signOut, expire }), [token, account, ready, signIn, signOut, expire]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): Session {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession must be used inside SessionProvider');
  return v;
}
