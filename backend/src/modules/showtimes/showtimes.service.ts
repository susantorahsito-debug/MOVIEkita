import { COLLECTIONS, getDb } from '../../lib/firebase';
import { docToData, getDocsMapByIds, queryWhereIn, snapToList } from '../../lib/firestore-helpers';
import {
  CinemaDoc,
  EntityStatus,
  MovieDoc,
  SeatDoc,
  SeatHoldDoc,
  SeatHoldStatus,
  SeatType,
  ShowtimeDoc,
  ShowtimeStatus,
  StudioDoc,
} from '../../lib/types';
import { AppError } from '../../lib/errors';
import { releaseExpiredSeatHolds } from '../bookings/seatHold.util';
import { ListShowtimesQuery } from './showtimes.schema';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function toWibDateKey(date: Date): string {
  const wibTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return wibTime.toISOString().slice(0, 10);
}

export async function listShowtimes(query: ListShowtimesQuery) {
  const db = getDb();
  const now = new Date();
  let resolvedMovieId: string | undefined;

  if (query.movieId && query.movieId.length > 0) {
    if (UUID_REGEX.test(query.movieId)) {
      resolvedMovieId = query.movieId;
    } else {
      const movieSnap = await db
        .collection(COLLECTIONS.movies)
        .where('slug', '==', query.movieId)
        .limit(1)
        .get();
      const movie = snapToList<MovieDoc>(movieSnap.docs)[0];
      if (!movie) {
        return {
          items: [],
          meta: { availableDates: [], availableCities: [] },
        };
      }
      resolvedMovieId = movie.id;
    }
  }

  const showtimesSnap = resolvedMovieId
    ? await db.collection(COLLECTIONS.showtimes).where('movieId', '==', resolvedMovieId).get()
    : await db.collection(COLLECTIONS.showtimes).where('status', '==', ShowtimeStatus.active).get();

  const rawUpcoming = snapToList<ShowtimeDoc>(showtimesSnap.docs).filter(
    (s) => s.status === ShowtimeStatus.active && s.startsAt >= now
  );

  const studioMap = await getDocsMapByIds<StudioDoc>(
    COLLECTIONS.studios,
    rawUpcoming.map((s) => s.studioId)
  );
  const cinemaMap = await getDocsMapByIds<CinemaDoc>(
    COLLECTIONS.cinemas,
    Array.from(studioMap.values()).map((st) => st.cinemaId)
  );

  const validUpcoming = rawUpcoming.filter((st) => {
    const studio = studioMap.get(st.studioId);
    if (!studio || studio.status !== EntityStatus.active) return false;
    const cinema = cinemaMap.get(studio.cinemaId);
    return Boolean(cinema && cinema.status === EntityStatus.active);
  });

  const availableDates = Array.from(
    new Set(validUpcoming.map((s) => toWibDateKey(s.startsAt)))
  ).sort();
  const availableCities = Array.from(
    new Set(
      validUpcoming
        .map((s) => {
          const studio = studioMap.get(s.studioId);
          return studio ? cinemaMap.get(studio.cinemaId)?.city : undefined;
        })
        .filter((c): c is string => Boolean(c))
    )
  ).sort();

  let filtered = validUpcoming;

  if (query.cinemaId) {
    filtered = filtered.filter((s) => studioMap.get(s.studioId)?.cinemaId === query.cinemaId);
  }

  if (query.city && query.city.length > 0 && query.city.toLowerCase() !== 'all') {
    const cityLower = query.city.toLowerCase();
    filtered = filtered.filter((s) => {
      const studio = studioMap.get(s.studioId);
      const cinema = studio ? cinemaMap.get(studio.cinemaId) : undefined;
      return cinema?.city.toLowerCase() === cityLower;
    });
  }

  if (query.date) {
    const startOfDay = new Date(`${query.date}T00:00:00+07:00`);
    const endOfDay = new Date(`${query.date}T23:59:59.999+07:00`);
    const effectiveStart = startOfDay > now ? startOfDay : now;
    filtered = filtered.filter((s) => s.startsAt >= effectiveStart && s.startsAt <= endOfDay);
  }

  filtered.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());

  const [movieMap, allSeats, allHolds] = await Promise.all([
    getDocsMapByIds<MovieDoc>(
      COLLECTIONS.movies,
      filtered.map((s) => s.movieId)
    ),
    queryWhereIn<SeatDoc>(
      COLLECTIONS.seats,
      'studioId',
      filtered.map((s) => s.studioId)
    ),
    queryWhereIn<SeatHoldDoc>(
      COLLECTIONS.seatHolds,
      'showtimeId',
      filtered.map((s) => s.id)
    ),
  ]);

  const activeSeatsCountByStudio = new Map<string, number>();
  for (const seat of allSeats) {
    if (!seat.isActive) continue;
    activeSeatsCountByStudio.set(
      seat.studioId,
      (activeSeatsCountByStudio.get(seat.studioId) ?? 0) + 1
    );
  }

  const occupiedCountByShowtime = new Map<string, number>();
  for (const hold of allHolds) {
    const isOccupied =
      hold.status === SeatHoldStatus.confirmed ||
      (hold.status === SeatHoldStatus.held && hold.expiresAt > now);
    if (!isOccupied) continue;
    occupiedCountByShowtime.set(
      hold.showtimeId,
      (occupiedCountByShowtime.get(hold.showtimeId) ?? 0) + 1
    );
  }

  const items = filtered.map((st) => {
    const studio = studioMap.get(st.studioId)!;
    const cinema = cinemaMap.get(studio.cinemaId)!;
    const movie = movieMap.get(st.movieId);
    const totalSeats = activeSeatsCountByStudio.get(studio.id) || studio.capacity;
    const occupiedSeats = occupiedCountByShowtime.get(st.id) ?? 0;
    const availableSeats = Math.max(0, totalSeats - occupiedSeats);

    return {
      id: st.id,
      movieId: st.movieId,
      studioId: st.studioId,
      startsAt: st.startsAt,
      endsAt: st.endsAt,
      basePrice: st.basePrice,
      status: st.status,
      totalSeats,
      availableSeats,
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
      studio: {
        id: studio.id,
        name: studio.name,
        capacity: studio.capacity,
        cinema: {
          id: cinema.id,
          name: cinema.name,
          city: cinema.city,
          address: cinema.address,
        },
      },
    };
  });

  return {
    items,
    meta: {
      availableDates,
      availableCities,
    },
  };
}

export const VIP_SURCHARGE_IDR = 15000;

export async function getShowtimeSeats(showtimeId: string) {
  await releaseExpiredSeatHolds(showtimeId);

  const db = getDb();
  const now = new Date();
  const showtimeSnap = await db.collection(COLLECTIONS.showtimes).doc(showtimeId).get();
  const showtime = docToData<ShowtimeDoc>(showtimeSnap);

  if (!showtime) {
    throw new AppError(404, 'SHOWTIME_NOT_FOUND', 'Jadwal tayang tidak ditemukan.');
  }

  if (showtime.status !== ShowtimeStatus.active || showtime.startsAt <= now) {
    throw new AppError(
      409,
      'SHOWTIME_INACTIVE',
      'Sesi tayang sudah berakhir atau tidak aktif.'
    );
  }

  const [movieSnap, studioSnap, seatsSnap, holdsSnap] = await Promise.all([
    db.collection(COLLECTIONS.movies).doc(showtime.movieId).get(),
    db.collection(COLLECTIONS.studios).doc(showtime.studioId).get(),
    db.collection(COLLECTIONS.seats).where('studioId', '==', showtime.studioId).get(),
    db.collection(COLLECTIONS.seatHolds).where('showtimeId', '==', showtime.id).get(),
  ]);

  const movie = docToData<MovieDoc>(movieSnap);
  const studio = docToData<StudioDoc>(studioSnap);

  if (!movie || !studio) {
    throw new AppError(404, 'SHOWTIME_NOT_FOUND', 'Data film atau studio tidak ditemukan.');
  }

  const cinemaSnap = await db.collection(COLLECTIONS.cinemas).doc(studio.cinemaId).get();
  const cinema = docToData<CinemaDoc>(cinemaSnap);

  const studioSeats = snapToList<SeatDoc>(seatsSnap.docs).sort(
    (a, b) => a.rowLabel.localeCompare(b.rowLabel) || a.seatNumber - b.seatNumber
  );

  const holdMap = new Map<string, SeatHoldStatus>();
  for (const hold of snapToList<SeatHoldDoc>(holdsSnap.docs)) {
    const active =
      hold.status === SeatHoldStatus.confirmed ||
      (hold.status === SeatHoldStatus.held && hold.expiresAt > now);
    if (active) {
      holdMap.set(hold.seatId, hold.status);
    }
  }

  const seats = studioSeats.map((seat) => {
    const price =
      seat.seatType === SeatType.vip
        ? showtime.basePrice + VIP_SURCHARGE_IDR
        : showtime.basePrice;

    let status: 'available' | 'booked' | 'held' | 'unavailable' = 'available';
    if (!seat.isActive) {
      status = 'unavailable';
    } else {
      const holdStatus = holdMap.get(seat.id);
      if (holdStatus === SeatHoldStatus.confirmed) {
        status = 'booked';
      } else if (holdStatus === SeatHoldStatus.held) {
        status = 'held';
      }
    }

    return {
      id: seat.id,
      rowLabel: seat.rowLabel,
      seatNumber: seat.seatNumber,
      seatType: seat.seatType,
      price,
      status,
    };
  });

  return {
    showtime: {
      id: showtime.id,
      startsAt: showtime.startsAt,
      endsAt: showtime.endsAt,
      basePrice: showtime.basePrice,
      vipSurcharge: VIP_SURCHARGE_IDR,
      movie: {
        id: movie.id,
        slug: movie.slug,
        title: movie.title,
        genre: movie.genre,
        durationMinutes: movie.durationMinutes,
        ageRating: movie.ageRating,
        posterUrl: movie.posterUrl,
      },
      studio: {
        id: studio.id,
        name: studio.name,
        capacity: studio.capacity,
        cinema: cinema
          ? {
              id: cinema.id,
              name: cinema.name,
              city: cinema.city,
              address: cinema.address,
            }
          : null,
      },
    },
    seats,
  };
}
