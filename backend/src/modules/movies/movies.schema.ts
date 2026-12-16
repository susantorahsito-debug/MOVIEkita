import { z } from 'zod';

export const listMoviesQuerySchema = z.object({
  q: z.string().trim().optional(),
  status: z.enum(['now_showing', 'coming_soon', 'archived', 'all']).default('all'),
  popular: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type ListMoviesQuery = z.infer<typeof listMoviesQuerySchema>;
