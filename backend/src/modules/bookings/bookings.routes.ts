import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { createBookingSchema, listBookingsQuerySchema } from './bookings.schema';
import {
  cancelBooking,
  createBooking,
  getBookingDetail,
  listUserBookings,
} from './bookings.service';

export const bookingsRouter = Router();

bookingsRouter.use(requireAuth);

bookingsRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = createBookingSchema.parse(req.body);
    const booking = await createBooking(req.user!.userId, input);
    res.status(201).json({ data: booking });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const query = listBookingsQuerySchema.parse(req.query);
    const result = await listUserBookings(req.user!.userId, query);
    res.status(200).json({ data: result });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const booking = await getBookingDetail(String(req.params.id), req.user!);
    res.status(200).json({ data: { booking } });
  } catch (err) {
    next(err);
  }
});

bookingsRouter.post('/:id/cancel', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const booking = await cancelBooking(String(req.params.id), req.user!.userId);
    res.status(200).json({ data: { booking } });
  } catch (err) {
    next(err);
  }
});
