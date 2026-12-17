import {
  BookingStatus,
  EntityStatus,
  MovieStatus,
  Prisma,
  SeatType,
  ShowtimeStatus,
  TicketStatus,
} from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { recordAuditLog } from './audit.util';
import { z } from 'zod';
import {
  bulkGenerateSeatsSchema,
  createCinemaSchema,
  createMovieSchema,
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
  const [
    totalMovies,
    nowShowingMovies,
    totalCinemas,
    activeShowtimes,
    totalBookings,
    paidBookingsAgg,
    ticketsIssued,
    ticketsUsed,
    recentBookings,
    recentAuditLogs,
  ] = await Promise.all([
    prisma.movie.count(),
    prisma.movie.count({ where: { status: MovieStatus.now_showing } }),
    prisma.cinema.count({ where: { status: EntityStatus.active } }),
    prisma.showtime.count({
      where: { status: ShowtimeStatus.active, startsAt: { gte: new Date() } },
    }),
    prisma.booking.count(),
    prisma.booking.aggregate({
      where: { status: BookingStatus.paid },
      _count: { id: true },
      _sum: { total: true },
    }),
    prisma.ticket.count(),
    prisma.ticket.count({ where: { status: TicketStatus.used } }),
    prisma.booking.findMany({
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true } },
        showtime: {
          include: {
            movie: { select: { id: true, title: true } },
            studio: {
              include: { cinema: { select: { id: true, name: true, city: true } } },
            },
          },
        },
        payments: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    }),
    prisma.auditLog.findMany({
      take: 10,
      orderBy: { createdAt: 'desc' },
      include: {
        actor: { select: { id: true, name: true, email: true } },
      },
    }),
  ]);

  return {
    metrics: {
      totalMovies,
      nowShowingMovies,
      totalCinemas,
      activeShowtimes,
      totalBookings,
      paidBookings: paidBookingsAgg._count.id,
      totalRevenue: paidBookingsAgg._sum.total ?? 0,
      ticketsIssued,
      ticketsUsed,
    },
    recentBookings,
    recentAuditLogs,
  };
}

export async function listAuditLogs(page = 1, limit = 30) {
  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        actor: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.auditLog.count(),
  ]);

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
  const where: Prisma.MovieWhereInput = {};
  if (status && status !== 'all') {
    where.status = status as MovieStatus;
  }
  if (q && q.trim().length > 0) {
    where.OR = [
      { title: { contains: q.trim(), mode: 'insensitive' } },
      { genre: { contains: q.trim(), mode: 'insensitive' } },
      { director: { contains: q.trim(), mode: 'insensitive' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.movie.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { showtimes: true } } },
    }),
    prisma.movie.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function adminGetMovie(id: string) {
  const movie = await prisma.movie.findUnique({ where: { id } });
  if (!movie) {
    throw new AppError(404, 'MOVIE_NOT_FOUND', 'Film tidak ditemukan.');
  }
  return movie;
}

export async function adminCreateMovie(
  actorId: string,
  input: z.infer<typeof createMovieSchema>
) {
  const baseSlug = slugify(input.slug || input.title) || `movie-${Date.now()}`;
  const existingSlug = await prisma.movie.findUnique({ where: { slug: baseSlug } });
  const slug = existingSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

  const movie = await prisma.movie.create({
    data: {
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
      status: input.status as MovieStatus,
      isPopular: input.isPopular,
    },
  });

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
  const existing = await prisma.movie.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'MOVIE_NOT_FOUND', 'Film tidak ditemukan.');
  }

  const movie = await prisma.movie.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.slug !== undefined ? { slug: slugify(input.slug) } : {}),
      ...(input.synopsis !== undefined ? { synopsis: input.synopsis } : {}),
      ...(input.genre !== undefined ? { genre: input.genre } : {}),
      ...(input.durationMinutes !== undefined
        ? { durationMinutes: input.durationMinutes }
        : {}),
      ...(input.ageRating !== undefined ? { ageRating: input.ageRating } : {}),
      ...(input.director !== undefined ? { director: input.director } : {}),
      ...(input.cast !== undefined ? { cast: input.cast } : {}),
      ...(input.posterUrl !== undefined ? { posterUrl: input.posterUrl } : {}),
      ...(input.bannerUrl !== undefined ? { bannerUrl: input.bannerUrl } : {}),
      ...(input.spineColor !== undefined ? { spineColor: input.spineColor } : {}),
      ...(input.trailerUrl !== undefined ? { trailerUrl: input.trailerUrl } : {}),
      ...(input.releaseDate !== undefined
        ? { releaseDate: new Date(input.releaseDate) }
        : {}),
      ...(input.status !== undefined ? { status: input.status as MovieStatus } : {}),
      ...(input.isPopular !== undefined ? { isPopular: input.isPopular } : {}),
    },
  });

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
  const movie = await prisma.movie.findUnique({
    where: { id },
    include: { _count: { select: { showtimes: true } } },
  });

  if (!movie) {
    throw new AppError(404, 'MOVIE_NOT_FOUND', 'Film tidak ditemukan.');
  }

  if (movie._count.showtimes > 0) {
    throw new AppError(
      409,
      'HAS_RELATED_DATA',
      'Film memiliki jadwal atau transaksi terkait. Ubah status menjadi archived untuk menonaktifkan.'
    );
  }

  await prisma.movie.delete({ where: { id } });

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
  return prisma.cinema.findMany({
    orderBy: [{ city: 'asc' }, { name: 'asc' }],
    include: {
      studios: {
        orderBy: { name: 'asc' },
        include: {
          _count: { select: { seats: true, showtimes: true } },
        },
      },
    },
  });
}

export async function adminCreateCinema(
  actorId: string,
  input: z.infer<typeof createCinemaSchema>
) {
  const cinema = await prisma.cinema.create({
    data: {
      name: input.name,
      city: input.city,
      address: input.address,
      status: input.status as EntityStatus,
    },
  });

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
  const existing = await prisma.cinema.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'CINEMA_NOT_FOUND', 'Bioskop tidak ditemukan.');
  }

  const cinema = await prisma.cinema.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.city !== undefined ? { city: input.city } : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
      ...(input.status !== undefined ? { status: input.status as EntityStatus } : {}),
    },
  });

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
  const cinema = await prisma.cinema.findUnique({
    where: { id },
    include: { _count: { select: { studios: true } } },
  });

  if (!cinema) {
    throw new AppError(404, 'CINEMA_NOT_FOUND', 'Bioskop tidak ditemukan.');
  }

  if (cinema._count.studios > 0) {
    throw new AppError(
      409,
      'HAS_RELATED_DATA',
      'Bioskop masih memiliki studio atau riwayat transaksi. Nonaktifkan status bioskop.'
    );
  }

  await prisma.cinema.delete({ where: { id } });

  await recordAuditLog({
    actorId,
    action: 'CINEMA_DELETED',
    entityType: 'cinema',
    entityId: id,
    metadata: { name: cinema.name },
  });
}

export async function adminListStudios(cinemaId?: string) {
  return prisma.studio.findMany({
    where: cinemaId ? { cinemaId } : undefined,
    orderBy: [{ cinema: { name: 'asc' } }, { name: 'asc' }],
    include: {
      cinema: { select: { id: true, name: true, city: true } },
      _count: { select: { seats: true, showtimes: true } },
    },
  });
}

export async function adminCreateStudio(
  actorId: string,
  input: z.infer<typeof createStudioSchema>
) {
  const cinema = await prisma.cinema.findUnique({ where: { id: input.cinemaId } });
  if (!cinema) {
    throw new AppError(404, 'CINEMA_NOT_FOUND', 'Bioskop tidak ditemukan.');
  }

  try {
    const studio = await prisma.studio.create({
      data: {
        cinemaId: input.cinemaId,
        name: input.name,
        capacity: input.capacity,
        status: input.status as EntityStatus,
      },
    });

    await recordAuditLog({
      actorId,
      action: 'STUDIO_CREATED',
      entityType: 'studio',
      entityId: studio.id,
      metadata: { cinemaId: studio.cinemaId, name: studio.name },
    });

    return studio;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new AppError(
        409,
        'STUDIO_EXISTS',
        'Nama studio sudah digunakan di bioskop ini.'
      );
    }
    throw err;
  }
}

export async function adminUpdateStudio(
  actorId: string,
  id: string,
  input: z.infer<typeof updateStudioSchema>
) {
  const existing = await prisma.studio.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'STUDIO_NOT_FOUND', 'Studio tidak ditemukan.');
  }

  const studio = await prisma.studio.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.status !== undefined ? { status: input.status as EntityStatus } : {}),
    },
  });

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
  return prisma.seat.findMany({
    where: { studioId },
    orderBy: [{ rowLabel: 'asc' }, { seatNumber: 'asc' }],
  });
}

export async function adminCreateSeat(
  actorId: string,
  input: z.infer<typeof createSeatSchema>
) {
  try {
    const seat = await prisma.seat.create({
      data: {
        studioId: input.studioId,
        rowLabel: input.rowLabel,
        seatNumber: input.seatNumber,
        seatType: input.seatType as SeatType,
        isActive: input.isActive,
      },
    });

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
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new AppError(
        409,
        'SEAT_EXISTS',
        `Kursi ${input.rowLabel}${input.seatNumber} sudah ada di studio ini.`
      );
    }
    throw err;
  }
}

export async function adminBulkGenerateSeats(
  actorId: string,
  input: z.infer<typeof bulkGenerateSeatsSchema>
) {
  const studio = await prisma.studio.findUnique({ where: { id: input.studioId } });
  if (!studio) {
    throw new AppError(404, 'STUDIO_NOT_FOUND', 'Studio tidak ditemukan.');
  }

  const vipSet = new Set(input.vipRows || []);
  const payload: Prisma.SeatCreateManyInput[] = [];

  for (const row of input.rows) {
    for (let num = 1; num <= input.seatsPerRow; num++) {
      payload.push({
        studioId: input.studioId,
        rowLabel: row,
        seatNumber: num,
        seatType: vipSet.has(row) ? SeatType.vip : SeatType.regular,
        isActive: true,
      });
    }
  }

  const result = await prisma.seat.createMany({
    data: payload,
    skipDuplicates: true,
  });

  const activeSeatCount = await prisma.seat.count({
    where: { studioId: input.studioId, isActive: true },
  });

  await prisma.studio.update({
    where: { id: input.studioId },
    data: { capacity: activeSeatCount },
  });

  await recordAuditLog({
    actorId,
    action: 'SEATS_BULK_GENERATED',
    entityType: 'studio',
    entityId: input.studioId,
    metadata: { createdCount: result.count, activeSeatCount },
  });

  return { createdCount: result.count, activeSeatCount };
}

export async function adminUpdateSeat(
  actorId: string,
  id: string,
  input: z.infer<typeof updateSeatSchema>
) {
  const existing = await prisma.seat.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, 'SEAT_NOT_FOUND', 'Kursi tidak ditemukan.');
  }

  const seat = await prisma.seat.update({
    where: { id },
    data: {
      ...(input.seatType !== undefined ? { seatType: input.seatType as SeatType } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });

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
  const page = filters.page ?? 1;
  const limit = filters.limit ?? 30;
  const skip = (page - 1) * limit;

  const where: Prisma.ShowtimeWhereInput = {
    ...(filters.movieId ? { movieId: filters.movieId } : {}),
    ...(filters.cinemaId ? { studio: { cinemaId: filters.cinemaId } } : {}),
    ...(filters.status && filters.status !== 'all'
      ? { status: filters.status as ShowtimeStatus }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.showtime.findMany({
      where,
      skip,
      take: limit,
      orderBy: { startsAt: 'desc' },
      include: {
        movie: { select: { id: true, title: true, durationMinutes: true } },
        studio: {
          include: { cinema: { select: { id: true, name: true, city: true } } },
        },
        _count: { select: { bookings: true } },
      },
    }),
    prisma.showtime.count({ where }),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function adminCreateShowtime(
  actorId: string,
  input: z.infer<typeof createShowtimeSchema>
) {
  const [movie, studio] = await Promise.all([
    prisma.movie.findUnique({ where: { id: input.movieId } }),
    prisma.studio.findUnique({ where: { id: input.studioId } }),
  ]);

  if (!movie) {
    throw new AppError(404, 'MOVIE_NOT_FOUND', 'Film tidak ditemukan.');
  }
  if (!studio) {
    throw new AppError(404, 'STUDIO_NOT_FOUND', 'Studio tidak ditemukan.');
  }

  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(startsAt.getTime() + movie.durationMinutes * 60_000);

  const overlapping = await prisma.showtime.findFirst({
    where: {
      studioId: input.studioId,
      status: ShowtimeStatus.active,
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
    },
  });

  if (overlapping) {
    throw new AppError(
      409,
      'SHOWTIME_OVERLAP',
      'Jadwal bentrok dengan sesi tayang aktif lain di studio yang sama.'
    );
  }

  const showtime = await prisma.showtime.create({
    data: {
      movieId: input.movieId,
      studioId: input.studioId,
      startsAt,
      endsAt,
      basePrice: input.basePrice,
      status: input.status as ShowtimeStatus,
    },
    include: {
      movie: { select: { id: true, title: true } },
      studio: { include: { cinema: { select: { id: true, name: true, city: true } } } },
    },
  });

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

  return showtime;
}

export async function adminUpdateShowtime(
  actorId: string,
  id: string,
  input: z.infer<typeof updateShowtimeSchema>
) {
  const existing = await prisma.showtime.findUnique({
    where: { id },
    include: {
      movie: { select: { durationMinutes: true } },
      _count: { select: { bookings: true } },
    },
  });

  if (!existing) {
    throw new AppError(404, 'SHOWTIME_NOT_FOUND', 'Jadwal tidak ditemukan.');
  }

  let nextStartsAt = existing.startsAt;
  let nextEndsAt = existing.endsAt;

  if (input.startsAt) {
    if (existing._count.bookings > 0) {
      throw new AppError(
        409,
        'SHOWTIME_HAS_BOOKINGS',
        'Jadwal yang sudah memiliki transaksi tidak dapat diubah jam tayangnya secara langsung.'
      );
    }

    nextStartsAt = new Date(input.startsAt);
    nextEndsAt = new Date(
      nextStartsAt.getTime() + existing.movie.durationMinutes * 60_000
    );

    const overlapping = await prisma.showtime.findFirst({
      where: {
        id: { not: id },
        studioId: existing.studioId,
        status: ShowtimeStatus.active,
        startsAt: { lt: nextEndsAt },
        endsAt: { gt: nextStartsAt },
      },
    });

    if (overlapping) {
      throw new AppError(
        409,
        'SHOWTIME_OVERLAP',
        'Jadwal baru bentrok dengan sesi tayang lain di studio ini.'
      );
    }
  }

  const showtime = await prisma.showtime.update({
    where: { id },
    data: {
      ...(input.startsAt ? { startsAt: nextStartsAt, endsAt: nextEndsAt } : {}),
      ...(input.basePrice !== undefined ? { basePrice: input.basePrice } : {}),
      ...(input.status !== undefined ? { status: input.status as ShowtimeStatus } : {}),
    },
  });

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
  const existing = await prisma.showtime.findUnique({
    where: { id },
    include: { _count: { select: { bookings: true } } },
  });

  if (!existing) {
    throw new AppError(404, 'SHOWTIME_NOT_FOUND', 'Jadwal tidak ditemukan.');
  }

  if (existing._count.bookings > 0) {
    throw new AppError(
      409,
      'SHOWTIME_HAS_BOOKINGS',
      'Jadwal sudah memiliki transaksi. Nonaktifkan jadwal alih-alih menghapus.'
    );
  }

  await prisma.showtime.delete({ where: { id } });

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
  const where: Prisma.BookingWhereInput = {};
  if (query.status) {
    where.status = query.status as BookingStatus;
  }
  if (query.q && query.q.length > 0) {
    where.OR = [
      { bookingCode: { contains: query.q, mode: 'insensitive' } },
      { user: { email: { contains: query.q, mode: 'insensitive' } } },
      { user: { name: { contains: query.q, mode: 'insensitive' } } },
      { showtime: { movie: { title: { contains: query.q, mode: 'insensitive' } } } },
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true } },
        showtime: {
          include: {
            movie: { select: { id: true, title: true } },
            studio: {
              include: { cinema: { select: { id: true, name: true, city: true } } },
            },
          },
        },
        bookingSeats: {
          include: {
            seat: {
              select: { id: true, rowLabel: true, seatNumber: true, seatType: true },
            },
            ticket: {
              select: { id: true, ticketCode: true, status: true, usedAt: true },
            },
          },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
        },
      },
    }),
    prisma.booking.count({ where }),
  ]);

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
