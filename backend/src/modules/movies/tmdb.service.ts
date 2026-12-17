import crypto from 'crypto';
import { COLLECTIONS, getDb } from '../../lib/firebase';
import { chunkArray, snapToList } from '../../lib/firestore-helpers';
import {
  EntityStatus,
  MovieDoc,
  MovieStatus,
  ShowtimeDoc,
  ShowtimeStatus,
  StudioDoc,
} from '../../lib/types';
import { env } from '../../config/env';
import { AppError } from '../../lib/errors';
import { recordAuditLog } from '../admin/audit.util';

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG_POSTER = 'https://image.tmdb.org/t/p/w780';
const TMDB_IMG_BACKDROP = 'https://image.tmdb.org/t/p/w1280';

const SPINE_PALETTE = [
  '#E64B33',
  '#1E293B',
  '#0F4C81',
  '#C27D38',
  '#2B2B2B',
  '#3B5249',
  '#6B4E71',
  '#7C2D12',
  '#1D3557',
  '#6D2E46',
];

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 180);
}

async function tmdbFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const apiKey = env.tmdbApiKey.trim();
  if (!apiKey) {
    throw new AppError(
      400,
      'TMDB_NOT_CONFIGURED',
      'TMDB_API_KEY belum dikonfigurasi di environment variables.'
    );
  }

  const isBearerToken = apiKey.startsWith('eyJ') || apiKey.length > 60;
  const url = new URL(`${TMDB_BASE}${path}`);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  if (!isBearerToken) {
    url.searchParams.set('api_key', apiKey);
  }

  const res = await fetch(url.toString(), {
    headers: {
      Accept: 'application/json',
      ...(isBearerToken ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new AppError(
      502,
      'TMDB_FETCH_FAILED',
      `Gagal mengambil data dari TMDB (${res.status}): ${errText.slice(0, 120)}`
    );
  }

  return (await res.json()) as T;
}

interface TmdbDiscoverResponse {
  results: Array<{
    id: number;
    title: string;
    original_title: string;
    overview: string;
    poster_path: string | null;
    backdrop_path: string | null;
    release_date: string;
    popularity: number;
    vote_average: number;
  }>;
}

interface TmdbMovieDetail {
  id: number;
  title: string;
  original_title: string;
  overview: string;
  runtime: number | null;
  release_date: string;
  poster_path: string | null;
  backdrop_path: string | null;
  popularity: number;
  vote_average?: number;
  genres: Array<{ id: number; name: string }>;
  credits?: {
    cast?: Array<{ name: string; order: number }>;
    crew?: Array<{ name: string; job: string }>;
  };
  videos?: {
    results?: Array<{ site: string; type: string; key: string }>;
  };
  release_dates?: {
    results?: Array<{
      iso_3166_1: string;
      release_dates: Array<{ certification: string }>;
    }>;
  };
}

function mapAgeRating(detail: TmdbMovieDetail): string {
  const regions = detail.release_dates?.results ?? [];
  const idRegion = regions.find((r) => r.iso_3166_1 === 'ID');
  const usRegion = regions.find((r) => r.iso_3166_1 === 'US');
  const cert =
    idRegion?.release_dates.find((d) => d.certification)?.certification ||
    usRegion?.release_dates.find((d) => d.certification)?.certification ||
    '';

  const upper = cert.toUpperCase();
  if (['SU', 'G', 'PG', 'ALL'].includes(upper)) return 'SU';
  if (['17+', '21+', 'R', 'NC-17', 'D17+', 'D21+'].includes(upper)) return '17+';
  return '13+';
}

function pickTrailerUrl(detail: TmdbMovieDetail, title: string): string {
  const videos = detail.videos?.results ?? [];
  const ytTrailer =
    videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
    videos.find((v) => v.site === 'YouTube' && v.type === 'Teaser') ||
    videos.find((v) => v.site === 'YouTube');

  if (ytTrailer) {
    return `https://www.youtube.com/watch?v=${ytTrailer.key}`;
  }
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} 2026 official trailer`)}`;
}

export async function importMoviesFromTmdb2026(options?: {
  limit?: number;
  actorId?: string | null;
  createShowtimes?: boolean;
}) {
  const limit = Math.min(24, Math.max(2, options?.limit ?? 12));
  const nowShowingQuota = Math.ceil(limit / 2);
  const comingSoonQuota = Math.floor(limit / 2);
  const createShowtimes = options?.createShowtimes ?? true;
  const db = getDb();
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);

  // Fetch BOTH Now Showing (currently in theaters / 2026 released) AND Coming Soon (upcoming)
  const [nowPlayingRes, upcomingRes, discover2026Res] = await Promise.all([
    tmdbFetch<TmdbDiscoverResponse>('/movie/now_playing', {
      language: 'id-ID',
      region: 'ID',
      page: '1',
    }).catch(() => ({ results: [] })),
    tmdbFetch<TmdbDiscoverResponse>('/movie/upcoming', {
      language: 'id-ID',
      region: 'ID',
      page: '1',
    }).catch(() => ({ results: [] })),
    tmdbFetch<TmdbDiscoverResponse>('/discover/movie', {
      primary_release_year: '2026',
      sort_by: 'popularity.desc',
      include_adult: 'false',
      include_video: 'false',
      language: 'id-ID',
      page: '1',
    }),
  ]);

  const seenTmdbIds = new Set<number>();
  const taggedCandidates: Array<{
    item: TmdbDiscoverResponse['results'][number];
    forcedStatus: MovieStatus;
  }> = [];

  const pushCandidates = (
    list: TmdbDiscoverResponse['results'],
    forcedStatus: MovieStatus,
    maxCount: number
  ) => {
    let added = 0;
    for (const item of list) {
      if (added >= maxCount) break;
      if (!item.poster_path || seenTmdbIds.has(item.id)) continue;
      seenTmdbIds.add(item.id);
      taggedCandidates.push({ item, forcedStatus });
      added += 1;
    }
  };

  // 1. Now Showing: prioritize TMDB now_playing + 2026 released popular movies
  const nowShowingPool = [
    ...nowPlayingRes.results,
    ...discover2026Res.results.filter(
      (m) => m.release_date && m.release_date <= todayIso
    ),
  ];
  pushCandidates(nowShowingPool, MovieStatus.now_showing, nowShowingQuota);

  // 2. Coming Soon: prioritize TMDB upcoming + 2026 unreleased movies
  const comingSoonPool = [
    ...upcomingRes.results.filter(
      (m) => m.release_date && m.release_date > todayIso
    ),
    ...discover2026Res.results.filter(
      (m) => m.release_date && m.release_date > todayIso
    ),
    ...upcomingRes.results,
  ];
  pushCandidates(comingSoonPool, MovieStatus.coming_soon, comingSoonQuota);

  if (taggedCandidates.length === 0) {
    return {
      importedCount: 0,
      updatedCount: 0,
      nowShowingCount: 0,
      comingSoonCount: 0,
      showtimesCreated: 0,
      titles: [] as string[],
    };
  }

  // Fetch full details in parallel
  const details = await Promise.all(
    taggedCandidates.map(async ({ item, forcedStatus }) => {
      const idDetail = await tmdbFetch<TmdbMovieDetail>(`/movie/${item.id}`, {
        language: 'id-ID',
        append_to_response: 'credits,videos,release_dates',
      });

      if (!idDetail.overview || idDetail.overview.trim().length < 20) {
        const enDetail = await tmdbFetch<TmdbMovieDetail>(`/movie/${item.id}`, {
          language: 'en-US',
          append_to_response: 'videos',
        }).catch(() => null);
        if (enDetail?.overview) {
          idDetail.overview = enDetail.overview;
        }
        if ((!idDetail.videos?.results || idDetail.videos.results.length === 0) && enDetail?.videos) {
          idDetail.videos = enDetail.videos;
        }
      }

      return { detail: idDetail, forcedStatus };
    })
  );

  const existingMoviesSnap = await db.collection(COLLECTIONS.movies).get();
  const existingBySlug = new Map(
    snapToList<MovieDoc>(existingMoviesSnap.docs).map((m) => [m.slug, m])
  );

  let importedCount = 0;
  let updatedCount = 0;
  let nowShowingCount = 0;
  let comingSoonCount = 0;
  const savedNowShowing: MovieDoc[] = [];
  const titles: string[] = [];

  for (let i = 0; i < details.length; i++) {
    const { detail: d, forcedStatus } = details[i]!;
    const title = (d.title || d.original_title || 'Untitled 2026').slice(0, 200);
    const slug = slugify(title) || `tmdb-${d.id}`;
    const releaseDate = new Date(d.release_date || '2026-06-01');
    const status = forcedStatus;
    const rating =
      typeof d.vote_average === 'number' && d.vote_average > 0
        ? Math.round(d.vote_average * 10) / 10
        : null;

    if (status === MovieStatus.now_showing) {
      nowShowingCount += 1;
    } else {
      comingSoonCount += 1;
    }

    const genre =
      d.genres.length > 0
        ? d.genres
            .slice(0, 2)
            .map((g) => g.name)
            .join(' / ')
        : 'Drama';

    const director =
      d.credits?.crew?.find((c) => c.job === 'Director')?.name || 'Sutradara Internasional';
    const cast =
      (d.credits?.cast ?? [])
        .sort((a, b) => a.order - b.order)
        .slice(0, 4)
        .map((c) => c.name)
        .join(', ') || 'Pemeran Utama';

    const posterUrl = d.poster_path
      ? `${TMDB_IMG_POSTER}${d.poster_path}`
      : 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=800&q=80';
    const bannerUrl = d.backdrop_path
      ? `${TMDB_IMG_BACKDROP}${d.backdrop_path}`
      : posterUrl;

    const synopsis =
      d.overview?.trim() ||
      `Film layar lebar rilis tahun 2026 bergenre ${genre} yang disutradarai oleh ${director}.`;

    const existing = existingBySlug.get(slug);
    const moviePayload = {
      slug,
      title,
      synopsis,
      genre,
      durationMinutes: d.runtime && d.runtime >= 60 && d.runtime <= 240 ? d.runtime : 120,
      ageRating: mapAgeRating(d),
      director,
      cast,
      posterUrl,
      bannerUrl,
      spineColor: SPINE_PALETTE[i % SPINE_PALETTE.length]!,
      trailerUrl: pickTrailerUrl(d, title),
      releaseDate,
      rating,
      status,
      isPopular: i < 6,
      updatedAt: now,
    };

    if (existing) {
      await db.collection(COLLECTIONS.movies).doc(existing.id).update(moviePayload);
      updatedCount += 1;
      if (status === MovieStatus.now_showing) {
        savedNowShowing.push({ ...existing, ...moviePayload });
      }
    } else {
      const id = crypto.randomUUID();
      const doc: MovieDoc = {
        id,
        ...moviePayload,
        createdAt: now,
      };
      await db.collection(COLLECTIONS.movies).doc(id).set(doc);
      importedCount += 1;
      if (status === MovieStatus.now_showing) {
        savedNowShowing.push(doc);
      }
    }

    titles.push(title);
  }

  // Optionally create non-overlapping upcoming showtimes for imported now_showing movies
  let showtimesCreated = 0;
  if (createShowtimes && savedNowShowing.length > 0) {
    const [studiosSnap, existingShowtimesSnap] = await Promise.all([
      db.collection(COLLECTIONS.studios).where('status', '==', EntityStatus.active).get(),
      db.collection(COLLECTIONS.showtimes).where('status', '==', ShowtimeStatus.active).get(),
    ]);

    const studios = snapToList<StudioDoc>(studiosSnap.docs);
    const existingShowtimes = snapToList<ShowtimeDoc>(existingShowtimesSnap.docs);

    const moviesWithShowtimes = new Set(
      existingShowtimes.filter((s) => s.startsAt >= now).map((s) => s.movieId)
    );

    const newMoviesNeedingShowtimes = savedNowShowing.filter(
      (m) => !moviesWithShowtimes.has(m.id)
    );

    if (studios.length > 0 && newMoviesNeedingShowtimes.length > 0) {
      const showtimesToCreate: ShowtimeDoc[] = [];
      const baseDay = new Date();
      baseDay.setHours(0, 0, 0, 0);

      // Schedule on days +3 and +4 at 14:00 and 19:00 so they don't overlap initial seeded days 0-2
      const candidateSlots = [
        { dayOffset: 3, hour: 14 },
        { dayOffset: 3, hour: 19 },
        { dayOffset: 4, hour: 15 },
        { dayOffset: 4, hour: 20 },
      ];

      for (let mIdx = 0; mIdx < newMoviesNeedingShowtimes.length; mIdx++) {
        const movie = newMoviesNeedingShowtimes[mIdx]!;
        const studio = studios[mIdx % studios.length]!;
        const isPremier = studio.name.includes('Premier');

        for (const slot of candidateSlots.slice(0, 2)) {
          const startsAt = new Date(baseDay);
          startsAt.setDate(baseDay.getDate() + slot.dayOffset);
          startsAt.setHours(slot.hour, 0, 0, 0);
          const endsAt = new Date(startsAt.getTime() + movie.durationMinutes * 60_000);

          const conflicts = [...existingShowtimes, ...showtimesToCreate].some(
            (s) =>
              s.studioId === studio.id &&
              s.status === ShowtimeStatus.active &&
              s.startsAt < endsAt &&
              s.endsAt > startsAt
          );
          if (conflicts) continue;

          showtimesToCreate.push({
            id: crypto.randomUUID(),
            movieId: movie.id,
            studioId: studio.id,
            startsAt,
            endsAt,
            basePrice: isPremier ? 65000 : 45000,
            status: ShowtimeStatus.active,
            createdAt: now,
            updatedAt: now,
          });
        }
      }

      for (const chunk of chunkArray(showtimesToCreate, 450)) {
        const batch = db.batch();
        for (const st of chunk) {
          batch.set(db.collection(COLLECTIONS.showtimes).doc(st.id), st);
        }
        await batch.commit();
      }
      showtimesCreated = showtimesToCreate.length;
    }
  }

  await recordAuditLog({
    actorId: options?.actorId ?? null,
    action: 'MOVIES_IMPORTED_TMDB_2026',
    entityType: 'movie',
    entityId: 'tmdb-2026',
    metadata: {
      importedCount,
      updatedCount,
      nowShowingCount,
      comingSoonCount,
      showtimesCreated,
    },
  });

  return {
    importedCount,
    updatedCount,
    nowShowingCount,
    comingSoonCount,
    showtimesCreated,
    titles,
  };
}
