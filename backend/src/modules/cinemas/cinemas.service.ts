import { EntityStatus, Prisma, ShowtimeStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { ListCinemasQuery } from './cinemas.schema';

export async function listCinemas(query: ListCinemasQuery) {
  const where: Prisma.CinemaWhereInput = {
    status: EntityStatus.active,
  };

  if (query.city && query.city.length > 0 && query.city.toLowerCase() !== 'all') {
    where.city = { equals: query.city, mode: 'insensitive' };
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total, allCityRows] = await Promise.all([
    prisma.cinema.findMany({
      where,
      include: {
        studios: {
          where: { status: EntityStatus.active },
          select: { id: true, name: true, capacity: true, status: true },
          orderBy: { name: 'asc' },
        },
      },
      orderBy: [{ city: 'asc' }, { name: 'asc' }],
      skip,
      take: query.limit,
    }),
    prisma.cinema.count({ where }),
    prisma.cinema.findMany({
      where: { status: EntityStatus.active },
      select: { city: true },
      distinct: ['city'],
      orderBy: { city: 'asc' },
    }),
  ]);

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      cities: allCityRows.map((c) => c.city),
    },
  };
}

export async function getCinemaById(id: string) {
  const now = new Date();
  const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

  const cinema = await prisma.cinema.findFirst({
    where: { id, status: EntityStatus.active },
    include: {
      studios: {
        where: { status: EntityStatus.active },
        orderBy: { name: 'asc' },
        include: {
          showtimes: {
            where: {
              status: ShowtimeStatus.active,
              startsAt: { gte: now, lte: threeDaysLater },
            },
            orderBy: { startsAt: 'asc' },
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
            },
          },
        },
      },
    },
  });

  if (!cinema) {
    throw new AppError(404, 'CINEMA_NOT_FOUND', 'Bioskop tidak ditemukan.');
  }

  return cinema;
}
