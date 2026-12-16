'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Info } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { DEMO_MOVIES } from '@/lib/demoCatalog';
import { Movie } from '@/lib/types';
import { MaskedText } from '@/components/motion/MaskedText';
import { FilmSpineShelf } from '@/components/movies/FilmSpineShelf';

export default function MoviesPage() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  const loadMovies = useCallback(async () => {
    setLoading(true);
    setIsPreviewMode(false);
    try {
      const data = await apiFetch<{ items: Movie[] }>('/movies?limit=50');
      if (data?.items && data.items.length > 0) {
        setMovies(data.items);
      } else {
        setMovies([]);
      }
    } catch {
      setMovies(DEMO_MOVIES);
      setIsPreviewMode(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMovies();
  }, [loadMovies]);

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] text-[#F5F7FA] py-12 sm:py-16 px-4 sm:px-6 lg:px-10">
      <div className="max-w-[1440px] mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/15 pb-6 mb-10">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#E64B33] mb-2">
              KATALOG FILM · ARSIP SINEMA
            </p>
            <MaskedText
              as="h1"
              lines={['Filmography & Now Showing']}
              className="font-serif text-4xl sm:text-5xl lg:text-6xl text-white"
            />
          </div>

          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7AFBD]">
            ARAHKAN KURSOR KE SPINE UNTUK MEMBUKA POSTER
          </p>
        </div>

        {isPreviewMode && (
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border border-[#E5A93D]/40 bg-[#E5A93D]/10 px-4 py-3 text-xs text-[#F5F7FA]">
            <div className="flex items-center gap-2.5">
              <Info className="w-4 h-4 text-[#E5A93D] shrink-0" />
              <span>
                Mode Pratinjau aktif (server database belum terhubung — menampilkan katalog
                contoh).
              </span>
            </div>
            <button
              type="button"
              onClick={loadMovies}
              className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] px-3 py-1.5 border border-[#E5A93D]/60 hover:bg-[#E5A93D] hover:text-[#0D0D0D] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              MUAT ULANG API
            </button>
          </div>
        )}

        <FilmSpineShelf movies={movies} loading={loading} />
      </div>
    </div>
  );
}
