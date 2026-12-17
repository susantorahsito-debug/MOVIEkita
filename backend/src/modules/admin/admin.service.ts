import crypto from 'crypto';
import { z } from 'zod';
import { COLLECTIONS, getDb } from '../../lib/firebase';
import {
  chunkArray,
  docToData,
  getDocsMapByIds,
  queryWhereIn,
  snapToList,
} from '../../lib/firestore-helpers';
import {
  AuditLogDoc,
  BookingDoc,
  BookingSeatDoc,
  BookingSeatStatus,
  BookingStatus,
  CinemaDoc,
  EntityStatus,
  MovieDoc,
  MovieStatus,
  PaymentDoc,
  SeatDoc,
  SeatType,
  ShowtimeDoc,
  ShowtimeStatus,
  StudioDoc,
  TicketDoc,
  TicketStatus,
  UserDoc,
} from '../../lib/types';
import { AppError } from '../../lib/errors';
import { recordAuditLog } from './audit.util';
import {
  adminReportQuerySchema,
  bulkGenerateSeatsSchema,
  bulkUpdateShowtimePriceSchema,
  createCinemaSchema,
  createMovieSchema,
  createMovieWithShowtimesSchema,
  createSeatSchema,
  createShowtimeSchema,
  createStudioSchema,
  listTransactionsQuerySchema,
  updateCinemaSchema,
  updateMovieSchema,
  updateSeatSchema,
  updateShowtimeSchema,
  updateStudioSchema,
} from './admin.schema';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 180);
}

// ---------------------------------------------------------------------------
// Dashboard & Audit Logs
// ---------------------------------------------------------------------------
export async function getDashboardSummary() {
  const db = getDb();
  const now = new Date();

  const [moviesSnap, cinemasSnap, showtimesSnap, bookingsSnap, ticketsSnap, auditSnap] =
    await Promise.all([
      db.collection(COLLECTIONS.movies).get(),
      db.collection(COLLECTIONS.cinemas).get(),
      db.collection(COLLECTIONS.showtimes).get(),
      db.collection(COLLECTIONS.bookings).get(),
      db.collection(COLLECTIONS.tickets).get(),
      db.collection(COLLECTIONS.auditLogs).orderBy('createdAt', 'desc').limit(10).get(),
    ]);

  const movies = snapToList<MovieDoc>(moviesSnap.docs);
  const cinemas = snapToList<CinemaDoc>(cinemasSnap.docs);
  const showtimes = snapToList<ShowtimeDoc>(showtimesSnap.docs);
  const bookings = snapToList<BookingDoc>(bookingsSnap.docs);
  const tickets = snapToList<TicketDoc>(ticketsSnap.docs);
  const recentAuditRaw = snapToList<AuditLogDoc>(auditSnap.docs);

  const totalMovies = movies.length;
  const nowShowingMovies = movies.filter((m) => m.status === MovieStatus.now_showing).length;
  const totalCinemas = cinemas.filter((c) => c.status === EntityStatus.active).length;
  const activeShowtimes = showtimes.filter(
    (s) => s.status === ShowtimeStatus.active && s.startsAt >= now
  ).length;
  const totalBookings = bookings.length;
  const paidBookingsList = bookings.filter((b) => b.status === BookingStatus.paid);
  const paidBookings = paidBookingsList.length;
  const totalRevenue = paidBookingsList.reduce((sum, b) => sum + b.total, 0);
  const ticketsIssued = tickets.length;
  const ticketsUsed = tickets.filter((t) => t.status === TicketStatus.used).length;

  const recentBookingsRaw = [...bookings]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, 8);

  const userIds = [
    ...recentBookingsRaw.map((b) => b.userId),
    ...recentAuditRaw.map((a) => a.actorId).filter((id): id is string => Boolean(id)),
  ];

  const [userMap, recentPayments] = await Promise.all([
    getDocsMapByIds<UserDoc>(COLLECTIONS.users, userIds),
    queryWhereIn<PaymentDoc>(
      COLLECTIONS.payments,
      'bookingId',
      recentBookingsRaw.map((b) => b.id)
    ),
  ]);

  const movieMap = new Map(movies.map((m) => [m.id, m]));
  const showtimeMap = new Map(showtimes.map((s) => [s.id, s]));
  const cinemaMap = new Map(cinemas.map((c) => [c.id, c]));

  const neededStudioIds = recentBookingsRaw
    .map((b) => showtimeMap.get(b.showtimeId)?.studioId)
    .filter((id): id is string => Boolean(id));
  const studioMap = await getDocsMapByIds<StudioDoc>(COLLECTIONS.studios, neededStudioIds);

  const paymentsByBooking = new Map<string, PaymentDoc[]>();
  for (const p of recentPayments) {
    const list = paymentsByBooking.get(p.bookingId) ?? [];
    list.push(p);
    paymentsByBooking.set(p.bookingId, list);
  }

  const recentBookings = recentBookingsRaw.map((b) => {
    const u = userMap.get(b.userId);
    const st = showtimeMap.get(b.showtimeId);
    const movie = st ? movieMap.get(st.movieId) : undefined;
    const studio = st ? studioMap.get(st.studioId) : undefined;
    const cinema = studio ? cinemaMap.get(studio.cinemaId) : undefined;
    const bPayments = (paymentsByBooking.get(b.id) ?? []).sort(
      (x, y) => y.createdAt.getTime() - x.createdAt.getTime()
    );

    return {
      ...b,
      user: u ? { id: u.id, name: u.name, email: u.email } : null,
      showtime: st
        ? {
            ...st,
            movie: movie ? { id: movie.id, title: movie.title } : null,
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
      payments: bPayments.slice(0, 1),
    };
  });

  const recentAuditLogs = recentAuditRaw.map((log) => {
    const actor = log.actorId ? userMap.get(log.actorId) : undefined;
    return {
      ...log,
      actor: actor ? { id: actor.id, name: actor.name, email: actor.email } : null,
    };
  });

  return {
    metrics: {
      totalMovies,
      nowShowingMovies,
      totalCinemas,
      activeShowtimes,
      totalBookings,
      paidBookings,
      totalRevenue,
      ticketsIssued,
      ticketsUsed,
    },
    recentBookings,
    recentAuditLogs,
  };
}

export async function listAuditLogs(page = 1, limit = 30) {
  const db = getDb();
  const snap = await db.collection(COLLECTIONS.auditLogs).orderBy('createdAt', 'desc').get();
  const allLogs = snapToList<AuditLogDoc>(snap.docs);
  const total = allLogs.length;
  const skip = (page - 1) * limit;
  const paged = allLogs.slice(skip, skip + limit);

  const actorMap = await getDocsMapByIds<UserDoc>(
    COLLECTIONS.users,
    paged.map((l) => l.actorId).filter((id): id is string => Boolean(id))
  );

  const items = paged.map((log) => {
    const actor = log.actorId ? actorMap.get(log.actorId) : undefined;
    return {
      ...log,
      actor: actor ? { id: actor.id, name: actor.name, email: actor.email } : null,
    };
  });

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

// ---------------------------------------------------------------------------
// Movies CRUD
// ---------------------------------------------------------------------------
export async function adminListMovies(
  q?: string,
  status?: string,
  page = 1,
  limit = 50
) {
  const db = getDb();
  const [moviesSnap, showtimesSnap] = await Promise.all([
    db.collection(COLLECTIONS.movies).get(),
    db.collection(COLLECTIONS.showtimes).get(),
  ]);

  let movies = snapToList<MovieDoc>(moviesSnap.docs);
  const showtimes = snapToList<ShowtimeDoc>(showtimesSnap.docs);

  if (status && status !== 'all') {
    movies = movies.filter((m) => m.status === status);
  }
  if (q && q.trim().length > 0) {
    const qLower = q.trim().toLowerCase();
    movies = movies.filter(
      (m) =>
        m.title.toLowerCase().includes(qLower) ||
        m.genre.toLowerCase().includes(qLower) ||
        m.director.toLowerCase().includes(qLower)
    );
  }

  movies.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const showtimeCountByMovie = new Map<string, number>();
  for (const s of showtimes) {
    showtimeCountByMovie.set(s.movieId, (showtimeCountByMovie.get(s.movieId) ?? 0) + 1);
  }

  const total = movies.length;
  const skip = (page - 1) * limit;
  const items = movies.slice(skip, skip + limit).map((m) => ({
    ...m,
    _count: { showtimes: showtimeCountByMovie.get(m.id) ?? 0 },
  }));

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function adminGetMovie(id: string) {
  const db = getDb();
  const snap = await db.collection(COLLECTIONS.movies).doc(id).get();
  const movie = docToData<MovieDoc>(snap);
  if (!movie) {
    throw new AppError(404, 'MOVIE_NOT_FOUND', 'Film tidak ditemukan.');
  }
  return movie;
}

export async function adminCreateMovie(
  actorId: string,
  input: z.infer<typeof createMovieSchema>
) {
  const db = getDb();
  const baseSlug = slugify(input.slug || input.title) || `movie-${Date.now()}`;
  const existingSlugSnap = await db
    .collection(COLLECTIONS.movies)
    .where('slug', '==', baseSlug)
    .limit(1)
    .get();
  const slug = !existingSlugSnap.empty ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  const id = crypto.randomUUID();
  const now = new Date();
  const movie: MovieDoc = {
    id,
    slug,
    title: input.title,
    synopsis: input.synopsis,
    genre: input.genre,
    durationMinutes: input.durationMinutes,
    ageRating: input.ageRating,
    director: input.director,
    cast: input.cast,
    posterUrl: input.posterUrl,
    bannerUrl: input.bannerUrl,
    spineColor: input.spineColor || '#E64B33',
    trailerUrl: input.trailerUrl,
    releaseDate: new Date(input.releaseDate),
    rating: input.rating ?? null,
    status: input.status as MovieStatus,
    isPopular: input.isPopular,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.movies).doc(id).set(movie);

  await recordAuditLog({
    actorId,
    action: 'MOVIE_CREATED',
    entityType: 'movie',
    entityId: movie.id,
    metadata: { title: movie.title, status: movie.status },
  });

  return movie;
}

export async function adminUpdateMovie(
  actorId: string,
  id: string,
  input: z.infer<typeof updateMovieSchema>
) {
  const db = getDb();
  const ref = db.collection(COLLECTIONS.movies).doc(id);
  const existing = docToData<MovieDoc>(await ref.get());
  if (!existing) {
    throw new AppError(404, 'MOVIE_NOT_FOUND', 'Film tidak ditemukan.');
  }

  const updates: Partial<MovieDoc> = {
    updatedAt: new Date(),
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.slug !== undefined ? { slug: slugify(input.slug) } : {}),
    ...(input.synopsis !== undefined ? { synopsis: input.synopsis } : {}),
    ...(input.genre !== undefined ? { genre: input.genre } : {}),
    ...(input.durationMinutes !== undefined ? { durationMinutes: input.durationMinutes } : {}),
    ...(input.ageRating !== undefined ? { ageRating: input.ageRating } : {}),
    ...(input.director !== undefined ? { director: input.director } : {}),
    ...(input.cast !== undefined ? { cast: input.cast } : {}),
    ...(input.posterUrl !== undefined ? { posterUrl: input.posterUrl } : {}),
    ...(input.bannerUrl !== undefined ? { bannerUrl: input.bannerUrl } : {}),
    ...(input.spineColor !== undefined ? { spineColor: input.spineColor } : {}),
    ...(input.trailerUrl !== undefined ? { trailerUrl: input.trailerUrl } : {}),
    ...(input.releaseDate !== undefined ? { releaseDate: new Date(input.releaseDate) } : {}),
    ...(input.rating !== undefined ? { rating: input.rating } : {}),
    ...(input.status !== undefined ? { status: input.status as MovieStatus } : {}),
    ...(input.isPopular !== undefined ? { isPopular: input.isPopular } : {}),
  };

  await ref.update(updates);
  const movie: MovieDoc = { ...existing, ...updates };

  await recordAuditLog({
    actorId,
    action: 'MOVIE_UPDATED',
    entityType: 'movie',
    entityId: movie.id,
    metadata: { title: movie.title, status: movie.status },
  });

  return movie;
}

export async function adminDeleteMovie(actorId: string, id: string) {
  const db = getDb();
  const ref = db.collection(COLLECTIONS.movies).doc(id);
  const movie = docToData<MovieDoc>(await ref.get());

  if (!movie) {
    throw new AppError(404, 'MOVIE_NOT_FOUND', 'Film tidak ditemukan.');
  }

  const showtimesSnap = await db
    .collection(COLLECTIONS.showtimes)
    .where('movieId', '==', id)
    .limit(1)
    .get();

  if (!showtimesSnap.empty) {
    throw new AppError(
      409,
      'HAS_RELATED_DATA',
      'Film memiliki jadwal atau transaksi terkait. Ubah status menjadi archived untuk menonaktifkan.'
    );
  }

  await ref.delete();

  await recordAuditLog({
    actorId,
    action: 'MOVIE_DELETED',
    entityType: 'movie',
    entityId: id,
    metadata: { title: movie.title },
  });
}

// ---------------------------------------------------------------------------
// Cinemas, Studios & Seats CRUD
// ---------------------------------------------------------------------------
export async function adminListCinemas() {
  const db = getDb();
  const [cinemasSnap, studiosSnap, seatsSnap, showtimesSnap] = await Promise.all([
    db.collection(COLLECTIONS.cinemas).get(),
    db.collection(COLLECTIONS.studios).get(),
    db.collection(COLLECTIONS.seats).get(),
    db.collection(COLLECTIONS.showtimes).get(),
  ]);

  const cinemas = snapToList<CinemaDoc>(cinemasSnap.docs).sort(
    (a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name)
  );
  const studios = snapToList<StudioDoc>(studiosSnap.docs);
  const seats = snapToList<SeatDoc>(seatsSnap.docs);
  const showtimes = snapToList<ShowtimeDoc>(showtimesSnap.docs);

  const seatCountByStudio = new Map<string, number>();
  for (const s of seats) {
    seatCountByStudio.set(s.studioId, (seatCountByStudio.get(s.studioId) ?? 0) + 1);
  }
  const showtimeCountByStudio = new Map<string, number>();
  for (const st of showtimes) {
    showtimeCountByStudio.set(st.studioId, (showtimeCountByStudio.get(st.studioId) ?? 0) + 1);
  }

  const studiosByCinema = new Map<string, StudioDoc[]>();
  for (const st of studios) {
    const list = studiosByCinema.get(st.cinemaId) ?? [];
    list.push(st);
    studiosByCinema.set(st.cinemaId, list);
  }

  return cinemas.map((cinema) => ({
    ...cinema,
    studios: (studiosByCinema.get(cinema.id) ?? [])
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((st) => ({
        ...st,
        _count: {
          seats: seatCountByStudio.get(st.id) ?? 0,
          showtimes: showtimeCountByStudio.get(st.id) ?? 0,
        },
      })),
  }));
}

export async function adminCreateCinema(
  actorId: string,
  input: z.infer<typeof createCinemaSchema>
) {
  const db = getDb();
  const id = crypto.randomUUID();
  const now = new Date();
  const cinema: CinemaDoc = {
    id,
    name: input.name,
    city: input.city,
    address: input.address,
    status: input.status as EntityStatus,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.cinemas).doc(id).set(cinema);

  await recordAuditLog({
    actorId,
    action: 'CINEMA_CREATED',
    entityType: 'cinema',
    entityId: cinema.id,
    metadata: { name: cinema.name, city: cinema.city },
  });

  return cinema;
}

export async function adminUpdateCinema(
  actorId: string,
  id: string,
  input: z.infer<typeof updateCinemaSchema>
) {
  const db = getDb();
  const ref = db.collection(COLLECTIONS.cinemas).doc(id);
  const existing = docToData<CinemaDoc>(await ref.get());
  if (!existing) {
    throw new AppError(404, 'CINEMA_NOT_FOUND', 'Bioskop tidak ditemukan.');
  }

  const updates: Partial<CinemaDoc> = {
    updatedAt: new Date(),
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.city !== undefined ? { city: input.city } : {}),
    ...(input.address !== undefined ? { address: input.address } : {}),
    ...(input.status !== undefined ? { status: input.status as EntityStatus } : {}),
  };

  await ref.update(updates);
  const cinema: CinemaDoc = { ...existing, ...updates };

  await recordAuditLog({
    actorId,
    action: 'CINEMA_UPDATED',
    entityType: 'cinema',
    entityId: cinema.id,
    metadata: { name: cinema.name, status: cinema.status },
  });

  return cinema;
}

export async function adminDeleteCinema(actorId: string, id: string) {
  const db = getDb();
  const ref = db.collection(COLLECTIONS.cinemas).doc(id);
  const cinema = docToData<CinemaDoc>(await ref.get());

  if (!cinema) {
    throw new AppError(404, 'CINEMA_NOT_FOUND', 'Bioskop tidak ditemukan.');
  }

  const studiosSnap = await db
    .collection(COLLECTIONS.studios)
    .where('cinemaId', '==', id)
    .limit(1)
    .get();

  if (!studiosSnap.empty) {
    throw new AppError(
      409,
      'HAS_RELATED_DATA',
      'Bioskop masih memiliki studio atau riwayat transaksi. Nonaktifkan status bioskop.'
    );
  }

  await ref.delete();

  await recordAuditLog({
    actorId,
    action: 'CINEMA_DELETED',
    entityType: 'cinema',
    entityId: id,
    metadata: { name: cinema.name },
  });
}

export async function adminListStudios(cinemaId?: string) {
  const db = getDb();
  const studiosQuery = cinemaId
    ? db.collection(COLLECTIONS.studios).where('cinemaId', '==', cinemaId)
    : db.collection(COLLECTIONS.studios);

  const [studiosSnap, cinemasSnap, seatsSnap, showtimesSnap] = await Promise.all([
    studiosQuery.get(),
    db.collection(COLLECTIONS.cinemas).get(),
    db.collection(COLLECTIONS.seats).get(),
    db.collection(COLLECTIONS.showtimes).get(),
  ]);

  const studios = snapToList<StudioDoc>(studiosSnap.docs);
  const cinemaMap = new Map(snapToList<CinemaDoc>(cinemasSnap.docs).map((c) => [c.id, c]));
  const seats = snapToList<SeatDoc>(seatsSnap.docs);
  const showtimes = snapToList<ShowtimeDoc>(showtimesSnap.docs);

  const seatCountByStudio = new Map<string, number>();
  for (const s of seats) {
    seatCountByStudio.set(s.studioId, (seatCountByStudio.get(s.studioId) ?? 0) + 1);
  }
  const showtimeCountByStudio = new Map<string, number>();
  for (const st of showtimes) {
    showtimeCountByStudio.set(st.studioId, (showtimeCountByStudio.get(st.studioId) ?? 0) + 1);
  }

  return studios
    .map((st) => {
      const cinema = cinemaMap.get(st.cinemaId);
      return {
        ...st,
        cinema: cinema ? { id: cinema.id, name: cinema.name, city: cinema.city } : null,
        _count: {
          seats: seatCountByStudio.get(st.id) ?? 0,
          showtimes: showtimeCountByStudio.get(st.id) ?? 0,
        },
      };
    })
    .sort((a, b) => {
      const cA = a.cinema?.name ?? '';
      const cB = b.cinema?.name ?? '';
      return cA.localeCompare(cB) || a.name.localeCompare(b.name);
    });
}

export async function adminCreateStudio(
  actorId: string,
  input: z.infer<typeof createStudioSchema>
) {
  const db = getDb();
  const cinema = docToData<CinemaDoc>(
    await db.collection(COLLECTIONS.cinemas).doc(input.cinemaId).get()
  );
  if (!cinema) {
    throw new AppError(404, 'CINEMA_NOT_FOUND', 'Bioskop tidak ditemukan.');
  }

  const existingSnap = await db
    .collection(COLLECTIONS.studios)
    .where('cinemaId', '==', input.cinemaId)
    .get();
  const duplicate = snapToList<StudioDoc>(existingSnap.docs).find(
    (s) => s.name.toLowerCase() === input.name.toLowerCase()
  );
  if (duplicate) {
    throw new AppError(409, 'STUDIO_EXISTS', 'Nama studio sudah digunakan di bioskop ini.');
  }

  const id = crypto.randomUUID();
  const now = new Date();
  const studio: StudioDoc = {
    id,
    cinemaId: input.cinemaId,
    name: input.name,
    capacity: input.capacity,
    status: input.status as EntityStatus,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.studios).doc(id).set(studio);

  await recordAuditLog({
    actorId,
    action: 'STUDIO_CREATED',
    entityType: 'studio',
    entityId: studio.id,
    metadata: { cinemaId: studio.cinemaId, name: studio.name },
  });

  return studio;
}

export async function adminUpdateStudio(
  actorId: string,
  id: string,
  input: z.infer<typeof updateStudioSchema>
) {
  const db = getDb();
  const ref = db.collection(COLLECTIONS.studios).doc(id);
  const existing = docToData<StudioDoc>(await ref.get());
  if (!existing) {
    throw new AppError(404, 'STUDIO_NOT_FOUND', 'Studio tidak ditemukan.');
  }

  const updates: Partial<StudioDoc> = {
    updatedAt: new Date(),
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
    ...(input.status !== undefined ? { status: input.status as EntityStatus } : {}),
  };

  await ref.update(updates);
  const studio: StudioDoc = { ...existing, ...updates };

  await recordAuditLog({
    actorId,
    action: 'STUDIO_UPDATED',
    entityType: 'studio',
    entityId: studio.id,
    metadata: { name: studio.name, status: studio.status },
  });

  return studio;
}

export async function adminListSeats(studioId: string) {
  const db = getDb();
  const snap = await db.collection(COLLECTIONS.seats).where('studioId', '==', studioId).get();
  return snapToList<SeatDoc>(snap.docs).sort(
    (a, b) => a.rowLabel.localeCompare(b.rowLabel) || a.seatNumber - b.seatNumber
  );
}

export async function adminCreateSeat(
  actorId: string,
  input: z.infer<typeof createSeatSchema>
) {
  const db = getDb();
  const existingSnap = await db
    .collection(COLLECTIONS.seats)
    .where('studioId', '==', input.studioId)
    .get();
  const duplicate = snapToList<SeatDoc>(existingSnap.docs).find(
    (s) => s.rowLabel === input.rowLabel && s.seatNumber === input.seatNumber
  );
  if (duplicate) {
    throw new AppError(
      409,
      'SEAT_EXISTS',
      `Kursi ${input.rowLabel}${input.seatNumber} sudah ada di studio ini.`
    );
  }

  const id = crypto.randomUUID();
  const seat: SeatDoc = {
    id,
    studioId: input.studioId,
    rowLabel: input.rowLabel,
    seatNumber: input.seatNumber,
    seatType: input.seatType as SeatType,
    isActive: input.isActive,
  };

  await db.collection(COLLECTIONS.seats).doc(id).set(seat);

  await recordAuditLog({
    actorId,
    action: 'SEAT_CREATED',
    entityType: 'seat',
    entityId: seat.id,
    metadata: {
      studioId: seat.studioId,
      code: `${seat.rowLabel}${seat.seatNumber}`,
    },
  });

  return seat;
}

export async function adminBulkGenerateSeats(
  actorId: string,
  input: z.infer<typeof bulkGenerateSeatsSchema>
) {
  const db = getDb();
  const studioRef = db.collection(COLLECTIONS.studios).doc(input.studioId);
  const studio = docToData<StudioDoc>(await studioRef.get());
  if (!studio) {
    throw new AppError(404, 'STUDIO_NOT_FOUND', 'Studio tidak ditemukan.');
  }

  const existingSnap = await db
    .collection(COLLECTIONS.seats)
    .where('studioId', '==', input.studioId)
    .get();
  const existingSeats = snapToList<SeatDoc>(existingSnap.docs);
  const existingKeys = new Set(existingSeats.map((s) => `${s.rowLabel}:${s.seatNumber}`));

  const vipSet = new Set(input.vipRows || []);
  const toCreate: SeatDoc[] = [];

  for (const row of input.rows) {
    for (let num = 1; num <= input.seatsPerRow; num++) {
      if (existingKeys.has(`${row}:${num}`)) continue;
      toCreate.push({
        id: crypto.randomUUID(),
        studioId: input.studioId,
        rowLabel: row,
        seatNumber: num,
        seatType: vipSet.has(row) ? SeatType.vip : SeatType.regular,
        isActive: true,
      });
    }
  }

  for (const chunk of chunkArray(toCreate, 450)) {
    const batch = db.batch();
    for (const seat of chunk) {
      batch.set(db.collection(COLLECTIONS.seats).doc(seat.id), seat);
    }
    await batch.commit();
  }

  const activeSeatCount =
    existingSeats.filter((s) => s.isActive).length + toCreate.length;

  await studioRef.update({ capacity: activeSeatCount, updatedAt: new Date() });

  await recordAuditLog({
    actorId,
    action: 'SEATS_BULK_GENERATED',
    entityType: 'studio',
    entityId: input.studioId,
    metadata: { createdCount: toCreate.length, activeSeatCount },
  });

  return { createdCount: toCreate.length, activeSeatCount };
}

export async function adminUpdateSeat(
  actorId: string,
  id: string,
  input: z.infer<typeof updateSeatSchema>
) {
  const db = getDb();
  const ref = db.collection(COLLECTIONS.seats).doc(id);
  const existing = docToData<SeatDoc>(await ref.get());
  if (!existing) {
    throw new AppError(404, 'SEAT_NOT_FOUND', 'Kursi tidak ditemukan.');
  }

  const updates: Partial<SeatDoc> = {
    ...(input.seatType !== undefined ? { seatType: input.seatType as SeatType } : {}),
    ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
  };

  await ref.update(updates);
  const seat: SeatDoc = { ...existing, ...updates };

  await recordAuditLog({
    actorId,
    action: 'SEAT_UPDATED',
    entityType: 'seat',
    entityId: seat.id,
    metadata: { seatType: seat.seatType, isActive: seat.isActive },
  });

  return seat;
}

// ---------------------------------------------------------------------------
// Showtimes CRUD
// ---------------------------------------------------------------------------
export async function adminListShowtimes(filters: {
  movieId?: string;
  cinemaId?: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  const db = getDb();
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 30;
  const skip = (page - 1) * limit;

  const [showtimesSnap, moviesSnap, studiosSnap, cinemasSnap, bookingsSnap] =
    await Promise.all([
      db.collection(COLLECTIONS.showtimes).get(),
      db.collection(COLLECTIONS.movies).get(),
      db.collection(COLLECTIONS.studios).get(),
      db.collection(COLLECTIONS.cinemas).get(),
      db.collection(COLLECTIONS.bookings).get(),
    ]);

  let showtimes = snapToList<ShowtimeDoc>(showtimesSnap.docs);
  const movieMap = new Map(snapToList<MovieDoc>(moviesSnap.docs).map((m) => [m.id, m]));
  const studioMap = new Map(snapToList<StudioDoc>(studiosSnap.docs).map((s) => [s.id, s]));
  const cinemaMap = new Map(snapToList<CinemaDoc>(cinemasSnap.docs).map((c) => [c.id, c]));
  const bookings = snapToList<BookingDoc>(bookingsSnap.docs);

  if (filters.movieId) {
    showtimes = showtimes.filter((s) => s.movieId === filters.movieId);
  }
  if (filters.cinemaId) {
    showtimes = showtimes.filter((s) => studioMap.get(s.studioId)?.cinemaId === filters.cinemaId);
  }
  if (filters.status && filters.status !== 'all') {
    showtimes = showtimes.filter((s) => s.status === filters.status);
  }

  showtimes.sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());

  const bookingCountByShowtime = new Map<string, number>();
  for (const b of bookings) {
    bookingCountByShowtime.set(b.showtimeId, (bookingCountByShowtime.get(b.showtimeId) ?? 0) + 1);
  }

  const total = showtimes.length;
  const items = showtimes.slice(skip, skip + limit).map((st) => {
    const movie = movieMap.get(st.movieId);
    const studio = studioMap.get(st.studioId);
    const cinema = studio ? cinemaMap.get(studio.cinemaId) : undefined;
    return {
      ...st,
      movie: movie
        ? { id: movie.id, title: movie.title, durationMinutes: movie.durationMinutes }
        : null,
      studio: studio
        ? {
            ...studio,
            cinema: cinema ? { id: cinema.id, name: cinema.name, city: cinema.city } : null,
          }
        : null,
      _count: { bookings: bookingCountByShowtime.get(st.id) ?? 0 },
    };
  });

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function adminCreateShowtime(
  actorId: string,
  input: z.infer<typeof createShowtimeSchema>
) {
  const db = getDb();
  const [movieSnap, studioSnap] = await Promise.all([
    db.collection(COLLECTIONS.movies).doc(input.movieId).get(),
    db.collection(COLLECTIONS.studios).doc(input.studioId).get(),
  ]);

  const movie = docToData<MovieDoc>(movieSnap);
  const studio = docToData<StudioDoc>(studioSnap);

  if (!movie) {
    throw new AppError(404, 'MOVIE_NOT_FOUND', 'Film tidak ditemukan.');
  }
  if (!studio) {
    throw new AppError(404, 'STUDIO_NOT_FOUND', 'Studio tidak ditemukan.');
  }

  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(startsAt.getTime() + movie.durationMinutes * 60_000);

  const studioShowtimesSnap = await db
    .collection(COLLECTIONS.showtimes)
    .where('studioId', '==', input.studioId)
    .get();

  const overlapping = snapToList<ShowtimeDoc>(studioShowtimesSnap.docs).find(
    (s) =>
      s.status === ShowtimeStatus.active &&
      s.startsAt < endsAt &&
      s.endsAt > startsAt
  );

  if (overlapping) {
    throw new AppError(
      409,
      'SHOWTIME_OVERLAP',
      'Jadwal bentrok dengan sesi tayang aktif lain di studio yang sama.'
    );
  }

  const id = crypto.randomUUID();
  const now = new Date();
  const showtime: ShowtimeDoc = {
    id,
    movieId: input.movieId,
    studioId: input.studioId,
    startsAt,
    endsAt,
    basePrice: input.basePrice,
    status: input.status as ShowtimeStatus,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.showtimes).doc(id).set(showtime);

  const cinema = docToData<CinemaDoc>(
    await db.collection(COLLECTIONS.cinemas).doc(studio.cinemaId).get()
  );

  await recordAuditLog({
    actorId,
    action: 'SHOWTIME_CREATED',
    entityType: 'showtime',
    entityId: showtime.id,
    metadata: {
      movieId: showtime.movieId,
      studioId: showtime.studioId,
      startsAt: showtime.startsAt.toISOString(),
      basePrice: showtime.basePrice,
    },
  });

  return {
    ...showtime,
    movie: { id: movie.id, title: movie.title },
    studio: {
      ...studio,
      cinema: cinema ? { id: cinema.id, name: cinema.name, city: cinema.city } : null,
    },
  };
}

export async function adminUpdateShowtime(
  actorId: string,
  id: string,
  input: z.infer<typeof updateShowtimeSchema>
) {
  const db = getDb();
  const ref = db.collection(COLLECTIONS.showtimes).doc(id);
  const existing = docToData<ShowtimeDoc>(await ref.get());

  if (!existing) {
    throw new AppError(404, 'SHOWTIME_NOT_FOUND', 'Jadwal tidak ditemukan.');
  }

  let nextStartsAt = existing.startsAt;
  let nextEndsAt = existing.endsAt;

  if (input.startsAt) {
    const [movieSnap, bookingsSnap] = await Promise.all([
      db.collection(COLLECTIONS.movies).doc(existing.movieId).get(),
      db.collection(COLLECTIONS.bookings).where('showtimeId', '==', id).limit(1).get(),
    ]);

    if (!bookingsSnap.empty) {
      throw new AppError(
        409,
        'SHOWTIME_HAS_BOOKINGS',
        'Jadwal yang sudah memiliki transaksi tidak dapat diubah jam tayangnya secara langsung.'
      );
    }

    const movie = docToData<MovieDoc>(movieSnap);
    const durationMinutes = movie?.durationMinutes ?? 120;

    nextStartsAt = new Date(input.startsAt);
    nextEndsAt = new Date(nextStartsAt.getTime() + durationMinutes * 60_000);

    const studioShowtimesSnap = await db
      .collection(COLLECTIONS.showtimes)
      .where('studioId', '==', existing.studioId)
      .get();

    const overlapping = snapToList<ShowtimeDoc>(studioShowtimesSnap.docs).find(
      (s) =>
        s.id !== id &&
        s.status === ShowtimeStatus.active &&
        s.startsAt < nextEndsAt &&
        s.endsAt > nextStartsAt
    );

    if (overlapping) {
      throw new AppError(
        409,
        'SHOWTIME_OVERLAP',
        'Jadwal baru bentrok dengan sesi tayang lain di studio ini.'
      );
    }
  }

  const updates: Partial<ShowtimeDoc> = {
    updatedAt: new Date(),
    ...(input.startsAt ? { startsAt: nextStartsAt, endsAt: nextEndsAt } : {}),
    ...(input.basePrice !== undefined ? { basePrice: input.basePrice } : {}),
    ...(input.status !== undefined ? { status: input.status as ShowtimeStatus } : {}),
  };

  await ref.update(updates);
  const showtime: ShowtimeDoc = { ...existing, ...updates };

  await recordAuditLog({
    actorId,
    action: 'SHOWTIME_UPDATED',
    entityType: 'showtime',
    entityId: showtime.id,
    metadata: { status: showtime.status, basePrice: showtime.basePrice },
  });

  return showtime;
}

export async function adminDeleteShowtime(actorId: string, id: string) {
  const db = getDb();
  const ref = db.collection(COLLECTIONS.showtimes).doc(id);
  const existing = docToData<ShowtimeDoc>(await ref.get());

  if (!existing) {
    throw new AppError(404, 'SHOWTIME_NOT_FOUND', 'Jadwal tidak ditemukan.');
  }

  const bookingsSnap = await db
    .collection(COLLECTIONS.bookings)
    .where('showtimeId', '==', id)
    .limit(1)
    .get();

  if (!bookingsSnap.empty) {
    throw new AppError(
      409,
      'SHOWTIME_HAS_BOOKINGS',
      'Jadwal sudah memiliki transaksi. Nonaktifkan jadwal alih-alih menghapus.'
    );
  }

  await ref.delete();

  await recordAuditLog({
    actorId,
    action: 'SHOWTIME_DELETED',
    entityType: 'showtime',
    entityId: id,
  });
}

// ---------------------------------------------------------------------------
// Transactions Monitoring
// ---------------------------------------------------------------------------
export async function adminListTransactions(
  query: z.infer<typeof listTransactionsQuerySchema>
) {
  const db = getDb();
  const bookingsSnap = await db.collection(COLLECTIONS.bookings).get();
  let bookings = snapToList<BookingDoc>(bookingsSnap.docs);

  if (query.status) {
    bookings = bookings.filter((b) => b.status === query.status);
  }

  bookings.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const [userMap, showtimeMap] = await Promise.all([
    getDocsMapByIds<UserDoc>(
      COLLECTIONS.users,
      bookings.map((b) => b.userId)
    ),
    getDocsMapByIds<ShowtimeDoc>(
      COLLECTIONS.showtimes,
      bookings.map((b) => b.showtimeId)
    ),
  ]);

  const [movieMap, studioMap] = await Promise.all([
    getDocsMapByIds<MovieDoc>(
      COLLECTIONS.movies,
      Array.from(showtimeMap.values()).map((s) => s.movieId)
    ),
    getDocsMapByIds<StudioDoc>(
      COLLECTIONS.studios,
      Array.from(showtimeMap.values()).map((s) => s.studioId)
    ),
  ]);

  if (query.q && query.q.length > 0) {
    const qLower = query.q.toLowerCase();
    bookings = bookings.filter((b) => {
      const user = userMap.get(b.userId);
      const st = showtimeMap.get(b.showtimeId);
      const movie = st ? movieMap.get(st.movieId) : undefined;
      return (
        b.bookingCode.toLowerCase().includes(qLower) ||
        (user?.email.toLowerCase().includes(qLower) ?? false) ||
        (user?.name.toLowerCase().includes(qLower) ?? false) ||
        (movie?.title.toLowerCase().includes(qLower) ?? false)
      );
    });
  }

  const total = bookings.length;
  const skip = (query.page - 1) * query.limit;
  const paged = bookings.slice(skip, skip + query.limit);

  const pagedIds = paged.map((b) => b.id);
  const [cinemaMap, bookingSeats, payments, tickets] = await Promise.all([
    getDocsMapByIds<CinemaDoc>(
      COLLECTIONS.cinemas,
      Array.from(studioMap.values()).map((s) => s.cinemaId)
    ),
    queryWhereIn<BookingSeatDoc>(COLLECTIONS.bookingSeats, 'bookingId', pagedIds),
    queryWhereIn<PaymentDoc>(COLLECTIONS.payments, 'bookingId', pagedIds),
    queryWhereIn<TicketDoc>(COLLECTIONS.tickets, 'bookingId', pagedIds),
  ]);

  const seatMap = await getDocsMapByIds<SeatDoc>(
    COLLECTIONS.seats,
    bookingSeats.map((bs) => bs.seatId)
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
  const ticketByBsId = new Map<string, TicketDoc>();
  for (const t of tickets) {
    ticketByBsId.set(t.bookingSeatId, t);
  }

  const items = paged.map((b) => {
    const user = userMap.get(b.userId);
    const st = showtimeMap.get(b.showtimeId);
    const movie = st ? movieMap.get(st.movieId) : undefined;
    const studio = st ? studioMap.get(st.studioId) : undefined;
    const cinema = studio ? cinemaMap.get(studio.cinemaId) : undefined;

    return {
      ...b,
      user: user ? { id: user.id, name: user.name, email: user.email } : null,
      showtime: st
        ? {
            ...st,
            movie: movie ? { id: movie.id, title: movie.title } : null,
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
      payments: (paymentsByBooking.get(b.id) ?? []).sort(
        (x, y) => y.createdAt.getTime() - x.createdAt.getTime()
      ),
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

// ---------------------------------------------------------------------------
// Bulk Ticket Price Update & Movie + Showtimes Creation
// ---------------------------------------------------------------------------
export async function adminBulkUpdateShowtimePrice(
  actorId: string,
  input: z.infer<typeof bulkUpdateShowtimePriceSchema>
) {
  const db = getDb();
  const [showtimesSnap, studiosSnap] = await Promise.all([
    db.collection(COLLECTIONS.showtimes).get(),
    db.collection(COLLECTIONS.studios).get(),
  ]);

  const studioMap = new Map(snapToList<StudioDoc>(studiosSnap.docs).map((s) => [s.id, s]));
  let targets = snapToList<ShowtimeDoc>(showtimesSnap.docs);

  if (input.onlyActive) {
    targets = targets.filter((s) => s.status === ShowtimeStatus.active);
  }
  if (input.movieId) {
    targets = targets.filter((s) => s.movieId === input.movieId);
  }
  if (input.studioId) {
    targets = targets.filter((s) => s.studioId === input.studioId);
  }
  if (input.cinemaId) {
    targets = targets.filter((s) => studioMap.get(s.studioId)?.cinemaId === input.cinemaId);
  }

  const now = new Date();
  for (const chunk of chunkArray(targets, 450)) {
    const batch = db.batch();
    for (const st of chunk) {
      batch.update(db.collection(COLLECTIONS.showtimes).doc(st.id), {
        basePrice: input.basePrice,
        updatedAt: now,
      });
    }
    await batch.commit();
  }

  await recordAuditLog({
    actorId,
    action: 'SHOWTIME_PRICES_BULK_UPDATED',
    entityType: 'showtime',
    entityId: input.movieId || input.studioId || input.cinemaId || 'all',
    metadata: {
      basePrice: input.basePrice,
      updatedCount: targets.length,
      movieId: input.movieId ?? null,
      studioId: input.studioId ?? null,
      cinemaId: input.cinemaId ?? null,
      onlyActive: input.onlyActive,
    },
  });

  return { updatedCount: targets.length, basePrice: input.basePrice };
}

export async function adminCreateMovieWithShowtimes(
  actorId: string,
  input: z.infer<typeof createMovieWithShowtimesSchema>
) {
  const { showtimes: showtimeInputs, ...movieInput } = input;
  const movie = await adminCreateMovie(actorId, movieInput);

  const createdShowtimes = [];
  const failedShowtimes: Array<{ studioId: string; startsAt: string; reason: string }> = [];

  for (const st of showtimeInputs) {
    try {
      const created = await adminCreateShowtime(actorId, {
        movieId: movie.id,
        studioId: st.studioId,
        startsAt: st.startsAt,
        basePrice: st.basePrice,
        status: 'active',
      });
      createdShowtimes.push(created);
    } catch (err) {
      failedShowtimes.push({
        studioId: st.studioId,
        startsAt: st.startsAt,
        reason: err instanceof Error ? err.message : 'Gagal membuat jadwal.',
      });
    }
  }

  return {
    movie,
    createdShowtimes,
    failedShowtimes,
  };
}

// ---------------------------------------------------------------------------
// Complete Admin Report (Revenue, Booked Seats, Showtime Occupancy, Export)
// ---------------------------------------------------------------------------
function toWibDateKey(date: Date): string {
  const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

export async function getAdminFullReport(
  query: z.infer<typeof adminReportQuerySchema>
) {
  const db = getDb();
  const now = new Date();

  const [
    moviesSnap,
    cinemasSnap,
    studiosSnap,
    seatsSnap,
    showtimesSnap,
    bookingsSnap,
    bookingSeatsSnap,
    ticketsSnap,
    paymentsSnap,
    usersSnap,
  ] = await Promise.all([
    db.collection(COLLECTIONS.movies).get(),
    db.collection(COLLECTIONS.cinemas).get(),
    db.collection(COLLECTIONS.studios).get(),
    db.collection(COLLECTIONS.seats).get(),
    db.collection(COLLECTIONS.showtimes).get(),
    db.collection(COLLECTIONS.bookings).get(),
    db.collection(COLLECTIONS.bookingSeats).get(),
    db.collection(COLLECTIONS.tickets).get(),
    db.collection(COLLECTIONS.payments).get(),
    db.collection(COLLECTIONS.users).get(),
  ]);

  const movies = snapToList<MovieDoc>(moviesSnap.docs);
  const cinemas = snapToList<CinemaDoc>(cinemasSnap.docs);
  const studios = snapToList<StudioDoc>(studiosSnap.docs);
  const seats = snapToList<SeatDoc>(seatsSnap.docs);
  const showtimes = snapToList<ShowtimeDoc>(showtimesSnap.docs);
  const allBookings = snapToList<BookingDoc>(bookingsSnap.docs);
  const allBookingSeats = snapToList<BookingSeatDoc>(bookingSeatsSnap.docs);
  const tickets = snapToList<TicketDoc>(ticketsSnap.docs);
  const payments = snapToList<PaymentDoc>(paymentsSnap.docs);
  const users = snapToList<UserDoc>(usersSnap.docs);

  const movieMap = new Map(movies.map((m) => [m.id, m]));
  const cinemaMap = new Map(cinemas.map((c) => [c.id, c]));
  const studioMap = new Map(studios.map((s) => [s.id, s]));
  const seatMap = new Map(seats.map((s) => [s.id, s]));
  const showtimeMap = new Map(showtimes.map((s) => [s.id, s]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  const ticketByBsId = new Map<string, TicketDoc>();
  for (const t of tickets) {
    ticketByBsId.set(t.bookingSeatId, t);
  }

  const latestPaymentByBooking = new Map<string, PaymentDoc>();
  for (const p of payments) {
    const existing = latestPaymentByBooking.get(p.bookingId);
    if (!existing || p.createdAt.getTime() > existing.createdAt.getTime()) {
      latestPaymentByBooking.set(p.bookingId, p);
    }
  }

  const activeSeatCountByStudio = new Map<string, number>();
  for (const s of seats) {
    if (s.isActive) {
      activeSeatCountByStudio.set(s.studioId, (activeSeatCountByStudio.get(s.studioId) ?? 0) + 1);
    }
  }

  // Filter bookings by date range, movieId, cinemaId, showtimeId
  const filteredBookings = allBookings.filter((b) => {
    const dateKey = toWibDateKey(b.createdAt);
    if (query.startDate && dateKey < query.startDate) return false;
    if (query.endDate && dateKey > query.endDate) return false;

    const st = showtimeMap.get(b.showtimeId);
    if (query.showtimeId && b.showtimeId !== query.showtimeId) return false;
    if (query.movieId && st?.movieId !== query.movieId) return false;
    if (query.cinemaId) {
      const studio = st ? studioMap.get(st.studioId) : undefined;
      if (studio?.cinemaId !== query.cinemaId) return false;
    }
    return true;
  });

  const filteredBookingMap = new Map(filteredBookings.map((b) => [b.id, b]));

  const paidBookings = filteredBookings.filter(
    (b) => b.status === BookingStatus.paid || b.status === BookingStatus.completed
  );
  const pendingBookings = filteredBookings.filter(
    (b) => b.status === BookingStatus.pending_payment
  );
  const cancelledOrExpiredBookings = filteredBookings.filter(
    (b) =>
      b.status === BookingStatus.cancelled ||
      b.status === BookingStatus.expired ||
      b.status === BookingStatus.payment_failed
  );

  const totalRevenue = paidBookings.reduce((sum, b) => sum + b.total, 0);
  const totalTicketSubtotal = paidBookings.reduce((sum, b) => sum + b.subtotal, 0);
  const totalAdminFee = paidBookings.reduce((sum, b) => sum + b.adminFee, 0);

  // Booking seats belonging to filtered bookings
  const filteredBookingSeats = allBookingSeats.filter((bs) => filteredBookingMap.has(bs.bookingId));

  const bsByBooking = new Map<string, BookingSeatDoc[]>();
  for (const bs of filteredBookingSeats) {
    const list = bsByBooking.get(bs.bookingId) ?? [];
    list.push(bs);
    bsByBooking.set(bs.bookingId, list);
  }

  const confirmedSeats = filteredBookingSeats.filter(
    (bs) => bs.status === BookingSeatStatus.confirmed
  );
  const heldSeats = filteredBookingSeats.filter((bs) => {
    if (bs.status !== BookingSeatStatus.held) return false;
    const b = filteredBookingMap.get(bs.bookingId);
    return b ? b.status === BookingStatus.pending_payment && b.holdExpiresAt > now : false;
  });

  const ticketsSold = confirmedSeats.length;
  const ticketsUsed = confirmedSeats.filter((bs) => {
    const t = ticketByBsId.get(bs.id);
    return t?.status === TicketStatus.used;
  }).length;
  const averageTicketPrice =
    ticketsSold > 0 ? Math.round(totalTicketSubtotal / ticketsSold) : 0;

  // Revenue by date (WIB)
  const dateAgg = new Map<
    string,
    { date: string; revenue: number; subtotal: number; bookings: number; ticketsSold: number }
  >();
  for (const b of paidBookings) {
    const dateKey = toWibDateKey(b.createdAt);
    const seatCount = (bsByBooking.get(b.id) ?? []).filter(
      (bs) => bs.status === BookingSeatStatus.confirmed
    ).length;
    const cur = dateAgg.get(dateKey) ?? {
      date: dateKey,
      revenue: 0,
      subtotal: 0,
      bookings: 0,
      ticketsSold: 0,
    };
    cur.revenue += b.total;
    cur.subtotal += b.subtotal;
    cur.bookings += 1;
    cur.ticketsSold += seatCount;
    dateAgg.set(dateKey, cur);
  }
  const revenueByDate = Array.from(dateAgg.values()).sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  // Revenue by movie
  const movieAgg = new Map<
    string,
    {
      movieId: string;
      title: string;
      genre: string;
      status: string;
      bookings: number;
      ticketsSold: number;
      revenue: number;
    }
  >();
  for (const b of paidBookings) {
    const st = showtimeMap.get(b.showtimeId);
    const movie = st ? movieMap.get(st.movieId) : undefined;
    const key = movie?.id ?? 'unknown';
    const seatCount = (bsByBooking.get(b.id) ?? []).filter(
      (bs) => bs.status === BookingSeatStatus.confirmed
    ).length;
    const cur = movieAgg.get(key) ?? {
      movieId: key,
      title: movie?.title ?? 'Film Tidak Dikenal',
      genre: movie?.genre ?? '-',
      status: movie?.status ?? '-',
      bookings: 0,
      ticketsSold: 0,
      revenue: 0,
    };
    cur.bookings += 1;
    cur.ticketsSold += seatCount;
    cur.revenue += b.total;
    movieAgg.set(key, cur);
  }
  const revenueByMovie = Array.from(movieAgg.values()).sort((a, b) => b.revenue - a.revenue);

  // Revenue by cinema
  const cinemaAgg = new Map<
    string,
    {
      cinemaId: string;
      name: string;
      city: string;
      bookings: number;
      ticketsSold: number;
      revenue: number;
    }
  >();
  for (const b of paidBookings) {
    const st = showtimeMap.get(b.showtimeId);
    const studio = st ? studioMap.get(st.studioId) : undefined;
    const cinema = studio ? cinemaMap.get(studio.cinemaId) : undefined;
    const key = cinema?.id ?? 'unknown';
    const seatCount = (bsByBooking.get(b.id) ?? []).filter(
      (bs) => bs.status === BookingSeatStatus.confirmed
    ).length;
    const cur = cinemaAgg.get(key) ?? {
      cinemaId: key,
      name: cinema?.name ?? 'Bioskop Tidak Dikenal',
      city: cinema?.city ?? '-',
      bookings: 0,
      ticketsSold: 0,
      revenue: 0,
    };
    cur.bookings += 1;
    cur.ticketsSold += seatCount;
    cur.revenue += b.total;
    cinemaAgg.set(key, cur);
  }
  const revenueByCinema = Array.from(cinemaAgg.values()).sort((a, b) => b.revenue - a.revenue);

  // Showtime occupancy (filtered by movieId / cinemaId / showtimeId)
  const relevantShowtimes = showtimes
    .filter((st) => {
      if (query.showtimeId && st.id !== query.showtimeId) return false;
      if (query.movieId && st.movieId !== query.movieId) return false;
      if (query.cinemaId) {
        const studio = studioMap.get(st.studioId);
        if (studio?.cinemaId !== query.cinemaId) return false;
      }
      return true;
    })
    .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());

  const confirmedByShowtime = new Map<string, BookingSeatDoc[]>();
  const heldByShowtime = new Map<string, BookingSeatDoc[]>();
  for (const bs of confirmedSeats) {
    const list = confirmedByShowtime.get(bs.showtimeId) ?? [];
    list.push(bs);
    confirmedByShowtime.set(bs.showtimeId, list);
  }
  for (const bs of heldSeats) {
    const list = heldByShowtime.get(bs.showtimeId) ?? [];
    list.push(bs);
    heldByShowtime.set(bs.showtimeId, list);
  }

  const showtimeOccupancy = relevantShowtimes.map((st) => {
    const movie = movieMap.get(st.movieId);
    const studio = studioMap.get(st.studioId);
    const cinema = studio ? cinemaMap.get(studio.cinemaId) : undefined;
    const capacity = activeSeatCountByStudio.get(st.studioId) ?? studio?.capacity ?? 0;
    const stConfirmed = confirmedByShowtime.get(st.id) ?? [];
    const stHeld = heldByShowtime.get(st.id) ?? [];

    const bookedSeatCodes = stConfirmed
      .map((bs) => {
        const seat = seatMap.get(bs.seatId);
        return seat ? `${seat.rowLabel}${seat.seatNumber}` : '?';
      })
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    const heldSeatCodes = stHeld
      .map((bs) => {
        const seat = seatMap.get(bs.seatId);
        return seat ? `${seat.rowLabel}${seat.seatNumber}` : '?';
      })
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    const occupancyPercent =
      capacity > 0 ? Math.min(100, Math.round((stConfirmed.length / capacity) * 100)) : 0;

    return {
      showtimeId: st.id,
      movieId: st.movieId,
      movieTitle: movie?.title ?? 'Film Tidak Dikenal',
      cinemaName: cinema?.name ?? '-',
      city: cinema?.city ?? '-',
      studioName: studio?.name ?? '-',
      startsAt: st.startsAt,
      basePrice: st.basePrice,
      status: st.status,
      capacity,
      confirmedSeatsCount: stConfirmed.length,
      heldSeatsCount: stHeld.length,
      occupancyPercent,
      bookedSeatCodes,
      heldSeatCodes,
    };
  });

  // Detailed booked seats report
  const seatStatusTarget =
    query.seatStatus === 'confirmed'
      ? confirmedSeats
      : query.seatStatus === 'held'
        ? heldSeats
        : [...confirmedSeats, ...heldSeats];

  const bookedSeats = seatStatusTarget
    .map((bs) => {
      const booking = filteredBookingMap.get(bs.bookingId);
      const seat = seatMap.get(bs.seatId);
      const st = showtimeMap.get(bs.showtimeId);
      const movie = st ? movieMap.get(st.movieId) : undefined;
      const studio = st ? studioMap.get(st.studioId) : undefined;
      const cinema = studio ? cinemaMap.get(studio.cinemaId) : undefined;
      const user = booking ? userMap.get(booking.userId) : undefined;
      const ticket = ticketByBsId.get(bs.id);

      return {
        bookingSeatId: bs.id,
        bookingId: bs.bookingId,
        bookingCode: booking?.bookingCode ?? '-',
        bookingStatus: booking?.status ?? '-',
        showtimeId: bs.showtimeId,
        seatCode: seat ? `${seat.rowLabel}${seat.seatNumber}` : '-',
        rowLabel: seat?.rowLabel ?? '-',
        seatNumber: seat?.seatNumber ?? 0,
        seatType: seat?.seatType ?? 'regular',
        seatStatus: bs.status,
        priceSnapshot: bs.priceSnapshot,
        customerName: user?.name ?? '-',
        customerEmail: user?.email ?? '-',
        movieTitle: movie?.title ?? '-',
        cinemaName: cinema?.name ?? '-',
        city: cinema?.city ?? '-',
        studioName: studio?.name ?? '-',
        startsAt: st?.startsAt ?? bs.createdAt,
        ticketCode: ticket?.ticketCode ?? null,
        ticketStatus: ticket?.status ?? null,
        bookedAt: bs.createdAt,
      };
    })
    .sort((a, b) => b.bookedAt.getTime() - a.bookedAt.getTime());

  // Flattened transactions for complete export
  const transactions = [...filteredBookings]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((b) => {
      const user = userMap.get(b.userId);
      const st = showtimeMap.get(b.showtimeId);
      const movie = st ? movieMap.get(st.movieId) : undefined;
      const studio = st ? studioMap.get(st.studioId) : undefined;
      const cinema = studio ? cinemaMap.get(studio.cinemaId) : undefined;
      const seatsList = (bsByBooking.get(b.id) ?? []).map((bs) => {
        const seat = seatMap.get(bs.seatId);
        return seat ? `${seat.rowLabel}${seat.seatNumber}` : '?';
      });
      const payment = latestPaymentByBooking.get(b.id);

      return {
        id: b.id,
        bookingCode: b.bookingCode,
        createdAt: b.createdAt,
        customerName: user?.name ?? '-',
        customerEmail: user?.email ?? '-',
        movieTitle: movie?.title ?? '-',
        cinemaName: cinema?.name ?? '-',
        city: cinema?.city ?? '-',
        studioName: studio?.name ?? '-',
        startsAt: st?.startsAt ?? b.createdAt,
        seats: seatsList,
        seatCount: seatsList.length,
        subtotal: b.subtotal,
        adminFee: b.adminFee,
        total: b.total,
        status: b.status,
        paymentMethod: payment?.method ?? '-',
      };
    });

  return {
    generatedAt: now.toISOString(),
    filters: {
      startDate: query.startDate ?? null,
      endDate: query.endDate ?? null,
      movieId: query.movieId ?? null,
      cinemaId: query.cinemaId ?? null,
      showtimeId: query.showtimeId ?? null,
      seatStatus: query.seatStatus,
    },
    summary: {
      totalRevenue,
      totalTicketSubtotal,
      totalAdminFee,
      paidBookingsCount: paidBookings.length,
      totalBookingsCount: filteredBookings.length,
      pendingBookingsCount: pendingBookings.length,
      cancelledOrExpiredCount: cancelledOrExpiredBookings.length,
      ticketsSold,
      ticketsUsed,
      heldSeatsCount: heldSeats.length,
      averageTicketPrice,
      totalMovies: movies.length,
      nowShowingMovies: movies.filter((m) => m.status === MovieStatus.now_showing).length,
      activeShowtimes: showtimes.filter(
        (s) => s.status === ShowtimeStatus.active && s.startsAt >= now
      ).length,
      totalCinemas: cinemas.filter((c) => c.status === EntityStatus.active).length,
    },
    revenueByDate,
    revenueByMovie,
    revenueByCinema,
    showtimeOccupancy,
    bookedSeats,
    transactions,
  };
}
