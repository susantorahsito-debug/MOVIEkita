import { z } from 'zod';

export const paymentMethodEnum = z.enum(['QRIS', 'VA_BCA', 'VA_MANDIRI', 'VA_BRI']);

export const createPaymentSchema = z.object({
  bookingId: z.string().uuid('Format bookingId tidak valid.'),
  method: paymentMethodEnum,
});

export const webhookPayloadSchema = z.object({
  providerReference: z.string().trim().min(4),
  status: z.enum(['paid', 'failed', 'expired']),
  amount: z.number().int().positive(),
  eventId: z.string().trim().min(4),
});

export const sandboxSimulateSchema = z.object({
  paymentId: z.string().uuid('Format paymentId tidak valid.'),
  outcome: z.enum(['paid', 'failed']),
});

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
export type WebhookPayloadInput = z.infer<typeof webhookPayloadSchema>;
