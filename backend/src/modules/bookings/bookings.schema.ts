import { z } from 'zod';

export const createBookingSchema = z.object({
  showtimeId: z.string().uuid('Format showtimeId tidak valid.'),
  seatIds: z
    .array(z.string().uuid('Format seatId tidak valid.'))
    .min(1, 'Pilih minimal 1 kursi.')
    .max(8, 'Maksimal 8 kursi per transaksi.')
    .refine((ids) => new Set(ids).size === ids.length, {
      message: 'Terdapat duplikasi kursi pada pilihan Anda.',
    }),
});

export const listBookingsQuerySchema = z.object({
  status: z
    .enum([
      'pending_payment',
      'paid',
      'payment_failed',
      'expired',
      'cancelled',
      'completed',
    ])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type ListBookingsQuery = z.infer<typeof listBookingsQuerySchema>;
