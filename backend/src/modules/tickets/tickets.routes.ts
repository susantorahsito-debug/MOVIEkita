import { Router, Request, Response, NextFunction } from 'express';
import { requireAdmin, requireAuth } from '../../middlewares/auth';
import { listTicketsQuerySchema, verifyTicketSchema } from './tickets.schema';
import {
  getTicketDetail,
  listUserTickets,
  verifyTicket,
} from './tickets.service';

export const ticketsRouter = Router();

ticketsRouter.use(requireAuth);

ticketsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = listTicketsQuerySchema.parse(req.query);
    const result = await listUserTickets(req.user!.userId, query.page, query.limit);
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
});

ticketsRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const ticket = await getTicketDetail(String(req.params.id), req.user!);
    res.status(200).json({ data: { ticket } });
  } catch (err) {
    next(err);
  }
});

ticketsRouter.post(
  '/verify',
  requireAdmin,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = verifyTicketSchema.parse(req.body);
      const result = await verifyTicket(
        input.ticketToken,
        input.showtimeId,
        req.user?.userId
      );
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);
