import { Router } from 'express';
import { COLLECTIONS, getDb } from '../../lib/firebase';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  res.status(200).json({
    data: {
      status: 'ok',
      service: 'moviekita-api',
      database: 'firestore',
      timestamp: new Date().toISOString(),
    },
  });
});

healthRouter.get('/ready', async (req, res) => {
  try {
    const db = getDb();
    await db.collection(COLLECTIONS.movies).limit(1).get();
    res.status(200).json({
      data: {
        status: 'ready',
        database: 'firestore-connected',
        timestamp: new Date().toISOString(),
      },
    });
  } catch {
    res.status(503).json({
      error: {
        code: 'DB_UNAVAILABLE',
        message: 'Database Firestore belum terhubung atau kredensial belum dikonfigurasi.',
        requestId: req.requestId || 'unknown',
      },
    });
  }
});
