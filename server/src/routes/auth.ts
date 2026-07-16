import { Router } from 'express';
import * as authService from '../services/auth.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';
import { env } from '../config/env.js';

export const authRouter = Router();

const REFRESH_COOKIE = 'ramakoti_refresh';

function setRefreshCookie(res: import('express').Response, refreshToken: string) {
  res.cookie(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: 'lax',
    path: '/auth',
    maxAge: env.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(res: import('express').Response) {
  res.clearCookie(REFRESH_COOKIE, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: 'lax',
    path: '/auth',
  });
}

function deviceInfo(req: import('express').Request): string {
  return String(req.headers['user-agent'] ?? '').slice(0, 200);
}

function refreshFromRequest(req: import('express').Request): string | undefined {
  const fromCookie = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  const fromBody = (req.body as { refreshToken?: string } | undefined)?.refreshToken;
  return fromCookie || fromBody || undefined;
}

authRouter.post('/signup', async (req, res, next) => {
  try {
    const result = await authService.signup(req.body, deviceInfo(req));
    setRefreshCookie(res, result.refreshToken);
    res.status(201).json({
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/signin', async (req, res, next) => {
  try {
    const result = await authService.signin(req.body, deviceInfo(req));
    setRefreshCookie(res, result.refreshToken);
    res.json({
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    await authService.logout(refreshFromRequest(req));
    clearRefreshCookie(res);
    res.json({ message: 'Signed out.' });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password', async (req, res, next) => {
  try {
    const result = await authService.forgotPassword(req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/verify-otp', async (req, res, next) => {
  try {
    const result = await authService.verifyOtp(req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/reset-password', async (req, res, next) => {
  try {
    const result = await authService.resetPassword(req.body);
    clearRefreshCookie(res);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const result = await authService.refresh(refreshFromRequest(req), deviceInfo(req));
    setRefreshCookie(res, result.refreshToken);
    res.json({
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
  } catch (err) {
    next(err);
  }
});

export const meRouter = Router();

meRouter.get('/', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const user = await authService.getMe(req.user!.id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
});
