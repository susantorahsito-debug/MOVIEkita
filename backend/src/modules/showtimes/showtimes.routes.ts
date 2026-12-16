import { Router, Request, Response, NextFunction } from 'express';
import { listShowtimesQuerySchema } from './showtimes.schema';
import { getShowtimeSeats, listShowtimes } from './showtimes.service';

export const showtimesRouter = Router();

showtimesRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = listShowtimesQuerySchema.parse(req.query);
    const result = await listShowtimes(query);
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
});

showtimesRouter.get('/:id/seats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await getShowtimeSeats(String(req.params.id));
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
});
