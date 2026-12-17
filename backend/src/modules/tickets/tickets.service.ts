import { COLLECTIONS, getDb } from '../../lib/firebase';
import { docToData, getDocsMapByIds, snapToList } from '../../lib/firestore-helpers';
import {
  BookingDoc,
  BookingSeatDoc,
  BookingStatus,
  CinemaDoc,
  MovieDoc,
  SeatDoc,
  ShowtimeDoc,
  StudioDoc,
  TicketDoc,
  TicketStatus,
  UserRole,
} from '../../lib/types';
import { AppError } from '../../lib/errors';
import { recordAuditLog } from '../admin/audit.util';
import { deriveTicketQrToken, hashQrToken } from './ticketToken.util';

export async function listUserTickets(userId: string, page = 1, limit = 20) {
  const db = getDb();
  const snap = await db.collection(COLLECTIONS.tickets).where('userId', '==', userId).get();
  const allTickets = snapToList<TicketDoc>(snap.docs).sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
  );

  const total = allTickets.length;
  const skip = (page - 1) * limit;
  const paged = allTickets.slice(skip, skip + limit);

  if (paged.length === 0) {
    return {
      items: [],
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  const bsMap = await getDocsMapByIds<BookingSeatDoc>(
    COLLECTIONS.bookingSeats,
    paged.map((t) => t.bookingSeatId)
  );
  const bsList = Array.from(bsMap.values());

  const [seatMap, bookingMap, showtimeMap] = await Promise.all([
    getDocsMapByIds<SeatDoc>(
      COLLECTIONS.seats,
      bsList.map((bs) => bs.seatId)
    ),
    getDocsMapByIds<BookingDoc>(
      COLLECTIONS.bookings,
      bsList.map((bs) => bs.bookingId)
    ),
    getDocsMapByIds<ShowtimeDoc>(
      COLLECTIONS.showtimes,
      bsList.map((bs) => bs.showtimeId)
    ),
  ]);

  const showtimeList = Array.from(showtimeMap.values());
  const [movieMap, studioMap] = await Promise.all([
    getDocsMapByIds<MovieDoc>(
      COLLECTIONS.movies,
      showtimeList.map((s) => s.movieId)
    ),
    getDocsMapByIds<StudioDoc>(
      COLLECTIONS.studios,
      showtimeList.map((s) => s.studioId)
    ),
  ]);

  const cinemaMap = await getDocsMapByIds<CinemaDoc>(
    COLLECTIONS.cinemas,
    Array.from(studioMap.values()).map((st) => st.cinemaId)
  );

  const enriched = paged.map((t) => {
    const bs = bsMap.get(t.bookingSeatId);
    const seat = bs ? seatMap.get(bs.seatId) : undefined;
    const booking = bs ? bookingMap.get(bs.bookingId) : undefined;
    const showtime = bs ? showtimeMap.get(bs.showtimeId) : undefined;
    const movie = showtime ? movieMap.get(showtime.movieId) : undefined;
    const studio = showtime ? studioMap.get(showtime.studioId) : undefined;
    const cinema = studio ? cinemaMap.get(studio.cinemaId) : undefined;

    return {
      id: t.id,
      ticketCode: t.ticketCode,
      qrToken: deriveTicketQrToken(t.id, t.ticketCode),
      status: t.status,
      usedAt: t.usedAt,
      createdAt: t.createdAt,
      priceSnapshot: bs?.priceSnapshot ?? 0,
      seat: seat
        ? {
            id: seat.id,
            rowLabel: seat.rowLabel,
            seatNumber: seat.seatNumber,
            seatType: seat.seatType,
          }
        : null,
      booking: booking
        ? {
            id: booking.id,
            bookingCode: booking.bookingCode,
            status: booking.status,
            total: booking.total,
            createdAt: booking.createdAt,
          }
        : null,
      showtime: showtime
        ? {
            ...showtime,
            movie: movie
              ? {
                  id: movie.id,
                  slug: movie.slug,
                  title: movie.title,
                  posterUrl: movie.posterUrl,
                  durationMinutes: movie.durationMinutes,
                  ageRating: movie.ageRating,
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
    };
  });

  return {
    items: enriched,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getTicketDetail(
  ticketId: string,
  requester: { userId: string; role: UserRole }
) {
  const db = getDb();
  const ticketSnap = await db.collection(COLLECTIONS.tickets).doc(ticketId).get();
  const ticket = docToData<TicketDoc>(ticketSnap);

  if (!ticket) {
    throw new AppError(404, 'TICKET_NOT_FOUND', 'E-Ticket tidak ditemukan.');
  }

  const bsSnap = await db.collection(COLLECTIONS.bookingSeats).doc(ticket.bookingSeatId).get();
  const bs = docToData<BookingSeatDoc>(bsSnap);

  if (!bs) {
    throw new AppError(404, 'TICKET_NOT_FOUND', 'Data kursi tiket tidak ditemukan.');
  }

  const [seatSnap, bookingSnap, showtimeSnap] = await Promise.all([
    db.collection(COLLECTIONS.seats).doc(bs.seatId).get(),
    db.collection(COLLECTIONS.bookings).doc(bs.bookingId).get(),
    db.collection(COLLECTIONS.showtimes).doc(bs.showtimeId).get(),
  ]);

  const seat = docToData<SeatDoc>(seatSnap);
  const booking = docToData<BookingDoc>(bookingSnap);
  const showtime = docToData<ShowtimeDoc>(showtimeSnap);

  if (!booking) {
    throw new AppError(404, 'TICKET_NOT_FOUND', 'Data pesanan tiket tidak ditemukan.');
  }

  if (booking.userId !== requester.userId && requester.role !== UserRole.admin) {
    throw new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke tiket ini.');
  }

  const [movieSnap, studioSnap] = await Promise.all([
    showtime ? db.collection(COLLECTIONS.movies).doc(showtime.movieId).get() : null,
    showtime ? db.collection(COLLECTIONS.studios).doc(showtime.studioId).get() : null,
  ]);
  const movie = movieSnap ? docToData<MovieDoc>(movieSnap) : null;
  const studio = studioSnap ? docToData<StudioDoc>(studioSnap) : null;
  const cinemaSnap = studio
    ? await db.collection(COLLECTIONS.cinemas).doc(studio.cinemaId).get()
    : null;
  const cinema = cinemaSnap ? docToData<CinemaDoc>(cinemaSnap) : null;

  return {
    id: ticket.id,
    ticketCode: ticket.ticketCode,
    qrToken: deriveTicketQrToken(ticket.id, ticket.ticketCode),
    status: ticket.status,
    usedAt: ticket.usedAt,
    createdAt: ticket.createdAt,
    priceSnapshot: bs.priceSnapshot,
    seat: seat
      ? {
          id: seat.id,
          rowLabel: seat.rowLabel,
          seatNumber: seat.seatNumber,
          seatType: seat.seatType,
        }
      : null,
    booking: {
      id: booking.id,
      bookingCode: booking.bookingCode,
      status: booking.status,
      total: booking.total,
      createdAt: booking.createdAt,
    },
    showtime: showtime
      ? {
          ...showtime,
          movie: movie
            ? {
                id: movie.id,
                slug: movie.slug,
                title: movie.title,
                genre: movie.genre,
                posterUrl: movie.posterUrl,
                durationMinutes: movie.durationMinutes,
                ageRating: movie.ageRating,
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
  };
}

export async function verifyTicket(
  ticketToken: string,
  showtimeId?: string,
  actorId?: string
) {
  const db = getDb();
  const tokenHash = hashQrToken(ticketToken);

  const snap = await db
    .collection(COLLECTIONS.tickets)
    .where('qrTokenHash', '==', tokenHash)
    .limit(1)
    .get();

  const ticket = snapToList<TicketDoc>(snap.docs)[0];
  if (!ticket) {
    throw new AppError(404, 'TICKET_INVALID', 'Tiket tidak valid atau tidak ditemukan.');
  }

  const bsSnap = await db.collection(COLLECTIONS.bookingSeats).doc(ticket.bookingSeatId).get();
  const bs = docToData<BookingSeatDoc>(bsSnap);
  if (!bs) {
    throw new AppError(404, 'TICKET_INVALID', 'Data tiket tidak lengkap.');
  }

  const [seatSnap, bookingSnap, showtimeSnap] = await Promise.all([
    db.collection(COLLECTIONS.seats).doc(bs.seatId).get(),
    db.collection(COLLECTIONS.bookings).doc(bs.bookingId).get(),
    db.collection(COLLECTIONS.showtimes).doc(bs.showtimeId).get(),
  ]);

  const seat = docToData<SeatDoc>(seatSnap);
  const booking = docToData<BookingDoc>(bookingSnap);
  const showtime = docToData<ShowtimeDoc>(showtimeSnap);

  if (!booking || booking.status !== BookingStatus.paid) {
    throw new AppError(409, 'BOOKING_NOT_PAID', 'Tiket belum lunas.');
  }

  if (showtimeId && bs.showtimeId !== showtimeId) {
    throw new AppError(
      409,
      'SHOWTIME_MISMATCH',
      'Tiket tidak sesuai dengan sesi tayang yang dipilih.'
    );
  }

  const now = new Date();
  await db.runTransaction(async (tx) => {
    const ticketRef = db.collection(COLLECTIONS.tickets).doc(ticket.id);
    const freshSnap = await tx.get(ticketRef);
    const freshTicket = docToData<TicketDoc>(freshSnap);

    if (!freshTicket) {
      throw new AppError(404, 'TICKET_INVALID', 'Tiket tidak valid atau tidak ditemukan.');
    }
    if (freshTicket.status === TicketStatus.used) {
      throw new AppError(409, 'TICKET_ALREADY_USED', 'Tiket sudah digunakan sebelumnya.');
    }
    if (freshTicket.status === TicketStatus.void) {
      throw new AppError(409, 'TICKET_VOID', 'Tiket telah dibatalkan.');
    }

    tx.update(ticketRef, { status: TicketStatus.used, usedAt: now });
  });

  const [movieSnap, studioSnap] = await Promise.all([
    showtime ? db.collection(COLLECTIONS.movies).doc(showtime.movieId).get() : null,
    showtime ? db.collection(COLLECTIONS.studios).doc(showtime.studioId).get() : null,
  ]);
  const movie = movieSnap ? docToData<MovieDoc>(movieSnap) : null;
  const studio = studioSnap ? docToData<StudioDoc>(studioSnap) : null;
  const cinemaSnap = studio
    ? await db.collection(COLLECTIONS.cinemas).doc(studio.cinemaId).get()
    : null;
  const cinema = cinemaSnap ? docToData<CinemaDoc>(cinemaSnap) : null;

  const seatLabel = seat ? `${seat.rowLabel}${seat.seatNumber}` : '-';

  await recordAuditLog({
    actorId: actorId ?? null,
    action: 'TICKET_VERIFIED',
    entityType: 'ticket',
    entityId: ticket.id,
    metadata: {
      ticketCode: ticket.ticketCode,
      showtimeId: bs.showtimeId,
      seat: seatLabel,
    },
  });

  return {
    verified: true,
    ticketCode: ticket.ticketCode,
    usedAt: now,
    seat: seatLabel,
    movieTitle: movie?.title ?? '',
    cinemaName: cinema?.name ?? '',
    studioName: studio?.name ?? '',
    startsAt: showtime?.startsAt ?? now,
  };
}
