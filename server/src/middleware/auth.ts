import type { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

export type AuthedRequest = Request & {
  user?: { id: string; username: string };
};

export function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;

  if (!token) {
    return next(new AppError('Please sign in to continue.', 401, 'UNAUTHORIZED'));
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, username: payload.username };
    return next();
  } catch {
    return next(new AppError('Session expired. Please sign in again.', 401, 'UNAUTHORIZED'));
  }
}
