'use client';

import { FormEvent, useEffect, useState } from 'react';
import {
  Film,
  CalendarClock,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import {
  ShowtimeOccupancyItem,
  SimpleMovieOption,
  SimpleStudioOption,
} from '@/lib/adminReportTypes';
import { formatIDR, formatTimeWIB } from '@/lib/format';
import { MovieStatus } from '@/lib/types';

interface ScheduleRowDraft {
  studioId: string;
  startsAtLocal: string;
  basePrice: number;
}

interface MovieAndScheduleSectionProps {
  movies: SimpleMovieOption[];
  studios: SimpleStudioOption[];
  showtimes: ShowtimeOccupancyItem[];
  onCreated: () => Promise<void>;
}

const DEFAULT_POSTER =
  'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=800&q=80';
const DEFAULT_BANNER =
  'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1600&q=80';
const DEFAULT_TRAILER = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

export function MovieAndScheduleSection({
  movies,
  studios,
  showtimes,
  onCreated,
}: MovieAndScheduleSectionProps) {
  const [mode, setMode] = useState<'new_movie' | 'add_schedule'>('new_movie');

  // New Movie Form
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('Action, Drama');
  const [durationMinutes, setDurationMinutes] = useState(120);
  const [ageRating, setAgeRating] = useState('13+');
  const [releaseDate, setReleaseDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [director, setDirector] = useState('');
  const [cast, setCast] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [posterUrl, setPosterUrl] = useState(DEFAULT_POSTER);
  const [bannerUrl, setBannerUrl] = useState(DEFAULT_BANNER);
  const [trailerUrl, setTrailerUrl] = useState(DEFAULT_TRAILER);
  const [status, setStatus] = useState<MovieStatus>('now_showing');
  const [isPopular, setIsPopular] = useState(false);

  // Initial schedules attached to new movie
  const [schedules, setSchedules] = useState<ScheduleRowDraft[]>([]);

  // Quick Add Schedule for existing movie
  const [existingMovieId, setExistingMovieId] = useState('');
  const [existingStudioId, setExistingStudioId] = useState('');
  const [existingStartsAt, setExistingStartsAt] = useState('');
  const [existingPrice, setExistingPrice] = useState(50000);

  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (movies.length > 0 && !existingMovieId) {
      setExistingMovieId(movies[0].id);
    }
    if (studios.length > 0 && !existingStudioId) {
      setExistingStudioId(studios[0].id);
    }
    if (studios.length > 0 && schedules.length === 0) {
      setSchedules([
        {
          studioId: studios[0].id,
          startsAtLocal: '',
          basePrice: 50000,
        },
      ]);
    }
  }, [movies, studios, existingMovieId, existingStudioId, schedules.length]);

  const addScheduleRow = () => {
    setSchedules((prev) => [
      ...prev,
      {
        studioId: studios[0]?.id || '',
        startsAtLocal: '',
        basePrice: 50000,
      },
    ]);
  };

  const removeScheduleRow = (idx: number) => {
    setSchedules((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateScheduleRow = (
    idx: number,
    patch: Partial<ScheduleRowDraft>
  ) => {
    setSchedules((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row))
    );
  };

  const handleCreateMovieAndSchedules = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const validShowtimes = schedules
        .filter((s) => s.studioId && s.startsAtLocal)
        .map((s) => ({
          studioId: s.studioId,
          startsAt: new Date(s.startsAtLocal).toISOString(),
          basePrice: s.basePrice,
        }));

      const res = await apiFetch<{
        movie: { id: string; title: string };
        createdShowtimes: Array<{ id: string }>;
        failedShowtimes: Array<{ reason: string }>;
      }>('/admin/movies-with-showtimes', {
        method: 'POST',
        body: JSON.stringify({
          title,
          genre,
          durationMinutes,
          ageRating,
          releaseDate,
          director,
          cast,
          synopsis,
          posterUrl: posterUrl.trim() || DEFAULT_POSTER,
          bannerUrl: bannerUrl.trim() || DEFAULT_BANNER,
          trailerUrl: trailerUrl.trim() || DEFAULT_TRAILER,
          spineColor: '#E64B33',
          status,
          isPopular,
          showtimes: validShowtimes,
        }),
      });

      const warnPart =
        res.failedShowtimes.length > 0
          ? ` (${res.failedShowtimes.length} jadwal dilewati karena bentrok: ${res.failedShowtimes[0].reason})`
          : '';
      setSuccessMsg(
        `Film "${res.movie.title}" berhasil disimpan dengan ${res.createdShowtimes.length} jadwal penayangan.${warnPart}`
      );

      // Reset form
      setTitle('');
      setDirector('');
      setCast('');
      setSynopsis('');
      setSchedules(
        studios[0]
          ? [{ studioId: studios[0].id, startsAtLocal: '', basePrice: 50000 }]
          : []
      );
      await onCreated();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : 'Gagal menyimpan film dan jadwal tayang.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCreateExistingSchedule = async (e: FormEvent) => {
    e.preventDefault();
    if (!existingMovieId || !existingStudioId || !existingStartsAt) return;
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      await apiFetch('/admin/showtimes', {
        method: 'POST',
        body: JSON.stringify({
          movieId: existingMovieId,
          studioId: existingStudioId,
          startsAt: new Date(existingStartsAt).toISOString(),
          basePrice: existingPrice,
        }),
      });
      setExistingStartsAt('');
      setSuccessMsg('Jadwal penayangan baru berhasil ditambahkan.');
      await onCreated();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : 'Gagal menambahkan jadwal tayang.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Switch */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setMode('new_movie');
            setErrorMsg(null);
            setSuccessMsg(null);
          }}
          className={`inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.15em] px-4 py-2.5 border cursor-pointer transition-colors ${
            mode === 'new_movie'
              ? 'border-[#E64B33] bg-[#E64B33] text-white'
              : 'border-white/20 bg-[#161616] text-[#A7AFBD] hover:text-white'
          }`}
        >
          <Film className="w-4 h-4" />
          INPUT FILM BARU + JADWAL
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('add_schedule');
            setErrorMsg(null);
            setSuccessMsg(null);
          }}
          className={`inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.15em] px-4 py-2.5 border cursor-pointer transition-colors ${
            mode === 'add_schedule'
              ? 'border-[#E64B33] bg-[#E64B33] text-white'
              : 'border-white/20 bg-[#161616] text-[#A7AFBD] hover:text-white'
          }`}
        >
          <CalendarClock className="w-4 h-4" />
          TAMBAH JADWAL FILM TERSEDIA
        </button>
      </div>

      {successMsg && (
        <div
          role="status"
          className="flex items-start gap-2.5 border border-[#2EAD72]/60 bg-[#2EAD72]/10 px-4 py-3 text-sm text-[#DCFCE7]"
        >
          <CheckCircle2 className="w-4 h-4 text-[#2EAD72] shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2.5 border border-[#E05252] bg-[#E05252]/10 px-4 py-3 text-sm text-white"
        >
          <AlertCircle className="w-4 h-4 text-[#E05252] shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {mode === 'new_movie' ? (
        <form
          onSubmit={handleCreateMovieAndSchedules}
          className="border border-white/15 bg-[#161616] p-5 sm:p-6 space-y-6"
        >
          <div className="border-b border-white/10 pb-3">
            <h2 className="font-serif text-xl sm:text-2xl text-white">
              Input Film Baru &amp; Jadwal Penayangan Bioskop
            </h2>
            <p className="text-xs text-[#A7AFBD] mt-1">
              Tambahkan film yang akan ditayangkan beserta satu atau beberapa jadwal studio sekaligus.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                Judul Film *
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Sore: Istri dari Masa Depan"
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white focus:border-[#E64B33] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                Genre *
              </label>
              <input
                required
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="Drama, Sci-Fi"
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white focus:border-[#E64B33] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                Status Penayangan
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MovieStatus)}
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white focus:border-[#E64B33] focus:outline-none"
              >
                <option value="now_showing">Sedang Tayang (now_showing)</option>
                <option value="coming_soon">Segera Tayang (coming_soon)</option>
                <option value="archived">Diarsipkan (archived)</option>
              </select>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                Durasi (Menit) *
              </label>
              <input
                type="number"
                min={15}
                max={600}
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white focus:border-[#E64B33] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                Rating Usia *
              </label>
              <select
                value={ageRating}
                onChange={(e) => setAgeRating(e.target.value)}
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white focus:border-[#E64B33] focus:outline-none"
              >
                <option value="SU">SU (Semua Umur)</option>
                <option value="13+">13+</option>
                <option value="17+">17+</option>
                <option value="21+">21+</option>
              </select>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                Tanggal Rilis *
              </label>
              <input
                type="date"
                required
                value={releaseDate}
                onChange={(e) => setReleaseDate(e.target.value)}
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white focus:border-[#E64B33] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                Sutradara *
              </label>
              <input
                required
                value={director}
                onChange={(e) => setDirector(e.target.value)}
                placeholder="Nama sutradara"
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white focus:border-[#E64B33] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                Pemeran Utama *
              </label>
              <input
                required
                value={cast}
                onChange={(e) => setCast(e.target.value)}
                placeholder="Contoh: Dion Wiyoko, Sheila Dara"
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white focus:border-[#E64B33] focus:outline-none"
              />
            </div>
          </div>

          <div className="text-sm">
            <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
              Sinopsis * (min. 10 karakter)
            </label>
            <textarea
              rows={2}
              required
              minLength={10}
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              placeholder="Ringkasan cerita film yang akan tayang di bioskop..."
              className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white focus:border-[#E64B33] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                URL Poster
              </label>
              <input
                type="url"
                value={posterUrl}
                onChange={(e) => setPosterUrl(e.target.value)}
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-xs text-white focus:border-[#E64B33] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                URL Banner
              </label>
              <input
                type="url"
                value={bannerUrl}
                onChange={(e) => setBannerUrl(e.target.value)}
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-xs text-white focus:border-[#E64B33] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                URL Trailer
              </label>
              <input
                type="url"
                value={trailerUrl}
                onChange={(e) => setTrailerUrl(e.target.value)}
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-xs text-white focus:border-[#E64B33] focus:outline-none"
              />
            </div>
          </div>

          {/* Attached Screening Schedules */}
          <div className="border-t border-white/10 pt-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-mono text-xs uppercase tracking-[0.16em] text-[#E64B33]">
                  Jadwal Penayangan Bioskop (Opsional)
                </h3>
                <p className="text-xs text-[#A7AFBD]">
                  Isi waktu mulai pada baris di bawah untuk langsung menjadwalkan film di studio.
                </p>
              </div>
              <button
                type="button"
                onClick={addScheduleRow}
                className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] px-3 py-2 border border-white/25 hover:border-[#E64B33] text-white cursor-pointer self-start"
              >
                <Plus className="w-3.5 h-3.5" />
                TAMBAH SLOT JADWAL
              </button>
            </div>

            {schedules.map((row, idx) => (
              <div
                key={idx}
                className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-[#0D0D0D] border border-white/10 p-3 items-end"
              >
                <div className="sm:col-span-5">
                  <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                    Bioskop &amp; Studio
                  </label>
                  <select
                    value={row.studioId}
                    onChange={(e) =>
                      updateScheduleRow(idx, { studioId: e.target.value })
                    }
                    className="w-full bg-[#161616] border border-white/20 px-2.5 py-2 text-xs text-white"
                  >
                    {studios.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.cinema?.city || '-'} · {s.cinema?.name || '-'} — {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-4">
                  <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                    Tanggal &amp; Jam Tayang
                  </label>
                  <input
                    type="datetime-local"
                    value={row.startsAtLocal}
                    onChange={(e) =>
                      updateScheduleRow(idx, { startsAtLocal: e.target.value })
                    }
                    className="w-full bg-[#161616] border border-white/20 px-2.5 py-2 text-xs text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                    Harga (IDR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={row.basePrice}
                    onChange={(e) =>
                      updateScheduleRow(idx, { basePrice: Number(e.target.value) })
                    }
                    className="w-full bg-[#161616] border border-white/20 px-2.5 py-2 text-xs font-mono text-white"
                  />
                </div>

                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeScheduleRow(idx)}
                    aria-label="Hapus slot jadwal"
                    className="p-2 border border-white/15 hover:border-[#E05252] text-[#E05252] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-white/10">
            <label className="inline-flex items-center gap-2 text-xs text-[#A7AFBD] cursor-pointer">
              <input
                type="checkbox"
                checked={isPopular}
                onChange={(e) => setIsPopular(e.target.checked)}
                className="accent-[#E64B33]"
              />
              <span>Tandai sebagai film populer di beranda</span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 font-mono text-xs uppercase tracking-[0.16em] px-6 py-2.5 bg-[#E64B33] text-white hover:bg-[#F04438] disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              SIMPAN FILM &amp; JADWAL
            </button>
          </div>
        </form>
      ) : (
        <form
          onSubmit={handleCreateExistingSchedule}
          className="border border-white/15 bg-[#161616] p-5 sm:p-6 space-y-4"
        >
          <div className="border-b border-white/10 pb-3">
            <h2 className="font-serif text-xl sm:text-2xl text-white">
              Tambah Jadwal Tayang untuk Film Tersedia
            </h2>
            <p className="text-xs text-[#A7AFBD] mt-1">
              Pilih film dari katalog lalu jadwalkan di studio dan jam tayang yang diinginkan.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                Film
              </label>
              <select
                required
                value={existingMovieId}
                onChange={(e) => setExistingMovieId(e.target.value)}
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2.5 text-sm text-white"
              >
                {movies.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                Bioskop &amp; Studio
              </label>
              <select
                required
                value={existingStudioId}
                onChange={(e) => setExistingStudioId(e.target.value)}
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2.5 text-sm text-white"
              >
                {studios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.cinema?.city || '-'} · {s.cinema?.name || '-'} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                Tanggal &amp; Jam Mulai
              </label>
              <input
                type="datetime-local"
                required
                value={existingStartsAt}
                onChange={(e) => setExistingStartsAt(e.target.value)}
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                Harga Tiket (IDR)
              </label>
              <input
                type="number"
                min={0}
                step={1000}
                required
                value={existingPrice}
                onChange={(e) => setExistingPrice(Number(e.target.value))}
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2.5 text-sm font-mono text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] px-5 py-2.5 bg-[#E64B33] text-white hover:bg-[#F04438] disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            TAMBAH JADWAL TAYANG
          </button>
        </form>
      )}

      {/* Recent Scheduled Showtimes List */}
      <div className="border border-white/15 bg-[#161616] p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
          <h3 className="font-serif text-xl text-white">Jadwal Penayangan Terdaftar</h3>
          <span className="font-mono text-[10px] text-[#A7AFBD]">
            Menampilkan {Math.min(15, showtimes.length)} dari {showtimes.length} jadwal
          </span>
        </div>

        {showtimes.length === 0 ? (
          <p className="text-sm text-[#A7AFBD] py-4">Belum ada jadwal terdaftar.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7AFBD]">
                  <th className="py-2 pr-3">Film</th>
                  <th className="py-2 pr-3">Bioskop &amp; Studio</th>
                  <th className="py-2 pr-3">Waktu Tayang</th>
                  <th className="py-2 pr-3">Harga</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {showtimes.slice(0, 15).map((st) => (
                  <tr key={st.showtimeId}>
                    <td className="py-2.5 pr-3 text-white font-medium">{st.movieTitle}</td>
                    <td className="py-2.5 pr-3 text-[#A7AFBD]">
                      {st.cinemaName} · {st.studioName}
                    </td>
                    <td className="py-2.5 pr-3 font-mono">
                      <span className="text-white">
                        {new Date(st.startsAt).toLocaleDateString('id-ID')}
                      </span>{' '}
                      <span className="text-[#E64B33]">{formatTimeWIB(st.startsAt)}</span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-white">
                      {formatIDR(st.basePrice)}
                    </td>
                    <td className="py-2.5 text-right font-mono uppercase text-[10px]">
                      <span
                        className={`px-2 py-0.5 border ${
                          st.status === 'active'
                            ? 'border-[#2EAD72]/50 text-[#2EAD72]'
                            : 'border-white/20 text-[#A7AFBD]'
                        }`}
                      >
                        {st.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
