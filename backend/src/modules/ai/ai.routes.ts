import { Router, Request, Response, NextFunction } from 'express';
import { conciergeRequestSchema } from './ai.schema';
import { runCinemaConcierge } from './ai.service';

export const aiRouter = Router();

aiRouter.post('/concierge', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = conciergeRequestSchema.parse(req.body);
    const result = await runCinemaConcierge(parsed);
    res.set('Cache-Control', 'no-store');
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
});
