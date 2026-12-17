'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  Play,
  X,
  Clock,
  Film,
  Calendar,
  AlertCircle,
  Star,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import {
  DEMO_MOVIES,
  generateDemoShowtimesForMovie,
} from '@/lib/demoCatalog';
import { formatDuration } from '@/lib/format';
import { Movie, Showtime } from '@/lib/types';
import { MaskedText } from '@/components/motion/MaskedText';
import { EditorialButton } from '@/components/motion/EditorialButton';
import { ShowtimeSelector } from '@/components/movies/ShowtimeSelector';

function extractYouTubeEmbedUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\./, '');
    let videoId: string | null = null;

    if (host === 'youtu.be') {
      videoId = parsed.pathname.slice(1).split('/')[0] || null;
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname === '/watch') {
        videoId = parsed.searchParams.get('v');
      } else if (parsed.pathname.startsWith('/embed/')) {
        videoId = parsed.pathname.split('/embed/')[1]?.split('/')[0] || null;
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/shorts/')[1]?.split('/')[0] || null;
      }
    }

    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`;
    }
    return null;
  } catch {
    return null;
  }
}

export default function MovieDetailPage() {
  const params = useParams<{ id: string }>();
  const idOrSlug = params?.id || '';
  const prefersReducedMotion = useReducedMotion();

  const [movie, setMovie] = useState<Movie | null>(null);
  const [loadingMovie, setLoadingMovie] = useState(true);
  const [movieError, setMovieError] = useState<string | null>(null);
  const [posterFailed, setPosterFailed] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);

  const [showtimes, setShowtimes] = useState<Showtime[]>([]);
  const [availableDates, setAvailableDates] = useState<string[]>([]);
  const [availableCities, setAvailableCities] = useState<string[]>([]);
  const [loadingShowtimes, setLoadingShowtimes] = useState(true);
  const [showtimeError, setShowtimeError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!idOrSlug) return;
    setLoadingMovie(true);
    setLoadingShowtimes(true);
    setMovieError(null);
    setShowtimeError(null);

    try {
      const [movieRes, stRes] = await Promise.all([
        apiFetch<{ movie: Movie }>(`/movies/${encodeURIComponent(idOrSlug)}`),
        apiFetch<{
          items: Showtime[];
          meta: { availableDates: string[]; availableCities: string[] };
        }>(`/showtimes?movieId=${encodeURIComponent(idOrSlug)}`),
      ]);
      setMovie(movieRes.movie);
      setShowtimes(stRes.items);
      setAvailableDates(stRes.meta.availableDates);
      setAvailableCities(stRes.meta.availableCities);
    } catch {
      const demoMovie = DEMO_MOVIES.find(
        (m) => m.id === idOrSlug || m.slug === idOrSlug
      );
      if (demoMovie) {
        setMovie(demoMovie);
        const demoSt = generateDemoShowtimesForMovie(demoMovie.slug);
        setShowtimes(demoSt.items);
        setAvailableDates(demoSt.availableDates);
        setAvailableCities(demoSt.availableCities);
      } else {
        setMovieError('Film tidak ditemukan.');
      }
    } finally {
      setLoadingMovie(false);
      setLoadingShowtimes(false);
    }
  }, [idOrSlug]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loadingMovie) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#ECECE8] py-12 px-4 sm:px-6 lg:px-10">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 animate-pulse">
          <div className="lg:col-span-6 space-y-5">
            <div className="h-8 w-44 bg-[#141414]/15" />
            <div className="h-16 w-3/4 bg-[#141414]/15" />
            <div className="h-40 w-full bg-[#141414]/15" />
          </div>
          <div className="lg:col-span-6 h-[520px] bg-[#141414]/15" />
        </div>
      </div>
    );
  }

  if (movieError || !movie) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#ECECE8] text-[#141414] flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full border border-[#141414]/20 bg-white p-8 text-center">
          <AlertCircle className="w-8 h-8 text-[#E64B33] mx-auto mb-3" />
          <h1 className="font-serif text-3xl">Film Tidak Ditemukan</h1>
          <p className="mt-2 text-sm text-[#555550]">
            {movieError || 'Film yang Anda cari tidak tersedia atau telah diarsipkan.'}
          </p>
          <div className="mt-6 flex justify-center">
            <EditorialButton href="/movies" variant="light">
              KEMBALI KE KATALOG
            </EditorialButton>
          </div>
        </div>
      </div>
    );
  }

  const releaseYear = new Date(movie.releaseDate).getFullYear();
  const trailerEmbedUrl = extractYouTubeEmbedUrl(movie.trailerUrl);

  return (
    <div className="bg-[#ECECE8] text-[#141414]">
      {/* Top Bar (00:02 - 00:04 in reference video) */}
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-8 pb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#141414]/15">
        <Link
          href="/movies"
          className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] px-4 py-2 border border-[#141414]/30 hover:bg-[#141414] hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          KEMBALI KE DAFTAR FILM
        </Link>

        <span
          className={`font-mono text-[11px] uppercase tracking-[0.18em] px-3 py-1.5 border ${
            movie.status === 'now_showing'
              ? 'border-[#E64B33] text-[#E64B33] bg-[#E64B33]/10'
              : 'border-[#141414]/30 text-[#141414]'
          }`}
        >
          {movie.status === 'now_showing' ? 'SEDANG TAYANG' : 'SEGERA TAYANG'}
        </span>
      </div>

      {/* Editorial Split-Screen Section */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left Column: Typography, Synopsis, Credits */}
          <div className="lg:col-span-6 space-y-7">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#E64B33] mb-3">
                {releaseYear} / {movie.genre.toUpperCase()} / {movie.ageRating}
              </p>
              <MaskedText
                as="h1"
                lines={[movie.title]}
                className="font-serif text-[clamp(2.5rem,5vw,4.5rem)] leading-[1.02] text-[#141414]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-6 border-y border-[#141414]/15 py-4 font-mono text-xs uppercase tracking-[0.14em] text-[#555550]">
              {typeof movie.rating === 'number' && movie.rating > 0 && (
                <span className="inline-flex items-center gap-1.5 text-[#141414] font-semibold">
                  <Star className="w-4 h-4 text-[#D97706] fill-[#F59E0B]" />
                  {movie.rating.toFixed(1)} / 10
                </span>
              )}
              <span className="inline-flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#E64B33]" />
                {formatDuration(movie.durationMinutes)}
              </span>
              <span className="inline-flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#E64B33]" />
                Rilis {new Date(movie.releaseDate).toLocaleDateString('id-ID')}
              </span>
            </div>

            <p className="text-base sm:text-lg text-[#2D2D2A] leading-relaxed">
              {movie.synopsis}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-[#141414]/15">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#E64B33] mb-1">
                  SUTRADARA
                </p>
                <p className="text-sm font-medium text-[#141414]">{movie.director}</p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#E64B33] mb-1">
                  PEMERAN UTAMA
                </p>
                <p className="text-sm text-[#2D2D2A]">{movie.cast}</p>
              </div>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-4">
              {movie.status === 'now_showing' && (
                <EditorialButton href="#showtimes" variant="light" withArrowCircle>
                  PILIH JADWAL &amp; KURSI
                </EditorialButton>
              )}

              <button
                type="button"
                onClick={() => setTrailerOpen(true)}
                className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] px-5 py-3.5 border border-[#E64B33] text-[#E64B33] hover:bg-[#E64B33] hover:text-white transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                TONTON TRAILER
              </button>
            </div>
          </div>

          {/* Right Column: Dramatic Poster */}
          <div className="lg:col-span-6">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
              className="relative aspect-[3/4] max-h-[680px] w-full overflow-hidden border border-[#141414]/20 bg-[#141414] shadow-2xl"
            >
              {posterFailed || !movie.posterUrl ? (
                <div
                  className="w-full h-full flex flex-col items-center justify-center p-10 text-center text-white"
                  style={{ backgroundColor: movie.spineColor || '#1C1C22' }}
                >
                  <Film className="w-12 h-12 text-white/70 mb-4" />
                  <p className="font-serif text-4xl">{movie.title}</p>
                </div>
              ) : (
                <img
                  src={movie.posterUrl}
                  alt={`Poster film ${movie.title}`}
                  onError={() => setPosterFailed(true)}
                  className="w-full h-full object-cover"
                />
              )}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Showtimes Selection Section */}
      <section
        id="showtimes"
        className="border-t border-[#141414]/15 bg-[#E4E4DF] py-14 sm:py-20 px-4 sm:px-6 lg:px-10"
      >
        <div className="max-w-[1440px] mx-auto">
          <div className="mb-10">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#E64B33] mb-2">
              JADWAL TAYANG BIOSKOP
            </p>
            <h2 className="font-serif text-3xl sm:text-4xl text-[#141414]">
              Pilih Kota, Tanggal &amp; Jam Tayang
            </h2>
          </div>

          <ShowtimeSelector
            showtimes={showtimes}
            availableDates={availableDates}
            availableCities={availableCities}
            loading={loadingShowtimes}
            error={showtimeError}
            onRetry={loadData}
          />
        </div>
      </section>

      {/* Trailer Modal */}
      {trailerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Trailer ${movie.title}`}
          onClick={() => setTrailerOpen(false)}
          className="fixed inset-0 z-[80] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl bg-[#0D0D0D] border border-white/20 text-white p-5 sm:p-7"
          >
            <div className="flex items-center justify-between border-b border-white/15 pb-4 mb-5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#E64B33]">
                  OFFICIAL TRAILER
                </p>
                <h3 className="font-serif text-2xl">{movie.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setTrailerOpen(false)}
                aria-label="Tutup trailer"
                className="p-2 border border-white/25 hover:border-[#E64B33] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {trailerEmbedUrl ? (
              <div className="space-y-3">
                <div className="aspect-video w-full bg-black border border-white/15 overflow-hidden">
                  <iframe
                    src={trailerEmbedUrl}
                    title={`Trailer ${movie.title}`}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono text-[#A7AFBD]">
                  <span>DIPUTAR LANGSUNG DI MOVIEKITA</span>
                  <a
                    href={movie.trailerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#E64B33] hover:underline uppercase tracking-[0.14em]"
                  >
                    Buka di YouTube ↗
                  </a>
                </div>
              </div>
            ) : (
              <div className="aspect-video bg-[#161616] border border-white/10 flex flex-col items-center justify-center p-6 text-center">
                <Film className="w-10 h-10 text-[#E64B33] mb-3" />
                <p className="font-serif text-xl mb-2">{movie.title} — Trailer</p>
                <p className="text-xs text-[#A7AFBD] mb-5 max-w-md">
                  Video embed belum tersedia untuk film ini. Anda dapat mencarinya di YouTube.
                </p>
                <a
                  href={movie.trailerUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-xs uppercase tracking-[0.18em] px-5 py-3 bg-[#E64B33] text-white hover:bg-[#F04438] transition-colors"
                >
                  CARI TRAILER DI YOUTUBE
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
