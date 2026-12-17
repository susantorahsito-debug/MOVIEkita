import { COLLECTIONS, getDb } from '../../lib/firebase';
import { docToData, getDocsMapByIds, snapToList } from '../../lib/firestore-helpers';
import {
  CinemaDoc,
  EntityStatus,
  MovieDoc,
  MovieStatus,
  ShowtimeDoc,
  ShowtimeStatus,
  StudioDoc,
} from '../../lib/types';
import { AppError } from '../../lib/errors';
import { ListMoviesQuery } from './movies.schema';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function listMovies(query: ListMoviesQuery) {
  const db = getDb();
  const snap = await db.collection(COLLECTIONS.movies).get();
  let movies = snapToList<MovieDoc>(snap.docs);

  if (query.status === 'all') {
    movies = movies.filter((m) => m.status !== MovieStatus.archived);
  } else {
    movies = movies.filter((m) => m.status === query.status);
  }

  if (query.popular === 'true') {
    movies = movies.filter((m) => m.isPopular === true);
  } else if (query.popular === 'false') {
    movies = movies.filter((m) => m.isPopular === false);
  }

  if (query.q && query.q.length > 0) {
    const qLower = query.q.toLowerCase();
    movies = movies.filter(
      (m) =>
        m.title.toLowerCase().includes(qLower) ||
        m.genre.toLowerCase().includes(qLower) ||
        m.director.toLowerCase().includes(qLower)
    );
  }

  movies.sort((a, b) => {
    if (a.isPopular !== b.isPopular) return a.isPopular ? -1 : 1;
    return b.releaseDate.getTime() - a.releaseDate.getTime();
  });

  const total = movies.length;
  const skip = (query.page - 1) * query.limit;
  const items = movies.slice(skip, skip + query.limit);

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
  const db = getDb();
  let movie: MovieDoc | null = null;

  if (UUID_REGEX.test(idOrSlug)) {
    const snap = await db.collection(COLLECTIONS.movies).doc(idOrSlug).get();
    movie = docToData<MovieDoc>(snap);
  } else {
    const snap = await db
      .collection(COLLECTIONS.movies)
      .where('slug', '==', idOrSlug)
      .limit(1)
      .get();
    movie = snapToList<MovieDoc>(snap.docs)[0] ?? null;
  }

  if (!movie) {
    throw new AppError(404, 'MOVIE_NOT_FOUND', 'Film tidak ditemukan.');
  }

  const now = new Date();
  const showtimesSnap = await db
    .collection(COLLECTIONS.showtimes)
    .where('movieId', '==', movie.id)
    .get();

  const activeUpcoming = snapToList<ShowtimeDoc>(showtimesSnap.docs).filter(
    (s) => s.status === ShowtimeStatus.active && s.startsAt >= now
  );

  const studioMap = await getDocsMapByIds<StudioDoc>(
    COLLECTIONS.studios,
    activeUpcoming.map((s) => s.studioId)
  );

  const cinemaMap = await getDocsMapByIds<CinemaDoc>(
    COLLECTIONS.cinemas,
    Array.from(studioMap.values()).map((st) => st.cinemaId)
  );

  const validShowtimes = activeUpcoming.filter((s) => {
    const studio = studioMap.get(s.studioId);
    if (!studio || studio.status !== EntityStatus.active) return false;
    const cinema = cinemaMap.get(studio.cinemaId);
    return Boolean(cinema && cinema.status === EntityStatus.active);
  });

  const availableCities = Array.from(
    new Set(
      validShowtimes
        .map((s) => {
          const studio = studioMap.get(s.studioId);
          return studio ? cinemaMap.get(studio.cinemaId)?.city : undefined;
        })
        .filter((c): c is string => Boolean(c))
    )
  ).sort();

  return {
    ...movie,
    upcomingShowtimeCount: validShowtimes.length,
    availableCities,
  };
}
