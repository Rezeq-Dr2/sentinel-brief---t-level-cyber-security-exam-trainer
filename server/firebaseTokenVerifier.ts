import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { isAdminDocumentPresent } from './serverQuizGrader.ts';

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const TUTOR_EMAIL_ALLOWLIST = new Set([
  'rezeqnaim@gmail.com',
  'rezeqnaim@googlemail.com',
]);

interface CachedCerts {
  certs: Record<string, string>;
  expiresAtMs: number;
}

let cachedCerts: CachedCerts | null = null;
let cachedProjectId: string | null = null;

function getFirebaseProjectId(): string {
  if (cachedProjectId) return cachedProjectId;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
    if (parsed.projectId) {
      cachedProjectId = parsed.projectId;
      return parsed.projectId;
    }
  } catch {
    // Fallback to env if config missing
  }
  const envId = process.env.FIREBASE_PROJECT_ID || '';
  cachedProjectId = envId;
  return envId;
}

async function fetchGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAtMs > now + 30_000) {
    return cachedCerts.certs;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error(`Unable to fetch Google Auth public keys (HTTP ${res.status}).`);
  }
  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') ?? '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  cachedCerts = {
    certs,
    expiresAtMs: now + Math.max(60, maxAgeSec) * 1000,
  };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return JSON.parse(Buffer.from(padded, 'base64').toString('utf-8')) as T;
}

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  signInProvider: string;
}

export interface VerifiedTutorToken {
  uid: string;
  email: string;
}

/**
 * Cryptographically verifies any Firebase Auth ID token (RS256) against Google's x509 certificates.
 */
export async function verifyFirebaseBearerToken(
  authorizationHeader: string | undefined
): Promise<VerifiedFirebaseToken> {
  if (!authorizationHeader || !authorizationHeader.startsWith('Bearer ')) {
    throw new Error('Missing authentication token. Please sign in first.');
  }

  const token = authorizationHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed authentication token.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    firebase?: { sign_in_provider?: string };
  };

  try {
    header = decodeBase64UrlJson(headerB64);
    payload = decodeBase64UrlJson(payloadB64);
  } catch {
    throw new Error('Unable to parse authentication token.');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported authentication token signature algorithm.');
  }

  const projectId = getFirebaseProjectId();
  if (!projectId) {
    throw new Error('Firebase project configuration is unavailable on the server.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Your session expired. Please sign in again.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Authentication token timestamp is invalid.');
  }
  if (payload.aud !== projectId) {
    throw new Error('Authentication token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
    throw new Error('Authentication token issuer mismatch.');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Authentication token subject is missing.');
  }

  const certs = await fetchGooglePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Authentication token signing key could not be verified.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const sigNormalized = signatureB64.replace(/-/g, '+').replace(/_/g, '/');
  const sigPadded = sigNormalized + '='.repeat((4 - (sigNormalized.length % 4)) % 4);
  const sigBuffer = Buffer.from(sigPadded, 'base64');

  if (!verifier.verify(certPem, sigBuffer)) {
    throw new Error('Authentication token signature verification failed.');
  }

  return {
    uid: payload.sub,
    email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '',
    emailVerified: payload.email_verified === true,
    signInProvider: String(payload.firebase?.sign_in_provider ?? ''),
  };
}

/**
 * Verifies a Firebase Auth ID token belongs to an authorised Tutor Admin
 * (bootstrapped email allowlist OR delegated /admins/{uid} document when Admin SDK is available).
 */
export async function verifyTutorBearerToken(
  authorizationHeader: string | undefined
): Promise<VerifiedTutorToken> {
  const verified = await verifyFirebaseBearerToken(authorizationHeader);
  if (!verified.email || !verified.emailVerified) {
    throw new Error('Only verified Google Tutor Admin accounts are authorised.');
  }
  if (TUTOR_EMAIL_ALLOWLIST.has(verified.email)) {
    return { uid: verified.uid, email: verified.email };
  }
  const hasAdminDoc = await isAdminDocumentPresent(verified.uid);
  if (!hasAdminDoc) {
    throw new Error('Only authorised Tutor Admins may access this endpoint.');
  }
  return { uid: verified.uid, email: verified.email };
}
