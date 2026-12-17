import { Router, Request, Response, NextFunction } from 'express';
import { requireAdmin, requireAuth } from '../../middlewares/auth';
import {
  adminReportQuerySchema,
  bulkGenerateSeatsSchema,
  bulkUpdateShowtimePriceSchema,
  createCinemaSchema,
  createMovieSchema,
  createMovieWithShowtimesSchema,
  createSeatSchema,
  createShowtimeSchema,
  createStudioSchema,
  listTransactionsQuerySchema,
  updateCinemaSchema,
  updateMovieSchema,
  updateSeatSchema,
  updateShowtimeSchema,
  updateStudioSchema,
} from './admin.schema';
import {
  adminBulkGenerateSeats,
  adminBulkUpdateShowtimePrice,
  adminCreateCinema,
  adminCreateMovie,
  adminCreateMovieWithShowtimes,
  adminCreateSeat,
  adminCreateShowtime,
  adminCreateStudio,
  adminDeleteCinema,
  adminDeleteMovie,
  adminDeleteShowtime,
  adminGetMovie,
  adminListCinemas,
  adminListMovies,
  adminListSeats,
  adminListShowtimes,
  adminListStudios,
  adminListTransactions,
  adminUpdateCinema,
  adminUpdateMovie,
  adminUpdateSeat,
  adminUpdateShowtime,
  adminUpdateStudio,
  getAdminFullReport,
  getDashboardSummary,
  listAuditLogs,
} from './admin.service';
import { importMoviesFromTmdb2026 } from '../movies/tmdb.service';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireAdmin);

adminRouter.get('/dashboard', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const summary = await getDashboardSummary();
    res.status(200).json({ data: summary });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/audit-logs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Number(req.query.page || 1);
    const limit = Math.min(50, Number(req.query.limit || 30));
    const logs = await listAuditLogs(page, limit);
    res.status(200).json({ data: logs });
  } catch (err) {
    next(err);
  }
});

// Movies
adminRouter.get('/movies', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const page = Number(req.query.page || 1);
    const limit = Math.min(50, Number(req.query.limit || 50));
    const result = await adminListMovies(q, status, page, limit);
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/movies', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = createMovieSchema.parse(req.body);
    const movie = await adminCreateMovie(req.user!.userId, input);
    res.status(201).json({ data: { movie } });
  } catch (err) {
    next(err);
  }
});

adminRouter.post(
  '/movies-with-showtimes',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = createMovieWithShowtimesSchema.parse(req.body);
      const result = await adminCreateMovieWithShowtimes(req.user!.userId, input);
      res.status(201).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.post(
  '/movies/import-tmdb',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const limit = Number(req.body?.limit || 10);
      const result = await importMoviesFromTmdb2026({
        limit,
        actorId: req.user!.userId,
        createShowtimes: true,
      });
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get('/movies/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const movie = await adminGetMovie(String(req.params.id));
    res.status(200).json({ data: { movie } });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/movies/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = updateMovieSchema.parse(req.body);
    const movie = await adminUpdateMovie(req.user!.userId, String(req.params.id), input);
    res.status(200).json({ data: { movie } });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/movies/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await adminDeleteMovie(req.user!.userId, String(req.params.id));
    res.status(200).json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// Cinemas
adminRouter.get('/cinemas', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const items = await adminListCinemas();
    res.status(200).json({ data: { items } });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/cinemas', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = createCinemaSchema.parse(req.body);
    const cinema = await adminCreateCinema(req.user!.userId, input);
    res.status(201).json({ data: { cinema } });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/cinemas/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = updateCinemaSchema.parse(req.body);
    const cinema = await adminUpdateCinema(req.user!.userId, String(req.params.id), input);
    res.status(200).json({ data: { cinema } });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/cinemas/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await adminDeleteCinema(req.user!.userId, String(req.params.id));
    res.status(200).json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// Studios
adminRouter.get('/studios', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const cinemaId = typeof req.query.cinemaId === 'string' ? req.query.cinemaId : undefined;
    const items = await adminListStudios(cinemaId);
    res.status(200).json({ data: { items } });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/studios', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = createStudioSchema.parse(req.body);
    const studio = await adminCreateStudio(req.user!.userId, input);
    res.status(201).json({ data: { studio } });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/studios/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = updateStudioSchema.parse(req.body);
    const studio = await adminUpdateStudio(req.user!.userId, String(req.params.id), input);
    res.status(200).json({ data: { studio } });
  } catch (err) {
    next(err);
  }
});

// Seats
adminRouter.get('/seats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const studioId = String(req.query.studioId || '');
    const items = studioId ? await adminListSeats(studioId) : [];
    res.status(200).json({ data: { items } });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/seats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = createSeatSchema.parse(req.body);
    const seat = await adminCreateSeat(req.user!.userId, input);
    res.status(201).json({ data: { seat } });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/seats/bulk', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = bulkGenerateSeatsSchema.parse(req.body);
    const result = await adminBulkGenerateSeats(req.user!.userId, input);
    res.status(201).json({ data: result });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/seats/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = updateSeatSchema.parse(req.body);
    const seat = await adminUpdateSeat(req.user!.userId, String(req.params.id), input);
    res.status(200).json({ data: { seat } });
  } catch (err) {
    next(err);
  }
});

// Showtimes
adminRouter.get('/showtimes', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await adminListShowtimes({
      movieId: typeof req.query.movieId === 'string' ? req.query.movieId : undefined,
      cinemaId: typeof req.query.cinemaId === 'string' ? req.query.cinemaId : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      page: Number(req.query.page || 1),
      limit: Math.min(50, Number(req.query.limit || 30)),
    });
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/showtimes', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = createShowtimeSchema.parse(req.body);
    const showtime = await adminCreateShowtime(req.user!.userId, input);
    res.status(201).json({ data: { showtime } });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch(
  '/showtimes/bulk-price',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = bulkUpdateShowtimePriceSchema.parse(req.body);
      const result = await adminBulkUpdateShowtimePrice(req.user!.userId, input);
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.patch('/showtimes/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = updateShowtimeSchema.parse(req.body);
    const showtime = await adminUpdateShowtime(req.user!.userId, String(req.params.id), input);
    res.status(200).json({ data: { showtime } });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/showtimes/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    await adminDeleteShowtime(req.user!.userId, String(req.params.id));
    res.status(200).json({ data: { deleted: true } });
  } catch (err) {
    next(err);
  }
});

// Transactions
adminRouter.get('/transactions', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = listTransactionsQuerySchema.parse(req.query);
    const result = await adminListTransactions(query);
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
});

// Complete Reports (Revenue, Booked Seats, Occupancy, Transactions)
adminRouter.get('/reports/full', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = adminReportQuerySchema.parse(req.query);
    const report = await getAdminFullReport(query);
    res.status(200).json({ data: report });
  } catch (err) {
    next(err);
  }
});
