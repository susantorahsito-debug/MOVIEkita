import { Router, Request, Response, NextFunction } from 'express';
import { listMoviesQuerySchema } from './movies.schema';
import { getMovieByIdOrSlug, listMovies } from './movies.service';

export const moviesRouter = Router();

moviesRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = listMoviesQuerySchema.parse(req.query);
    const result = await listMovies(query);
    res.set('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
});

moviesRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const movie = await getMovieByIdOrSlug(String(req.params.id));
    res.set('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
    res.status(200).json({ data: { movie } });
  } catch (err) {
    next(err);
  }
});
