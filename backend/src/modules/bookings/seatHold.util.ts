import { COLLECTIONS, getDb } from '../../lib/firebase';
import { chunkArray, queryWhereIn, snapToList } from '../../lib/firestore-helpers';
import {
  BookingDoc,
  BookingSeatDoc,
  BookingSeatStatus,
  BookingStatus,
  SeatHoldDoc,
  SeatHoldStatus,
} from '../../lib/types';

/**
 * Releases expired seat holds (optionally scoped to a showtime),
 * transitioning their bookings to `expired` and booking_seats to `released`.
 */
export async function releaseExpiredSeatHolds(showtimeId?: string): Promise<number> {
  const db = getDb();
  const now = new Date();

  const holdsSnap = showtimeId
    ? await db.collection(COLLECTIONS.seatHolds).where('showtimeId', '==', showtimeId).get()
    : await db.collection(COLLECTIONS.seatHolds).where('status', '==', SeatHoldStatus.held).get();

  const expiredHolds = snapToList<SeatHoldDoc>(holdsSnap.docs).filter(
    (h) => h.status === SeatHoldStatus.held && h.expiresAt <= now
  );

  if (expiredHolds.length === 0) {
    return 0;
  }

  const bookingIds = Array.from(new Set(expiredHolds.map((h) => h.bookingId)));

  const [bookings, bookingSeats] = await Promise.all([
    queryWhereIn<BookingDoc>(COLLECTIONS.bookings, 'id', bookingIds),
    queryWhereIn<BookingSeatDoc>(COLLECTIONS.bookingSeats, 'bookingId', bookingIds),
  ]);

  const ops: Array<(batch: FirebaseFirestore.WriteBatch) => void> = [];

  for (const hold of expiredHolds) {
    ops.push((batch) => batch.delete(db.collection(COLLECTIONS.seatHolds).doc(hold.id)));
  }

  for (const b of bookings) {
    if (b.status === BookingStatus.pending_payment) {
      ops.push((batch) =>
        batch.update(db.collection(COLLECTIONS.bookings).doc(b.id), {
          status: BookingStatus.expired,
          updatedAt: now,
        })
      );
    }
  }

  for (const bs of bookingSeats) {
    if (bs.status === BookingSeatStatus.held) {
      ops.push((batch) =>
        batch.update(db.collection(COLLECTIONS.bookingSeats).doc(bs.id), {
          status: BookingSeatStatus.released,
        })
      );
    }
  }

  for (const chunk of chunkArray(ops, 450)) {
    const batch = db.batch();
    for (const op of chunk) {
      op(batch);
    }
    await batch.commit();
  }

  return expiredHolds.length;
}
