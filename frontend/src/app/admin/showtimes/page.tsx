'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, Power, AlertCircle, Loader2 } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { formatIDR, formatTimeWIB } from '@/lib/format';
import { AdminShell } from '@/components/layout/AdminShell';

interface AdminShowtime {
  id: string;
  startsAt: string;
  endsAt: string;
  basePrice: number;
  status: 'active' | 'inactive' | 'cancelled';
  movie: { id: string; title: string; durationMinutes: number };
  studio: {
    id: string;
    name: string;
    cinema: { id: string; name: string; city: string };
  };
  _count: { bookings: number };
}

interface SimpleMovie {
  id: string;
  title: string;
  status: string;
}

interface SimpleStudio {
  id: string;
  name: string;
  cinema: { id: string; name: string; city: string };
}

export default function AdminShowtimesPage() {
  const [showtimes, setShowtimes] = useState<AdminShowtime[]>([]);
  const [movies, setMovies] = useState<SimpleMovie[]>([]);
  const [studios, setStudios] = useState<SimpleStudio[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create showtime form
  const [movieId, setMovieId] = useState('');
  const [studioId, setStudioId] = useState('');
  const [startsAtLocal, setStartsAtLocal] = useState('');
  const [basePrice, setBasePrice] = useState(50000);
  const [creating, setCreating] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [stRes, mvRes, sdRes] = await Promise.all([
        apiFetch<{ items: AdminShowtime[] }>('/admin/showtimes?limit=50'),
        apiFetch<{ items: SimpleMovie[] }>('/admin/movies?limit=50'),
        apiFetch<{ items: SimpleStudio[] }>('/admin/studios'),
      ]);
      setShowtimes(stRes.items);
      setMovies(mvRes.items);
      setStudios(sdRes.items);
      if (mvRes.items.length > 0 && !movieId) setMovieId(mvRes.items[0].id);
      if (sdRes.items.length > 0 && !studioId) setStudioId(sdRes.items[0].id);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Gagal memuat jadwal tayang.'
      );
    } finally {
      setLoading(false);
    }
  }, [movieId, studioId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!movieId || !studioId || !startsAtLocal) return;
    setCreating(true);
    setErrorMsg(null);
    try {
      const isoDate = new Date(startsAtLocal).toISOString();
      await apiFetch('/admin/showtimes', {
        method: 'POST',
        body: JSON.stringify({
          movieId,
          studioId,
          startsAt: isoDate,
          basePrice,
        }),
      });
      setStartsAtLocal('');
      await loadAll();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Gagal menambah jadwal tayang.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (st: AdminShowtime) => {
    const nextStatus = st.status === 'active' ? 'inactive' : 'active';
    setErrorMsg(null);
    try {
      await apiFetch(`/admin/showtimes/${st.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadAll();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Gagal memperbarui jadwal.'
      );
    }
  };

  const handleDelete = async (st: AdminShowtime) => {
    if (!window.confirm(`Hapus jadwal "${st.movie.title}"?`)) return;
    setErrorMsg(null);
    try {
      await apiFetch(`/admin/showtimes/${st.id}`, { method: 'DELETE' });
      await loadAll();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Gagal menghapus jadwal.'
      );
    }
  };

  return (
    <AdminShell title="Manajemen Jadwal" subtitle="PENJADWALAN SESI & HARGA">
      {errorMsg && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2.5 border border-[#E05252] bg-[#E05252]/10 px-4 py-3 text-sm"
        >
          <AlertCircle className="w-4 h-4 text-[#E05252] shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Create Form */}
      <form
        onSubmit={handleCreate}
        className="border border-white/15 bg-[#161616] p-6 mb-8 space-y-4"
      >
        <h2 className="font-serif text-2xl text-white">Buat Jadwal Tayang Baru</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
              Film
            </label>
            <select
              required
              value={movieId}
              onChange={(e) => setMovieId(e.target.value)}
              className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-sm text-white"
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
              value={studioId}
              onChange={(e) => setStudioId(e.target.value)}
              className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-sm text-white"
            >
              {studios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.cinema.city} · {s.cinema.name} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
              Waktu Mulai
            </label>
            <input
              type="datetime-local"
              required
              value={startsAtLocal}
              onChange={(e) => setStartsAtLocal(e.target.value)}
              className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
              Harga Dasar (IDR)
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              required
              value={basePrice}
              onChange={(e) => setBasePrice(Number(e.target.value))}
              className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] px-5 py-2.5 bg-[#E64B33] text-white hover:bg-[#F04438] cursor-pointer disabled:opacity-50"
        >
          {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
          TAMBAH JADWAL
        </button>
      </form>

      {/* Showtimes Table */}
      {loading ? (
        <div className="h-64 bg-white/10 animate-pulse" />
      ) : (
        <div className="overflow-x-auto border border-white/15 bg-[#161616]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/15 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A7AFBD] bg-[#121214]">
                <th className="p-3.5">Film</th>
                <th className="p-3.5">Bioskop &amp; Studio</th>
                <th className="p-3.5">Waktu Tayang</th>
                <th className="p-3.5">Harga</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Booking</th>
                <th className="p-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {showtimes.map((st) => (
                <tr key={st.id} className="hover:bg-white/[0.02]">
                  <td className="p-3.5 font-serif text-base text-white">
                    {st.movie.title}
                  </td>
                  <td className="p-3.5 text-[#A7AFBD]">
                    <p className="text-white">{st.studio.cinema.name}</p>
                    <p>
                      {st.studio.cinema.city} · {st.studio.name}
                    </p>
                  </td>
                  <td className="p-3.5 font-mono">
                    <p className="text-white">
                      {new Date(st.startsAt).toLocaleDateString('id-ID')}
                    </p>
                    <p className="text-[#E64B33]">{formatTimeWIB(st.startsAt)}</p>
                  </td>
                  <td className="p-3.5 font-mono text-white">
                    {formatIDR(st.basePrice)}
                  </td>
                  <td className="p-3.5 font-mono uppercase text-[10px]">
                    {st.status}
                  </td>
                  <td className="p-3.5 font-mono">{st._count.bookings}</td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(st)}
                        title="Aktif/Nonaktifkan Jadwal"
                        className="p-2 border border-white/20 hover:border-[#E5A93D] cursor-pointer"
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(st)}
                        title="Hapus Jadwal"
                        className="p-2 border border-white/20 hover:border-[#E05252] text-[#E05252] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
