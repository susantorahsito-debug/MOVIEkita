import { z } from 'zod';

export const listCinemasQuerySchema = z.object({
  city: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type ListCinemasQuery = z.infer<typeof listCinemasQuerySchema>;
