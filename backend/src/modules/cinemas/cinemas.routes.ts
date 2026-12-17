import { Router, Request, Response, NextFunction } from 'express';
import { listCinemasQuerySchema } from './cinemas.schema';
import { getCinemaById, listCinemas } from './cinemas.service';

export const cinemasRouter = Router();

cinemasRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = listCinemasQuerySchema.parse(req.query);
    const result = await listCinemas(query);
    res.set('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
});

cinemasRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const cinema = await getCinemaById(String(req.params.id));
    res.set('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
    res.status(200).json({ data: { cinema } });
  } catch (err) {
    next(err);
  }
});
