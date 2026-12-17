import crypto from 'crypto';
import { COLLECTIONS, getDb } from '../../lib/firebase';
import {
  docToData,
  getDocsMapByIds,
  queryWhereIn,
  seatHoldDocId,
  snapToList,
} from '../../lib/firestore-helpers';
import {
  BookingDoc,
  BookingSeatDoc,
  BookingSeatStatus,
  BookingStatus,
  CinemaDoc,
  MovieDoc,
  PaymentDoc,
  SeatDoc,
  SeatHoldDoc,
  SeatHoldStatus,
  SeatType,
  ShowtimeDoc,
  ShowtimeStatus,
  StudioDoc,
  TicketDoc,
  UserRole,
} from '../../lib/types';
import { AppError } from '../../lib/errors';
import { env } from '../../config/env';
import { releaseExpiredSeatHolds } from './seatHold.util';
import { VIP_SURCHARGE_IDR } from '../showtimes/showtimes.service';
import { CreateBookingInput, ListBookingsQuery } from './bookings.schema';

function generateBookingCode(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `MVK-${datePart}-${randomPart}`;
}

export async function createBooking(userId: string, input: CreateBookingInput) {
  const db = getDb();
  const now = new Date();
  const holdMinutes = Math.min(10, Math.max(5, env.seatHoldMinutes));
  const holdExpiresAt = new Date(now.getTime() + holdMinutes * 60_000);

  await releaseExpiredSeatHolds(input.showtimeId);

  const uniqueSeatIds = Array.from(new Set(input.seatIds));
  if (uniqueSeatIds.length !== input.seatIds.length) {
    throw new AppError(422, 'INVALID_SEAT_SELECTION', 'Terdapat duplikasi pilihan kursi.');
  }

  return db.runTransaction(async (tx) => {
    const showtimeRef = db.collection(COLLECTIONS.showtimes).doc(input.showtimeId);
    const seatRefs = uniqueSeatIds.map((id) => db.collection(COLLECTIONS.seats).doc(id));
    const holdRefs = uniqueSeatIds.map((id) =>
      db.collection(COLLECTIONS.seatHolds).doc(seatHoldDocId(input.showtimeId, id))
    );

    // 1. ALL READS FIRST (Firestore transaction requirement)
    const [showtimeSnap, ...seatAndHoldSnaps] = await Promise.all([
      tx.get(showtimeRef),
      ...seatRefs.map((r) => tx.get(r)),
      ...holdRefs.map((r) => tx.get(r)),
    ]);

    const seatSnaps = seatAndHoldSnaps.slice(0, seatRefs.length);
    const holdSnaps = seatAndHoldSnaps.slice(seatRefs.length);

    const showtime = docToData<ShowtimeDoc>(showtimeSnap);
    if (!showtime) {
      throw new AppError(404, 'SHOWTIME_NOT_FOUND', 'Jadwal tayang tidak ditemukan.');
    }

    if (showtime.status !== ShowtimeStatus.active || showtime.startsAt <= now) {
      throw new AppError(
        409,
        'SHOWTIME_INACTIVE',
        'Jadwal tayang sudah tidak aktif atau telah dimulai.'
      );
    }

    const seats: SeatDoc[] = [];
    for (const snap of seatSnaps) {
      const seat = docToData<SeatDoc>(snap);
      if (seat && seat.studioId === showtime.studioId) {
        seats.push(seat);
      }
    }

    if (seats.length !== uniqueSeatIds.length) {
      throw new AppError(
        422,
        'INVALID_SEAT_SELECTION',
        'Sebagian kursi tidak valid untuk studio ini.'
      );
    }

    const inactiveSeat = seats.find((s) => !s.isActive);
    if (inactiveSeat) {
      throw new AppError(
        422,
        'SEAT_INACTIVE',
        `Kursi ${inactiveSeat.rowLabel}${inactiveSeat.seatNumber} sedang tidak tersedia.`
      );
    }

    for (const holdSnap of holdSnaps) {
      const existingHold = docToData<SeatHoldDoc>(holdSnap);
      if (existingHold) {
        const stillOccupied =
          existingHold.status === SeatHoldStatus.confirmed ||
          (existingHold.status === SeatHoldStatus.held && existingHold.expiresAt > now);
        if (stillOccupied) {
          throw new AppError(
            409,
            'SEAT_UNAVAILABLE',
            'Kursi baru saja dipilih pengguna lain. Silakan pilih kursi yang masih tersedia.'
          );
        }
      }
    }

    const seatPricePairs = seats.map((seat) => ({
      seat,
      price:
        seat.seatType === SeatType.vip
          ? showtime.basePrice + VIP_SURCHARGE_IDR
          : showtime.basePrice,
    }));

    const subtotal = seatPricePairs.reduce((sum, item) => sum + item.price, 0);
    const adminFee = env.adminFeeIdr;
    const total = subtotal + adminFee;

    const bookingId = crypto.randomUUID();
    const bookingCode = generateBookingCode();

    const bookingDoc: BookingDoc = {
      id: bookingId,
      bookingCode,
      userId,
      showtimeId: showtime.id,
      status: BookingStatus.pending_payment,
      subtotal,
      adminFee,
      total,
      holdExpiresAt,
      createdAt: now,
      updatedAt: now,
    };

    // 2. ALL WRITES AFTER READS
    tx.set(db.collection(COLLECTIONS.bookings).doc(bookingId), bookingDoc);

    for (const { seat, price } of seatPricePairs) {
      const bsId = crypto.randomUUID();
      const bsDoc: BookingSeatDoc = {
        id: bsId,
        bookingId,
        showtimeId: showtime.id,
        seatId: seat.id,
        priceSnapshot: price,
        status: BookingSeatStatus.held,
        createdAt: now,
      };
      tx.set(db.collection(COLLECTIONS.bookingSeats).doc(bsId), bsDoc);

      const holdId = seatHoldDocId(showtime.id, seat.id);
      const holdDoc: SeatHoldDoc = {
        id: holdId,
        showtimeId: showtime.id,
        seatId: seat.id,
        bookingId,
        status: SeatHoldStatus.held,
        expiresAt: holdExpiresAt,
        createdAt: now,
      };
      tx.set(db.collection(COLLECTIONS.seatHolds).doc(holdId), holdDoc);
    }

    return {
      bookingId: bookingDoc.id,
      bookingCode: bookingDoc.bookingCode,
      status: bookingDoc.status,
      holdExpiresAt: bookingDoc.holdExpiresAt,
      subtotal: bookingDoc.subtotal,
      adminFee: bookingDoc.adminFee,
      total: bookingDoc.total,
      currency: 'IDR',
    };
  });
}

export async function listUserBookings(userId: string, query: ListBookingsQuery) {
  await releaseExpiredSeatHolds();

  const db = getDb();
  const snap = await db.collection(COLLECTIONS.bookings).where('userId', '==', userId).get();
  let bookings = snapToList<BookingDoc>(snap.docs);

  if (query.status) {
    bookings = bookings.filter((b) => b.status === query.status);
  }

  bookings.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const total = bookings.length;
  const skip = (query.page - 1) * query.limit;
  const paged = bookings.slice(skip, skip + query.limit);

  if (paged.length === 0) {
    return {
      items: [],
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  const bookingIds = paged.map((b) => b.id);
  const [showtimeMap, bookingSeats, payments] = await Promise.all([
    getDocsMapByIds<ShowtimeDoc>(
      COLLECTIONS.showtimes,
      paged.map((b) => b.showtimeId)
    ),
    queryWhereIn<BookingSeatDoc>(COLLECTIONS.bookingSeats, 'bookingId', bookingIds),
    queryWhereIn<PaymentDoc>(COLLECTIONS.payments, 'bookingId', bookingIds),
  ]);

  const [movieMap, studioMap, seatMap] = await Promise.all([
    getDocsMapByIds<MovieDoc>(
      COLLECTIONS.movies,
      Array.from(showtimeMap.values()).map((s) => s.movieId)
    ),
    getDocsMapByIds<StudioDoc>(
      COLLECTIONS.studios,
      Array.from(showtimeMap.values()).map((s) => s.studioId)
    ),
    getDocsMapByIds<SeatDoc>(
      COLLECTIONS.seats,
      bookingSeats.map((bs) => bs.seatId)
    ),
  ]);

  const cinemaMap = await getDocsMapByIds<CinemaDoc>(
    COLLECTIONS.cinemas,
    Array.from(studioMap.values()).map((s) => s.cinemaId)
  );

  const bsByBooking = new Map<string, BookingSeatDoc[]>();
  for (const bs of bookingSeats) {
    const list = bsByBooking.get(bs.bookingId) ?? [];
    list.push(bs);
    bsByBooking.set(bs.bookingId, list);
  }

  const paymentsByBooking = new Map<string, PaymentDoc[]>();
  for (const p of payments) {
    const list = paymentsByBooking.get(p.bookingId) ?? [];
    list.push(p);
    paymentsByBooking.set(p.bookingId, list);
  }

  const items = paged.map((b) => {
    const st = showtimeMap.get(b.showtimeId);
    const movie = st ? movieMap.get(st.movieId) : undefined;
    const studio = st ? studioMap.get(st.studioId) : undefined;
    const cinema = studio ? cinemaMap.get(studio.cinemaId) : undefined;
    const bPayments = (paymentsByBooking.get(b.id) ?? []).sort(
      (x, y) => y.createdAt.getTime() - x.createdAt.getTime()
    );

    return {
      ...b,
      showtime: st
        ? {
            ...st,
            movie: movie
              ? {
                  id: movie.id,
                  slug: movie.slug,
                  title: movie.title,
                  posterUrl: movie.posterUrl,
                  ageRating: movie.ageRating,
                  durationMinutes: movie.durationMinutes,
                }
              : null,
            studio: studio
              ? {
                  ...studio,
                  cinema: cinema
                    ? { id: cinema.id, name: cinema.name, city: cinema.city }
                    : null,
                }
              : null,
          }
        : null,
      bookingSeats: (bsByBooking.get(b.id) ?? []).map((bs) => {
        const seat = seatMap.get(bs.seatId);
        return {
          ...bs,
          seat: seat
            ? {
                id: seat.id,
                rowLabel: seat.rowLabel,
                seatNumber: seat.seatNumber,
                seatType: seat.seatType,
              }
            : null,
        };
      }),
      payments: bPayments.slice(0, 1),
    };
  });

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getBookingDetail(
  bookingId: string,
  requester: { userId: string; role: UserRole }
) {
  await releaseExpiredSeatHolds();

  const db = getDb();
  const snap = await db.collection(COLLECTIONS.bookings).doc(bookingId).get();
  const booking = docToData<BookingDoc>(snap);

  if (!booking) {
    throw new AppError(404, 'BOOKING_NOT_FOUND', 'Pesanan tidak ditemukan.');
  }

  if (booking.userId !== requester.userId && requester.role !== UserRole.admin) {
    throw new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke pesanan ini.');
  }

  const [showtimeSnap, bsSnap, paymentsSnap, ticketsSnap] = await Promise.all([
    db.collection(COLLECTIONS.showtimes).doc(booking.showtimeId).get(),
    db.collection(COLLECTIONS.bookingSeats).where('bookingId', '==', booking.id).get(),
    db.collection(COLLECTIONS.payments).where('bookingId', '==', booking.id).get(),
    db.collection(COLLECTIONS.tickets).where('bookingId', '==', booking.id).get(),
  ]);

  const showtime = docToData<ShowtimeDoc>(showtimeSnap);
  const bookingSeats = snapToList<BookingSeatDoc>(bsSnap.docs);
  const payments = snapToList<PaymentDoc>(paymentsSnap.docs).sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
  );
  const tickets = snapToList<TicketDoc>(ticketsSnap.docs);
  const ticketByBsId = new Map<string, TicketDoc>();
  for (const t of tickets) {
    ticketByBsId.set(t.bookingSeatId, t);
  }

  const [movieSnap, studioSnap, seatMap] = await Promise.all([
    showtime ? db.collection(COLLECTIONS.movies).doc(showtime.movieId).get() : null,
    showtime ? db.collection(COLLECTIONS.studios).doc(showtime.studioId).get() : null,
    getDocsMapByIds<SeatDoc>(
      COLLECTIONS.seats,
      bookingSeats.map((bs) => bs.seatId)
    ),
  ]);

  const movie = movieSnap ? docToData<MovieDoc>(movieSnap) : null;
  const studio = studioSnap ? docToData<StudioDoc>(studioSnap) : null;
  const cinemaSnap = studio
    ? await db.collection(COLLECTIONS.cinemas).doc(studio.cinemaId).get()
    : null;
  const cinema = cinemaSnap ? docToData<CinemaDoc>(cinemaSnap) : null;

  return {
    ...booking,
    showtime: showtime
      ? {
          ...showtime,
          movie: movie
            ? {
                id: movie.id,
                slug: movie.slug,
                title: movie.title,
                genre: movie.genre,
                durationMinutes: movie.durationMinutes,
                ageRating: movie.ageRating,
                posterUrl: movie.posterUrl,
              }
            : null,
          studio: studio
            ? {
                ...studio,
                cinema: cinema
                  ? {
                      id: cinema.id,
                      name: cinema.name,
                      city: cinema.city,
                      address: cinema.address,
                    }
                  : null,
              }
            : null,
        }
      : null,
    bookingSeats: bookingSeats.map((bs) => {
      const seat = seatMap.get(bs.seatId);
      const ticket = ticketByBsId.get(bs.id);
      return {
        ...bs,
        seat: seat
          ? {
              id: seat.id,
              rowLabel: seat.rowLabel,
              seatNumber: seat.seatNumber,
              seatType: seat.seatType,
            }
          : null,
        ticket: ticket
          ? {
              id: ticket.id,
              ticketCode: ticket.ticketCode,
              status: ticket.status,
              usedAt: ticket.usedAt,
            }
          : null,
      };
    }),
    payments,
  };
}

export async function cancelBooking(bookingId: string, userId: string) {
  const db = getDb();
  const now = new Date();

  return db.runTransaction(async (tx) => {
    const bookingRef = db.collection(COLLECTIONS.bookings).doc(bookingId);
    const holdsQuery = db
      .collection(COLLECTIONS.seatHolds)
      .where('bookingId', '==', bookingId);
    const bsQuery = db
      .collection(COLLECTIONS.bookingSeats)
      .where('bookingId', '==', bookingId);

    const [bookingSnap, holdsSnap, bsSnap] = await Promise.all([
      tx.get(bookingRef),
      tx.get(holdsQuery),
      tx.get(bsQuery),
    ]);

    const booking = docToData<BookingDoc>(bookingSnap);
    if (!booking) {
      throw new AppError(404, 'BOOKING_NOT_FOUND', 'Pesanan tidak ditemukan.');
    }
    if (booking.userId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke pesanan ini.');
    }
    if (booking.status !== BookingStatus.pending_payment) {
      throw new AppError(
        409,
        'BOOKING_CANNOT_CANCEL',
        'Hanya pesanan yang belum dibayar yang dapat dibatalkan.'
      );
    }

    for (const holdDoc of holdsSnap.docs) {
      tx.delete(holdDoc.ref);
    }
    for (const bsDoc of bsSnap.docs) {
      tx.update(bsDoc.ref, { status: BookingSeatStatus.released });
    }
    tx.update(bookingRef, {
      status: BookingStatus.cancelled,
      updatedAt: now,
    });

    return {
      ...booking,
      status: BookingStatus.cancelled,
      updatedAt: now,
    };
  });
}
