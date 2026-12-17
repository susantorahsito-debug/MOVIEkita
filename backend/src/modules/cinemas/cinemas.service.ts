import { COLLECTIONS, getDb } from '../../lib/firebase';
import { docToData, getDocsMapByIds, queryWhereIn, snapToList } from '../../lib/firestore-helpers';
import {
  CinemaDoc,
  EntityStatus,
  MovieDoc,
  ShowtimeDoc,
  ShowtimeStatus,
  StudioDoc,
} from '../../lib/types';
import { AppError } from '../../lib/errors';
import { ListCinemasQuery } from './cinemas.schema';

export async function listCinemas(query: ListCinemasQuery) {
  const db = getDb();
  const snap = await db
    .collection(COLLECTIONS.cinemas)
    .where('status', '==', EntityStatus.active)
    .get();

  const allActiveCinemas = snapToList<CinemaDoc>(snap.docs);
  const cities = Array.from(new Set(allActiveCinemas.map((c) => c.city))).sort();

  let filtered = allActiveCinemas;
  if (query.city && query.city.length > 0 && query.city.toLowerCase() !== 'all') {
    const targetCity = query.city.toLowerCase();
    filtered = filtered.filter((c) => c.city.toLowerCase() === targetCity);
  }

  filtered.sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name));

  const total = filtered.length;
  const skip = (query.page - 1) * query.limit;
  const pagedCinemas = filtered.slice(skip, skip + query.limit);

  const studios = await queryWhereIn<StudioDoc>(
    COLLECTIONS.studios,
    'cinemaId',
    pagedCinemas.map((c) => c.id)
  );

  const studiosByCinema = new Map<string, StudioDoc[]>();
  for (const st of studios) {
    if (st.status !== EntityStatus.active) continue;
    const list = studiosByCinema.get(st.cinemaId) ?? [];
    list.push(st);
    studiosByCinema.set(st.cinemaId, list);
  }

  const items = pagedCinemas.map((cinema) => ({
    ...cinema,
    studios: (studiosByCinema.get(cinema.id) ?? [])
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((s) => ({
        id: s.id,
        name: s.name,
        capacity: s.capacity,
        status: s.status,
      })),
  }));

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      cities,
    },
  };
}

export async function getCinemaById(id: string) {
  const db = getDb();
  const now = new Date();
  const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

  const cinemaSnap = await db.collection(COLLECTIONS.cinemas).doc(id).get();
  const cinema = docToData<CinemaDoc>(cinemaSnap);

  if (!cinema || cinema.status !== EntityStatus.active) {
    throw new AppError(404, 'CINEMA_NOT_FOUND', 'Bioskop tidak ditemukan.');
  }

  const studiosSnap = await db
    .collection(COLLECTIONS.studios)
    .where('cinemaId', '==', cinema.id)
    .get();

  const activeStudios = snapToList<StudioDoc>(studiosSnap.docs)
    .filter((s) => s.status === EntityStatus.active)
    .sort((a, b) => a.name.localeCompare(b.name));

  const allShowtimes = await queryWhereIn<ShowtimeDoc>(
    COLLECTIONS.showtimes,
    'studioId',
    activeStudios.map((s) => s.id)
  );

  const validShowtimes = allShowtimes.filter(
    (s) =>
      s.status === ShowtimeStatus.active &&
      s.startsAt >= now &&
      s.startsAt <= threeDaysLater
  );

  const movieMap = await getDocsMapByIds<MovieDoc>(
    COLLECTIONS.movies,
    validShowtimes.map((s) => s.movieId)
  );

  const showtimesByStudio = new Map<string, typeof validShowtimes>();
  for (const st of validShowtimes) {
    const list = showtimesByStudio.get(st.studioId) ?? [];
    list.push(st);
    showtimesByStudio.set(st.studioId, list);
  }

  return {
    ...cinema,
    studios: activeStudios.map((studio) => ({
      ...studio,
      showtimes: (showtimesByStudio.get(studio.id) ?? [])
        .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
        .map((st) => {
          const m = movieMap.get(st.movieId);
          return {
            ...st,
            movie: m
              ? {
                  id: m.id,
                  slug: m.slug,
                  title: m.title,
                  genre: m.genre,
                  durationMinutes: m.durationMinutes,
                  ageRating: m.ageRating,
                  posterUrl: m.posterUrl,
                }
              : null,
          };
        }),
    })),
  };
}
