'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Search,
  LayoutGrid,
  Library,
  Film,
  Star,
} from 'lucide-react';
import { Movie } from '@/lib/types';
import { EditorialButton } from '@/components/motion/EditorialButton';

type FilterTab = 'all' | 'now_showing' | 'coming_soon' | 'popular';

interface FilmSpineShelfProps {
  movies: Movie[];
  loading?: boolean;
  compact?: boolean;
  activeFilter?: FilterTab;
  onFilterChange?: (filter: FilterTab) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

const FILTER_OPTIONS: { key: FilterTab; label: string }[] = [
  { key: 'all', label: 'SEMUA' },
  { key: 'now_showing', label: 'SEDANG TAYANG' },
  { key: 'coming_soon', label: 'SEGERA TAYANG' },
  { key: 'popular', label: 'POPULER' },
];

function PosterImageWithFallback({
  src,
  title,
  spineColor,
  className = '',
}: {
  src: string;
  title: string;
  spineColor: string | null;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center p-5 text-center border border-white/20 ${className}`}
        style={{ backgroundColor: spineColor || '#1E293B' }}
      >
        <Film className="w-8 h-8 text-white/70 mb-3" />
        <p className="font-serif text-xl text-white leading-snug">{title}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`Poster ${title}`}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}

export function FilmSpineShelf({
  movies,
  loading = false,
  compact = false,
  activeFilter: controlledFilter,
  onFilterChange,
  searchQuery: controlledSearch,
  onSearchChange,
}: FilmSpineShelfProps) {
  const prefersReducedMotion = useReducedMotion();

  const [internalFilter, setInternalFilter] = useState<FilterTab>('all');
  const [internalSearch, setInternalSearch] = useState('');
  const [viewMode, setViewMode] = useState<'shelf' | 'grid'>('shelf');
  const [activeIndex, setActiveIndex] = useState(0);

  const filter = controlledFilter ?? internalFilter;
  const setFilter = onFilterChange ?? setInternalFilter;
  const search = controlledSearch ?? internalSearch;
  const setSearch = onSearchChange ?? setInternalSearch;
  const deferredSearch = useDeferredValue(search);

  const filteredMovies = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return movies.filter((m) => {
      if (filter === 'now_showing' && m.status !== 'now_showing') return false;
      if (filter === 'coming_soon' && m.status !== 'coming_soon') return false;
      if (filter === 'popular' && !m.isPopular) return false;
      if (q.length > 0) {
        const matches =
          m.title.toLowerCase().includes(q) ||
          m.genre.toLowerCase().includes(q) ||
          m.director.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [movies, filter, deferredSearch]);

  const safeActiveIndex = activeIndex < filteredMovies.length ? activeIndex : 0;
  const activeMovie = filteredMovies[safeActiveIndex] ?? null;

  const handlePrev = () => {
    if (filteredMovies.length === 0) return;
    setActiveIndex((prev) => (prev - 1 + filteredMovies.length) % filteredMovies.length);
  };

  const handleNext = () => {
    if (filteredMovies.length === 0) return;
    setActiveIndex((prev) => (prev + 1) % filteredMovies.length);
  };

  return (
    <div
      className="w-full"
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') handlePrev();
        if (e.key === 'ArrowRight') handleNext();
      }}
    >
      {/* Top Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-10">
        <div
          role="tablist"
          aria-label="Filter status film"
          className="flex flex-wrap items-center border border-white/20 bg-[#141414] p-1 w-fit"
        >
          {FILTER_OPTIONS.map((opt) => {
            const selected = filter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setFilter(opt.key);
                  setActiveIndex(0);
                }}
                className={`font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.18em] px-3 sm:px-4 py-2 transition-colors cursor-pointer ${
                  selected
                    ? 'bg-[#E64B33] text-white'
                    : 'text-[#A7AFBD] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {!compact && (
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#A7AFBD] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setActiveIndex(0);
                }}
                placeholder="Cari judul film..."
                aria-label="Cari judul film"
                className="w-full bg-[#141414] border border-white/20 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#E64B33] focus:outline-none"
              />
            </div>

            <div className="hidden md:flex items-center border border-white/20 bg-[#141414] p-1">
              <button
                type="button"
                onClick={() => setViewMode('shelf')}
                aria-label="Tampilan Rak 3D"
                className={`inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] px-3 py-2 cursor-pointer ${
                  viewMode === 'shelf'
                    ? 'bg-white text-[#0D0D0D]'
                    : 'text-[#A7AFBD] hover:text-white'
                }`}
              >
                <Library className="w-3.5 h-3.5" />
                RAK 3D
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Tampilan Grid"
                className={`inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] px-3 py-2 cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-white text-[#0D0D0D]'
                    : 'text-[#A7AFBD] hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                GRID
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Loading Skeleton */}
      {loading && (
        <div className="flex items-center justify-center gap-3 h-[420px]">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[380px] w-16 sm:w-20 bg-white/10 animate-pulse border border-white/10"
            />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && filteredMovies.length === 0 && (
        <div className="border border-white/15 bg-[#141414] py-16 px-6 text-center">
          <Film className="w-8 h-8 text-[#E64B33] mx-auto mb-3" />
          <p className="font-serif text-2xl text-white">Film tidak ditemukan</p>
          <p className="mt-2 text-sm text-[#A7AFBD]">
            Coba ubah kata kunci pencarian atau pilih tab filter lainnya.
          </p>
          {(filter !== 'all' || search.length > 0) && (
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setSearch('');
              }}
              className="mt-5 font-mono text-xs uppercase tracking-[0.18em] px-4 py-2 border border-[#E64B33] text-[#E64B33] hover:bg-[#E64B33] hover:text-white transition-colors cursor-pointer"
            >
              RESET FILTER
            </button>
          )}
        </div>
      )}

      {/* DESKTOP 3D FILM SPINE SHELF (00:00 - 00:01 & 00:24 - 00:25 in reference video) */}
      {!loading && filteredMovies.length > 0 && viewMode === 'shelf' && (
        <>
          <div className="hidden md:block">
            <div className="relative py-8 flex items-center justify-center gap-2 lg:gap-2.5 overflow-visible min-h-[450px]">
              {filteredMovies.map((movie, idx) => {
                const isActive = idx === safeActiveIndex;
                const releaseYear = new Date(movie.releaseDate).getFullYear();

                return (
                  <motion.div
                    key={movie.id}
                    layout
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => setActiveIndex(idx)}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.01 }
                        : { type: 'spring', stiffness: 260, damping: 26 }
                    }
                    className={`relative shrink-0 cursor-pointer select-none overflow-hidden border ${
                      isActive
                        ? 'z-30 w-[250px] lg:w-[280px] h-[410px] border-white/40 shadow-[0_28px_60px_rgba(0,0,0,0.85)]'
                        : 'z-10 w-[56px] lg:w-[68px] h-[400px] border-white/15 opacity-90 hover:opacity-100'
                    }`}
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : isActive
                        ? { rotate: -3.5, scale: 1.04, y: -10 }
                        : { rotate: 0, scale: 1, y: 0 }
                    }
                    style={{
                      backgroundColor: movie.spineColor || '#1C1C22',
                    }}
                  >
                    {isActive ? (
                      <Link
                        href={`/movies/${movie.slug}`}
                        aria-label={`Buka detail ${movie.title}`}
                        className="block w-full h-full relative group"
                      >
                        <PosterImageWithFallback
                          src={movie.posterUrl}
                          title={movie.title}
                          spineColor={movie.spineColor}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-1.5">
                          <span className="bg-[#E64B33] text-white font-mono text-[10px] uppercase tracking-[0.16em] px-2 py-0.5">
                            {movie.status === 'now_showing' ? 'TAYANG' : 'SEGERA'}
                          </span>
                          <div className="flex items-center gap-1">
                            {typeof movie.rating === 'number' && movie.rating > 0 && (
                              <span className="inline-flex items-center gap-1 bg-black/80 border border-[#F59E0B]/50 text-[#FBBF24] font-mono text-[10px] px-2 py-0.5">
                                <Star className="w-2.5 h-2.5 fill-[#FBBF24]" />
                                {movie.rating.toFixed(1)}
                              </span>
                            )}
                            <span className="bg-black/75 border border-white/25 text-white font-mono text-[10px] px-2 py-0.5">
                              {movie.ageRating}
                            </span>
                          </div>
                        </div>
                        <div className="absolute bottom-3 left-3 right-3">
                          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#E64B33]">
                            KLIK UNTUK DETAIL &amp; JADWAL
                          </p>
                        </div>
                      </Link>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-between py-4 px-1 bg-gradient-to-r from-black/25 via-transparent to-black/35">
                        <span className="font-mono text-[9px] tracking-[0.2em] text-white/75">
                          {releaseYear}
                        </span>
                        <span
                          className="font-serif text-base lg:text-lg tracking-[0.06em] text-white uppercase whitespace-nowrap"
                          style={{
                            writingMode: 'vertical-rl',
                            transform: 'rotate(180deg)',
                          }}
                        >
                          {movie.title}
                        </span>
                        <span className="font-mono text-[9px] text-white/75 border border-white/25 px-1 py-0.5">
                          {movie.ageRating}
                        </span>
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>

            {/* Active Film Caption & Arrows (matches 00:00-00:01 bottom shelf caption) */}
            {activeMovie && (
              <div className="mt-4 pt-6 border-t border-white/10 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Film sebelumnya"
                  className="p-3 border border-white/20 text-[#A7AFBD] hover:border-[#E64B33] hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeMovie.id}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.25 }}
                    className="text-center max-w-xl mx-auto"
                  >
                    <h3 className="font-serif text-3xl lg:text-4xl text-white">
                      {activeMovie.title}
                    </h3>
                    <p className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-[#E64B33] flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                      <span>{activeMovie.genre} · {activeMovie.durationMinutes} MENIT · {activeMovie.ageRating}</span>
                      {typeof activeMovie.rating === 'number' && activeMovie.rating > 0 && (
                        <span className="inline-flex items-center gap-1 text-[#FBBF24]">
                          <Star className="w-3 h-3 fill-[#FBBF24]" />
                          {activeMovie.rating.toFixed(1)}/10
                        </span>
                      )}
                    </p>
                    <div className="mt-5 flex justify-center">
                      <EditorialButton
                        href={`/movies/${activeMovie.slug}`}
                        variant="dark"
                        withArrowCircle
                      >
                        LIHAT DETAIL &amp; JADWAL
                      </EditorialButton>
                    </div>
                  </motion.div>
                </AnimatePresence>

                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Film berikutnya"
                  className="p-3 border border-white/20 text-[#A7AFBD] hover:border-[#E64B33] hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* MOBILE SWIPE CAROUSEL (< md, zero horizontal overflow) */}
          <div className="md:hidden">
            <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4">
              {filteredMovies.map((movie) => (
                <Link
                  key={movie.id}
                  href={`/movies/${movie.slug}`}
                  className="snap-center shrink-0 w-[78%] max-w-[290px] border border-white/20 bg-[#141414] flex flex-col"
                >
                  <div className="relative aspect-[2/3] overflow-hidden">
                    <PosterImageWithFallback
                      src={movie.posterUrl}
                      title={movie.title}
                      spineColor={movie.spineColor}
                    />
                    <span className="absolute top-3 left-3 bg-[#E64B33] text-white font-mono text-[10px] uppercase tracking-[0.16em] px-2 py-0.5">
                      {movie.status === 'now_showing' ? 'TAYANG' : 'SEGERA'}
                    </span>
                    <div className="absolute top-3 right-3 flex items-center gap-1">
                      {typeof movie.rating === 'number' && movie.rating > 0 && (
                        <span className="inline-flex items-center gap-1 bg-black/80 border border-[#F59E0B]/50 text-[#FBBF24] font-mono text-[10px] px-2 py-0.5">
                          <Star className="w-2.5 h-2.5 fill-[#FBBF24]" />
                          {movie.rating.toFixed(1)}
                        </span>
                      )}
                      <span className="bg-black/80 border border-white/25 text-white font-mono text-[10px] px-2 py-0.5">
                        {movie.ageRating}
                      </span>
                    </div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-serif text-2xl text-white">{movie.title}</h3>
                      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#E64B33]">
                        {movie.genre} · {movie.durationMinutes}M
                      </p>
                    </div>
                    <span className="mt-4 inline-flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-white border-t border-white/15 pt-3">
                      LIHAT JADWAL <ArrowRight className="w-3.5 h-3.5 text-[#E64B33]" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </>
      )}

      {/* GRID VIEW MODE (Desktop alternate toggle) */}
      {!loading && filteredMovies.length > 0 && viewMode === 'grid' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filteredMovies.map((movie) => (
            <Link
              key={movie.id}
              href={`/movies/${movie.slug}`}
              className="group border border-white/15 bg-[#141414] hover:border-[#E64B33] transition-colors flex flex-col"
            >
              <div className="relative aspect-[2/3] overflow-hidden">
                <PosterImageWithFallback
                  src={movie.posterUrl}
                  title={movie.title}
                  spineColor={movie.spineColor}
                  className="group-hover:scale-105 transition-transform duration-500"
                />
                <span className="absolute top-3 left-3 bg-[#E64B33] text-white font-mono text-[10px] uppercase tracking-[0.16em] px-2 py-0.5">
                  {movie.status === 'now_showing' ? 'SEDANG TAYANG' : 'SEGERA TAYANG'}
                </span>
                <div className="absolute top-3 right-3 flex items-center gap-1">
                  {typeof movie.rating === 'number' && movie.rating > 0 && (
                    <span className="inline-flex items-center gap-1 bg-black/80 border border-[#F59E0B]/50 text-[#FBBF24] font-mono text-[10px] px-2 py-0.5">
                      <Star className="w-2.5 h-2.5 fill-[#FBBF24]" />
                      {movie.rating.toFixed(1)}
                    </span>
                  )}
                  <span className="bg-black/80 border border-white/25 text-white font-mono text-[10px] px-2 py-0.5">
                    {movie.ageRating}
                  </span>
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-serif text-2xl text-white group-hover:text-[#E64B33] transition-colors">
                    {movie.title}
                  </h3>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A7AFBD]">
                    {movie.genre} · {movie.durationMinutes} MENIT
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.18em] text-white border-t border-white/15 pt-3">
                  PILIH JADWAL <ArrowRight className="w-3.5 h-3.5 text-[#E64B33]" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
