import { EntityStatus, Prisma, SeatHoldStatus, SeatType, ShowtimeStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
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
  const now = new Date();
  let resolvedMovieId: string | undefined;

  if (query.movieId && query.movieId.length > 0) {
    if (UUID_REGEX.test(query.movieId)) {
      resolvedMovieId = query.movieId;
    } else {
      const movie = await prisma.movie.findUnique({
        where: { slug: query.movieId },
        select: { id: true },
      });
      if (!movie) {
        return {
          items: [],
          meta: { availableDates: [], availableCities: [] },
        };
      }
      resolvedMovieId = movie.id;
    }
  }

  const baseWhere: Prisma.ShowtimeWhereInput = {
    status: ShowtimeStatus.active,
    startsAt: { gte: now },
    ...(resolvedMovieId ? { movieId: resolvedMovieId } : {}),
    ...(query.cinemaId ? { studio: { cinemaId: query.cinemaId, status: EntityStatus.active } } : {}),
  };

  if (query.city && query.city.length > 0 && query.city.toLowerCase() !== 'all') {
    baseWhere.studio = {
      status: EntityStatus.active,
      ...(query.cinemaId ? { cinemaId: query.cinemaId } : {}),
      cinema: {
        status: EntityStatus.active,
        city: { equals: query.city, mode: 'insensitive' },
      },
    };
  } else if (!query.cinemaId) {
    baseWhere.studio = {
      status: EntityStatus.active,
      cinema: { status: EntityStatus.active },
    };
  }

  const allUpcomingForMeta = await prisma.showtime.findMany({
    where: {
      status: ShowtimeStatus.active,
      startsAt: { gte: now },
      ...(resolvedMovieId ? { movieId: resolvedMovieId } : {}),
      studio: {
        status: EntityStatus.active,
        cinema: { status: EntityStatus.active },
      },
    },
    select: {
      startsAt: true,
      studio: {
        select: {
          cinema: { select: { city: true } },
        },
      },
    },
    orderBy: { startsAt: 'asc' },
  });

  const availableDates = Array.from(
    new Set(allUpcomingForMeta.map((s) => toWibDateKey(s.startsAt)))
  ).sort();
  const availableCities = Array.from(
    new Set(allUpcomingForMeta.map((s) => s.studio.cinema.city))
  ).sort();

  const where: Prisma.ShowtimeWhereInput = { ...baseWhere };
  if (query.date) {
    const startOfDay = new Date(`${query.date}T00:00:00+07:00`);
    const endOfDay = new Date(`${query.date}T23:59:59.999+07:00`);
    const effectiveStart = startOfDay > now ? startOfDay : now;
    where.startsAt = { gte: effectiveStart, lte: endOfDay };
  }

  const showtimes = await prisma.showtime.findMany({
    where,
    include: {
      movie: {
        select: {
          id: true,
          slug: true,
          title: true,
          genre: true,
          durationMinutes: true,
          ageRating: true,
          posterUrl: true,
        },
      },
      studio: {
        include: {
          cinema: {
            select: {
              id: true,
              name: true,
              city: true,
              address: true,
            },
          },
          _count: {
            select: {
              seats: { where: { isActive: true } },
            },
          },
        },
      },
      seatHolds: {
        where: {
          OR: [
            { status: SeatHoldStatus.confirmed },
            { status: SeatHoldStatus.held, expiresAt: { gt: now } },
          ],
        },
        select: { id: true },
      },
    },
    orderBy: { startsAt: 'asc' },
  });

  const items = showtimes.map((st) => {
    const totalSeats = st.studio._count.seats || st.studio.capacity;
    const occupiedSeats = st.seatHolds.length;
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
      movie: st.movie,
      studio: {
        id: st.studio.id,
        name: st.studio.name,
        capacity: st.studio.capacity,
        cinema: st.studio.cinema,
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

  const now = new Date();
  const showtime = await prisma.showtime.findUnique({
    where: { id: showtimeId },
    include: {
      movie: {
        select: {
          id: true,
          slug: true,
          title: true,
          genre: true,
          durationMinutes: true,
          ageRating: true,
          posterUrl: true,
        },
      },
      studio: {
        include: {
          cinema: {
            select: {
              id: true,
              name: true,
              city: true,
              address: true,
            },
          },
          seats: {
            orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
          },
        },
      },
      seatHolds: {
        where: {
          OR: [
            { status: SeatHoldStatus.confirmed },
            { status: SeatHoldStatus.held, expiresAt: { gt: now } },
          ],
        },
        select: {
          seatId: true,
          status: true,
        },
      },
    },
  });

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

  const holdMap = new Map<string, SeatHoldStatus>();
  for (const hold of showtime.seatHolds) {
    holdMap.set(hold.seatId, hold.status);
  }

  const seats = showtime.studio.seats.map((seat) => {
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
      movie: showtime.movie,
      studio: {
        id: showtime.studio.id,
        name: showtime.studio.name,
        capacity: showtime.studio.capacity,
        cinema: showtime.studio.cinema,
      },
    },
    seats,
  };
}
