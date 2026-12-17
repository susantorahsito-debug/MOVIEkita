import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors';

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = req.requestId || 'unknown';

  if (err instanceof ZodError) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Data yang dikirim tidak valid.',
        requestId,
        details: err.errors.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        requestId,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err && typeof err === 'object' && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    // gRPC UNAVAILABLE (14) or PERMISSION_DENIED (7) / UNAUTHENTICATED (16)
    if (code === 14 || code === 'unavailable') {
      res.status(503).json({
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'Layanan database Firestore sedang tidak tersedia.',
          requestId,
        },
      });
      return;
    }
    if (code === 6 || code === 'already-exists') {
      res.status(409).json({
        error: {
          code: 'CONFLICT',
          message: 'Data sudah terdaftar.',
          requestId,
        },
      });
      return;
    }
  }

  console.error(`[${requestId}] Unhandled error:`, err);
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Terjadi kesalahan pada server. Silakan coba lagi.',
      requestId,
    },
  });
}
