import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { AppError } from '../../lib/errors';
import {
  createPaymentSchema,
  sandboxSimulateSchema,
  webhookPayloadSchema,
} from './payments.schema';
import {
  createPayment,
  processPaymentWebhook,
  simulateSandboxPayment,
  verifyWebhookSignature,
} from './payments.service';

export const paymentsRouter = Router();

paymentsRouter.post('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = createPaymentSchema.parse(req.body);
    const idempotencyKey = req.header('idempotency-key') || undefined;
    const payment = await createPayment(req.user!.userId, input, idempotencyKey);
    res.status(201).json({ data: payment });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post('/webhook', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const signature = req.header('x-moviekita-signature') || '';
    const rawBody =
      (req as Request & { rawBody?: string }).rawBody ?? JSON.stringify(req.body);

    if (!verifyWebhookSignature(rawBody, signature)) {
      throw new AppError(400, 'INVALID_WEBHOOK_SIGNATURE', 'Signature webhook tidak valid.');
    }

    const payload = webhookPayloadSchema.parse(req.body);
    const result = await processPaymentWebhook(payload);
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post(
  '/sandbox-simulate',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = sandboxSimulateSchema.parse(req.body);
      const result = await simulateSandboxPayment(
        req.user!.userId,
        input.paymentId,
        input.outcome
      );
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);
