import { createHash, randomInt } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AUTH_LIMITS } from '@ramakoti/shared';
import { env } from '../config/env.js';

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function generateOtp(): string {
  return String(randomInt(0, 1_000_000)).padStart(AUTH_LIMITS.otpLength, '0');
}

export function hashOtp(otp: string): string {
  return createHash('sha256').update(otp).digest('hex');
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export type AccessTokenPayload = {
  sub: string;
  username: string;
  type: 'access';
};

export function signAccessToken(userId: string, username: string): string {
  const payload: AccessTokenPayload = { sub: userId, username, type: 'access' };
  return jwt.sign(payload, env.jwtAccessSecret, {
    expiresIn: env.accessTokenTtlMinutes * 60,
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const payload = jwt.verify(token, env.jwtAccessSecret) as AccessTokenPayload;
  if (payload.type !== 'access') {
    throw new Error('Invalid token type');
  }
  return payload;
}

export function createRefreshTokenValue(): string {
  return createHash('sha256')
    .update(`${Date.now()}-${randomInt(1e9)}-${Math.random()}`)
    .digest('hex');
}

export function refreshExpiryDate(): Date {
  const d = new Date();
  d.setDate(d.getDate() + env.refreshTokenTtlDays);
  return d;
}

export function otpExpiryDate(): Date {
  const d = new Date();
  d.setMinutes(d.getMinutes() + AUTH_LIMITS.otpTtlMinutes);
  return d;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  if (local.length <= 2) return `${local[0] ?? ''}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}
