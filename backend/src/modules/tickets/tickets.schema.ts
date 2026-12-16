import { z } from 'zod';

export const verifyTicketSchema = z.object({
  ticketToken: z.string().trim().min(10, 'Token tiket tidak valid.'),
  showtimeId: z.string().uuid('Format showtimeId tidak valid.').optional(),
});

export const listTicketsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
