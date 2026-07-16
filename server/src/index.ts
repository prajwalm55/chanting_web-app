import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import { authRouter, meRouter } from './routes/auth.js';
import { accountRouter, syncRouter } from './routes/sync.js';
import { errorHandler } from './utils/errors.js';

async function main() {
  await connectDb();

  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
    })
  );
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please try again later.' },
  });

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'ramakoti-api' });
  });

  app.use('/auth', authLimiter, authRouter);
  app.use('/me', meRouter);
  app.use('/sync', syncRouter);
  app.use('/account', accountRouter);

  app.use(errorHandler);

  app.listen(env.port, () => {
    console.log(`[api] Ramakoti API listening on http://localhost:${env.port}`);
    if (env.logOtp) {
      console.log('[api] OTP codes will be logged to this console (LOG_OTP=true)');
    }
  });
}

main().catch((err) => {
  console.error('Failed to start API:', err);
  process.exit(1);
});
