import { config as loadEnv } from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// server/src/config → repo root
loadEnv({ path: path.resolve(__dirname, '../../../.env') });
loadEnv({ path: path.resolve(__dirname, '../../.env') });
loadEnv();
function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.API_PORT ?? 4000),
  mongoUri: required('MONGODB_URI', 'mongodb://127.0.0.1:27017/ramakoti'),
  /** When true, start an ephemeral in-memory MongoDB (no Docker/Atlas needed). */
  useMemoryDb:
    (process.env.USE_MEMORY_DB ?? 'false') === 'true' ||
    (process.env.MONGODB_URI ?? '') === 'memory',
  jwtAccessSecret: required('JWT_ACCESS_SECRET', 'dev-access-secret-change-me'),
  jwtRefreshSecret: required('JWT_REFRESH_SECRET', 'dev-refresh-secret-change-me'),
  accessTokenTtlMinutes: Number(process.env.ACCESS_TOKEN_TTL_MINUTES ?? 30),
  refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 30),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  cookieSecure: (process.env.COOKIE_SECURE ?? 'false') === 'true',
  /** When true (default in development), OTP is logged to the console. */
  logOtp: (process.env.LOG_OTP ?? 'true') === 'true',
  emailFrom: process.env.EMAIL_FROM ?? 'Ramakoti <noreply@ramakoti.app>',
  resendApiKey: process.env.RESEND_API_KEY ?? '',
};
