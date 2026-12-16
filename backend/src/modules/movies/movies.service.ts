import { MovieStatus, Prisma, ShowtimeStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { ListMoviesQuery } from './movies.schema';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function listMovies(query: ListMoviesQuery) {
  const where: Prisma.MovieWhereInput = {};

  if (query.status === 'all') {
    where.status = { not: MovieStatus.archived };
  } else {
    where.status = query.status as MovieStatus;
  }

  if (query.popular === 'true') {
    where.isPopular = true;
  } else if (query.popular === 'false') {
    where.isPopular = false;
  }

  if (query.q && query.q.length > 0) {
    where.OR = [
      { title: { contains: query.q, mode: 'insensitive' } },
      { genre: { contains: query.q, mode: 'insensitive' } },
      { director: { contains: query.q, mode: 'insensitive' } },
    ];
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    prisma.movie.findMany({
      where,
      orderBy: [{ isPopular: 'desc' }, { releaseDate: 'desc' }],
      skip,
      take: query.limit,
    }),
    prisma.movie.count({ where }),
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

export async function getMovieByIdOrSlug(idOrSlug: string) {
  const isUuid = UUID_REGEX.test(idOrSlug);
  const movie = await prisma.movie.findFirst({
    where: isUuid ? { id: idOrSlug } : { slug: idOrSlug },
  });

  if (!movie) {
    throw new AppError(404, 'MOVIE_NOT_FOUND', 'Film tidak ditemukan.');
  }

  const now = new Date();
  const upcomingShowtimes = await prisma.showtime.findMany({
    where: {
      movieId: movie.id,
      status: ShowtimeStatus.active,
      startsAt: { gte: now },
      studio: {
        status: 'active',
        cinema: { status: 'active' },
      },
    },
    select: {
      id: true,
      studio: {
        select: {
          cinema: {
            select: { city: true },
          },
        },
      },
    },
  });

  const availableCities = Array.from(
    new Set(upcomingShowtimes.map((s) => s.studio.cinema.city))
  ).sort();

  return {
    ...movie,
    upcomingShowtimeCount: upcomingShowtimes.length,
    availableCities,
  };
}
