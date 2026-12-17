import { Router } from 'express';
import { prisma } from '../../lib/prisma';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  res.status(200).json({
    data: {
      status: 'ok',
      service: 'moviekita-api',
      timestamp: new Date().toISOString(),
    },
  });
});

healthRouter.get('/ready', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      data: {
        status: 'ready',
        database: 'connected',
        timestamp: new Date().toISOString(),
      },
    });
  } catch {
    res.status(503).json({
      error: {
        code: 'DB_UNAVAILABLE',
        message: 'Database belum terhubung atau tidak siap.',
        requestId: req.requestId || 'unknown',
      },
    });
  }
});
