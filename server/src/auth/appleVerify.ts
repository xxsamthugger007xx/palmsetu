import jwt from 'jsonwebtoken';
import jwksClient from 'jwks-rsa';

export interface AppleIdentity { sub: string; email: string; emailVerified: boolean }

/** Bundle/service IDs this server accepts Apple identity tokens for, comma separated in APPLE_CLIENT_IDS. */
export function appleClientIds(): string[] {
  return (process.env.APPLE_CLIENT_IDS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
}

export const appleConfigured = () => appleClientIds().length > 0;

const jwks = jwksClient({ jwksUri: 'https://appleid.apple.com/auth/keys', cache: true, cacheMaxAge: 3600_000 });

function getSigningKey(kid: string): Promise<string> {
  return new Promise((resolve, reject) => {
    jwks.getSigningKey(kid, (err, key) => {
      if (err || !key) return reject(err ?? new Error('No signing key'));
      resolve(key.getPublicKey());
    });
  });
}

/**
 * Verifies an Apple identity token (signature via Apple's published JWKS, expiry, issuer, and that it was minted for
 * one of OUR client IDs). Mirrors googleVerify.ts's verifyGoogleIdToken - the app only ever sends the token; the
 * email address is read from the verified token, never from the request body.
 */
export async function verifyAppleIdToken(idToken: string): Promise<AppleIdentity | null> {
  const audience = appleClientIds();
  if (audience.length === 0) return null;
  try {
    const decoded = jwt.decode(idToken, { complete: true });
    const kid = decoded && typeof decoded !== 'string' ? decoded.header.kid : undefined;
    if (!kid) return null;
    const publicKey = await getSigningKey(kid);
    const payload = jwt.verify(idToken, publicKey, {
      algorithms: ['RS256'],
      issuer: 'https://appleid.apple.com',
      audience: audience as [string, ...string[]],
    }) as jwt.JwtPayload;
    if (!payload.sub || typeof payload.email !== 'string') return null;
    return { sub: payload.sub, email: payload.email.toLowerCase(), emailVerified: payload.email_verified === true || payload.email_verified === 'true' };
  } catch {
    return null;
  }
}
