import { z } from 'zod';

export const listShowtimesQuerySchema = z.object({
  movieId: z.string().trim().optional(),
  city: z.string().trim().optional(),
  cinemaId: z.string().uuid('Format cinemaId tidak valid.').optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.')
    .optional(),
});

export type ListShowtimesQuery = z.infer<typeof listShowtimesQuerySchema>;
