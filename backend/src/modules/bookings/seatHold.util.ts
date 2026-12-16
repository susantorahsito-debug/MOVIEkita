import { BookingSeatStatus, BookingStatus, Prisma, SeatHoldStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';

type DbClient = Prisma.TransactionClient | typeof prisma;

/**
 * Releases expired seat holds (optionally scoped to a showtime),
 * transitioning their bookings to `expired` and booking_seats to `released`.
 */
export async function releaseExpiredSeatHolds(
  showtimeId?: string,
  tx?: Prisma.TransactionClient
): Promise<number> {
  const now = new Date();

  const run = async (db: DbClient): Promise<number> => {
    const expiredHolds = await db.seatHold.findMany({
      where: {
        status: SeatHoldStatus.held,
        expiresAt: { lte: now },
        ...(showtimeId ? { showtimeId } : {}),
      },
      select: { id: true, bookingId: true },
    });

    if (expiredHolds.length === 0) {
      return 0;
    }

    const holdIds = expiredHolds.map((h) => h.id);
    const bookingIds = Array.from(new Set(expiredHolds.map((h) => h.bookingId)));

    await db.seatHold.deleteMany({
      where: { id: { in: holdIds } },
    });

    await db.booking.updateMany({
      where: {
        id: { in: bookingIds },
        status: BookingStatus.pending_payment,
      },
      data: { status: BookingStatus.expired },
    });

    await db.bookingSeat.updateMany({
      where: {
        bookingId: { in: bookingIds },
        status: BookingSeatStatus.held,
      },
      data: { status: BookingSeatStatus.released },
    });

    return expiredHolds.length;
  };

  if (tx) {
    return run(tx);
  }

  return prisma.$transaction(async (innerTx) => run(innerTx));
}
