import { z } from 'zod';

export const createMovieSchema = z.object({
  title: z.string().trim().min(1, 'Judul wajib diisi.').max(200),
  slug: z.string().trim().min(1).max(220).optional(),
  synopsis: z.string().trim().min(10, 'Sinopsis minimal 10 karakter.'),
  genre: z.string().trim().min(2, 'Genre wajib diisi.').max(120),
  durationMinutes: z.coerce.number().int().min(15).max(600),
  ageRating: z.string().trim().min(1, 'Rating usia wajib diisi.').max(20),
  director: z.string().trim().min(2, 'Sutradara wajib diisi.').max(150),
  cast: z.string().trim().min(2, 'Pemeran wajib diisi.'),
  posterUrl: z.string().trim().url('URL poster tidak valid.'),
  bannerUrl: z.string().trim().url('URL banner tidak valid.'),
  spineColor: z.string().trim().max(32).optional().nullable(),
  trailerUrl: z.string().trim().url('URL trailer tidak valid.'),
  releaseDate: z.string().trim().min(4, 'Tanggal rilis wajib diisi.'),
  rating: z.coerce.number().min(0).max(10).optional().nullable(),
  status: z.enum(['now_showing', 'coming_soon', 'archived']).default('now_showing'),
  isPopular: z.boolean().default(false),
});

export const updateMovieSchema = createMovieSchema.partial();

export const createCinemaSchema = z.object({
  name: z.string().trim().min(2, 'Nama bioskop minimal 2 karakter.').max(160),
  city: z.string().trim().min(2, 'Kota minimal 2 karakter.').max(100),
  address: z.string().trim().min(5, 'Alamat minimal 5 karakter.'),
  status: z.enum(['active', 'inactive']).default('active'),
});

export const updateCinemaSchema = createCinemaSchema.partial();

export const createStudioSchema = z.object({
  cinemaId: z.string().uuid('Format cinemaId tidak valid.'),
  name: z.string().trim().min(1, 'Nama studio wajib diisi.').max(80),
  capacity: z.coerce.number().int().min(1).max(500),
  status: z.enum(['active', 'inactive']).default('active'),
});

export const updateStudioSchema = createStudioSchema.omit({ cinemaId: true }).partial();

export const createSeatSchema = z.object({
  studioId: z.string().uuid('Format studioId tidak valid.'),
  rowLabel: z.string().trim().min(1).max(8).transform((v) => v.toUpperCase()),
  seatNumber: z.coerce.number().int().min(1).max(50),
  seatType: z.enum(['regular', 'vip']).default('regular'),
  isActive: z.boolean().default(true),
});

export const bulkGenerateSeatsSchema = z.object({
  studioId: z.string().uuid('Format studioId tidak valid.'),
  rows: z
    .array(z.string().trim().min(1).max(8).transform((v) => v.toUpperCase()))
    .min(1, 'Minimal 1 baris.')
    .max(20),
  seatsPerRow: z.coerce.number().int().min(1).max(20),
  vipRows: z
    .array(z.string().trim().min(1).max(8).transform((v) => v.toUpperCase()))
    .optional()
    .default([]),
});

export const updateSeatSchema = z.object({
  seatType: z.enum(['regular', 'vip']).optional(),
  isActive: z.boolean().optional(),
});

export const createShowtimeSchema = z.object({
  movieId: z.string().uuid('Format movieId tidak valid.'),
  studioId: z.string().uuid('Format studioId tidak valid.'),
  startsAt: z.string().datetime({ message: 'Format waktu startsAt harus ISO datetime.' }),
  basePrice: z.coerce.number().int().min(0, 'Harga tidak boleh negatif.'),
  status: z.enum(['active', 'inactive', 'cancelled']).default('active'),
});

export const updateShowtimeSchema = z.object({
  startsAt: z.string().datetime().optional(),
  basePrice: z.coerce.number().int().min(0).optional(),
  status: z.enum(['active', 'inactive', 'cancelled']).optional(),
});

export const bulkUpdateShowtimePriceSchema = z.object({
  basePrice: z.coerce.number().int().min(0, 'Harga tiket tidak boleh negatif.'),
  movieId: z.string().uuid('Format movieId tidak valid.').optional(),
  studioId: z.string().uuid('Format studioId tidak valid.').optional(),
  cinemaId: z.string().uuid('Format cinemaId tidak valid.').optional(),
  onlyActive: z.boolean().default(true),
});

export const createMovieWithShowtimesSchema = createMovieSchema.extend({
  showtimes: z
    .array(
      z.object({
        studioId: z.string().uuid('Format studioId tidak valid.'),
        startsAt: z.string().datetime({ message: 'Format waktu startsAt harus ISO datetime.' }),
        basePrice: z.coerce.number().int().min(0, 'Harga tiket tidak boleh negatif.'),
      })
    )
    .optional()
    .default([]),
});

export const adminReportQuerySchema = z.object({
  startDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format startDate harus YYYY-MM-DD.')
    .optional(),
  endDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format endDate harus YYYY-MM-DD.')
    .optional(),
  movieId: z.string().uuid().optional(),
  cinemaId: z.string().uuid().optional(),
  showtimeId: z.string().uuid().optional(),
  seatStatus: z.enum(['all', 'confirmed', 'held']).optional().default('all'),
});

export const listTransactionsQuerySchema = z.object({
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
  q: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
