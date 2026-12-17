import express, { Request } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { requestIdMiddleware } from './middlewares/requestId';
import { errorHandler } from './middlewares/errorHandler';
import { healthRouter } from './modules/health/health.routes';
import { authRouter } from './modules/auth/auth.routes';
import { moviesRouter } from './modules/movies/movies.routes';
import { cinemasRouter } from './modules/cinemas/cinemas.routes';
import { showtimesRouter } from './modules/showtimes/showtimes.routes';
import { bookingsRouter } from './modules/bookings/bookings.routes';
import { paymentsRouter } from './modules/payments/payments.routes';
import { ticketsRouter } from './modules/tickets/tickets.routes';
import { adminRouter } from './modules/admin/admin.routes';
import { aiRouter } from './modules/ai/ai.routes';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(requestIdMiddleware);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const allowed = new Set(
          env.frontendUrl
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        );
        if (allowed.has(origin) || origin.endsWith('.vercel.app')) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak percobaan. Silakan coba lagi beberapa saat lagi.',
      },
    },
  });

  const transactionLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak permintaan transaksi. Silakan coba lagi sebentar lagi.',
      },
    },
  });

  const aiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak permintaan ke AI Concierge. Silakan coba lagi sebentar lagi.',
      },
    },
  });

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authLimiter, authRouter);
  app.use('/api/movies', moviesRouter);
  app.use('/api/cinemas', cinemasRouter);
  app.use('/api/showtimes', showtimesRouter);
  app.use('/api/bookings', transactionLimiter, bookingsRouter);
  app.use('/api/payments', transactionLimiter, paymentsRouter);
  app.use('/api/tickets', ticketsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/ai', aiLimiter, aiRouter);

  app.use((req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
        requestId: req.requestId || 'unknown',
      },
    });
  });

  app.use(errorHandler);
  return app;
}
