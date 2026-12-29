import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { loadVault, saveVault } from './storage.ts';

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const sessions = new Map<string, { createdAt: number; expiresAt: number }>();

const LOGIN_WINDOW_MS = 1000 * 60 * 5;
const MAX_ATTEMPTS = 8;
const attemptsByIp = new Map<string, { count: number; resetAt: number }>();

function hashWithSalt(password: string, salt: string): string {
  // Combine SHA-256 pre-digest with scrypt key derivation for strong server-side password storage
  const sha = crypto.createHash('sha256').update(password, 'utf8').digest('hex');
  return crypto.scryptSync(sha, salt, 64).toString('hex');
}

function getEnvPasswordHash(): { salt: string; hash: string } | null {
  const envPw = process.env.APP_ADMIN_PASSWORD?.trim();
  if (!envPw) return null;
  const salt = 'arewavault-env-v1';
  return { salt, hash: hashWithSalt(envPw, salt) };
}

const ENV_OVERRIDE = getEnvPasswordHash();

export function isPasswordConfigured(): boolean {
  if (ENV_OVERRIDE) return true;
  const vault = loadVault();
  return Boolean(vault.adminHash?.hash && vault.adminHash?.salt);
}

export function getAuthSource(): 'env' | 'claimed' | 'unconfigured' {
  if (ENV_OVERRIDE) return 'env';
  const vault = loadVault();
  if (vault.adminHash?.hash) return 'claimed';
  return 'unconfigured';
}

export function claimInitialPassword(password: string): { ok: boolean; error?: string } {
  if (ENV_OVERRIDE) {
    return { ok: false, error: 'Admin password is managed by server environment variable.' };
  }
  const vault = loadVault();
  if (vault.adminHash?.hash) {
    return { ok: false, error: 'Admin password has already been configured.' };
  }
  if (!password || password.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters / Kalmar sirri dole ta kai akalla haruffa 8.' };
  }
  const salt = crypto.randomBytes(16).toString('hex');
  vault.adminHash = { salt, hash: hashWithSalt(password, salt) };
  saveVault(vault);
  return { ok: true };
}

export function verifyPassword(password: string): boolean {
  const record = ENV_OVERRIDE || loadVault().adminHash;
  if (!record || !password) return false;
  const candidateHex = hashWithSalt(password, record.salt);
  const a = Buffer.from(candidateHex, 'hex');
  const b = Buffer.from(record.hash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = attemptsByIp.get(ip);
  if (!entry || entry.resetAt <= now) {
    attemptsByIp.set(ip, { count: 0, resetAt: now + LOGIN_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= MAX_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

export function recordLoginFailure(ip: string): void {
  const now = Date.now();
  const entry = attemptsByIp.get(ip);
  if (!entry || entry.resetAt <= now) {
    attemptsByIp.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(ip: string): void {
  attemptsByIp.delete(ip);
}

export function createSessionToken(): { token: string; expiresAt: number } {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  sessions.set(token, { createdAt: now, expiresAt });
  return { token, expiresAt };
}

export function revokeSessionToken(token: string): void {
  sessions.delete(token);
}

export function extractBearerToken(req: Request): string {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

export function isValidSession(token: string): boolean {
  if (!token) return false;
  const session = sessions.get(token);
  if (!session) return false;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return false;
  }
  return true;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!isValidSession(token)) {
    res.status(401).json({
      error: 'Authentication required / Ana bukatar shiga da kalmar sirri.',
    });
    return;
  }
  next();
}
