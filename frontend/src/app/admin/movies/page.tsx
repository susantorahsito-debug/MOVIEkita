'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Archive,
  X,
  AlertCircle,
  Loader2,
  Download,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { Movie, MovieStatus } from '@/lib/types';
import { AdminShell } from '@/components/layout/AdminShell';

interface AdminMovie extends Movie {
  _count?: { showtimes: number };
}

const emptyForm = {
  title: '',
  synopsis: '',
  genre: 'Drama',
  durationMinutes: 120,
  ageRating: '13+',
  director: '',
  cast: '',
  posterUrl: 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=800&q=80',
  bannerUrl: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1600&q=80',
  spineColor: '#E64B33',
  trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  releaseDate: '2026-12-16',
  status: 'now_showing' as MovieStatus,
  isPopular: false,
};

export default function AdminMoviesPage() {
  const [movies, setMovies] = useState<AdminMovie[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [importingTmdb, setImportingTmdb] = useState(false);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  const loadMovies = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      const res = await apiFetch<{ items: AdminMovie[] }>(
        `/admin/movies?${params.toString()}`
      );
      setMovies(res.items);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Gagal memuat daftar film.'
      );
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter]);

  useEffect(() => {
    loadMovies();
  }, [loadMovies]);

  const handleImportTmdb = async () => {
    setImportingTmdb(true);
    setErrorMsg(null);
    setImportSuccess(null);
    try {
      const res = await apiFetch<{
        importedCount: number;
        updatedCount: number;
        nowShowingCount?: number;
        comingSoonCount?: number;
        showtimesCreated: number;
      }>('/admin/movies/import-tmdb', {
        method: 'POST',
        body: JSON.stringify({ limit: 12 }),
      });
      setImportSuccess(
        `Berhasil import dari TMDB: ${res.importedCount} film baru, ${res.updatedCount} diperbarui (${res.nowShowingCount ?? 0} sedang tayang, ${res.comingSoonCount ?? 0} segera tayang), ${res.showtimesCreated} jadwal tayang ditambahkan.`
      );
      await loadMovies();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : 'Gagal mengimpor film 2026 dari TMDB.'
      );
    } finally {
      setImportingTmdb(false);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (m: AdminMovie) => {
    setEditingId(m.id);
    setForm({
      title: m.title,
      synopsis: m.synopsis,
      genre: m.genre,
      durationMinutes: m.durationMinutes,
      ageRating: m.ageRating,
      director: m.director,
      cast: m.cast,
      posterUrl: m.posterUrl,
      bannerUrl: m.bannerUrl,
      spineColor: m.spineColor || '#E64B33',
      trailerUrl: m.trailerUrl,
      releaseDate: m.releaseDate.slice(0, 10),
      status: m.status,
      isPopular: m.isPopular,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);

    try {
      if (editingId) {
        await apiFetch(`/admin/movies/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(form),
        });
      } else {
        await apiFetch('/admin/movies', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setModalOpen(false);
      await loadMovies();
    } catch (err) {
      setFormError(
        err instanceof ApiClientError ? err.message : 'Gagal menyimpan data film.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleArchive = async (m: AdminMovie) => {
    const nextStatus = m.status === 'archived' ? 'now_showing' : 'archived';
    try {
      await apiFetch(`/admin/movies/${m.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadMovies();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Gagal mengubah status.');
    }
  };

  const handleDelete = async (m: AdminMovie) => {
    if (!window.confirm(`Hapus permanen film "${m.title}"?`)) return;
    setErrorMsg(null);
    try {
      await apiFetch(`/admin/movies/${m.id}`, { method: 'DELETE' });
      await loadMovies();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Gagal menghapus film.');
    }
  };

  return (
    <AdminShell
      title="Manajemen Film"
      subtitle="CRUD KATALOG FILM"
      actions={
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleImportTmdb}
            disabled={importingTmdb}
            className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] px-4 py-2.5 border border-white/25 bg-[#161616] text-white hover:border-[#E64B33] disabled:opacity-50 cursor-pointer"
          >
            {importingTmdb ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4 text-[#E64B33]" />
            )}
            {importingTmdb ? 'MENGIMPOR 2026...' : 'IMPORT FILM 2026 (TMDB)'}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] px-4 py-2.5 bg-[#E64B33] text-white hover:bg-[#F04438] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            TAMBAH FILM
          </button>
        </div>
      }
    >
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#A7AFBD] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari judul, genre, atau sutradara..."
            className="w-full bg-[#161616] border border-white/20 pl-10 pr-4 py-2.5 text-sm text-white focus:border-[#E64B33] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-[#161616] border border-white/20 px-4 py-2.5 text-sm text-white focus:border-[#E64B33] focus:outline-none"
        >
          <option value="all">Semua Status</option>
          <option value="now_showing">Sedang Tayang</option>
          <option value="coming_soon">Segera Tayang</option>
          <option value="archived">Diarsipkan</option>
        </select>
      </div>

      {importSuccess && (
        <div
          role="status"
          className="mb-6 flex items-start gap-2.5 border border-[#22C55E]/50 bg-[#22C55E]/10 px-4 py-3 text-sm text-[#DCFCE7]"
        >
          <span>{importSuccess}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2.5 border border-[#E05252] bg-[#E05252]/10 px-4 py-3 text-sm"
        >
          <AlertCircle className="w-4 h-4 text-[#E05252] shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="h-64 bg-white/10 animate-pulse" />
      ) : movies.length === 0 ? (
        <div className="border border-white/15 bg-[#161616] p-10 text-center text-sm text-[#A7AFBD]">
          Belum ada data film yang sesuai.
        </div>
      ) : (
        <div className="overflow-x-auto border border-white/15 bg-[#161616]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/15 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A7AFBD] bg-[#121214]">
                <th className="p-3.5">Film</th>
                <th className="p-3.5">Genre &amp; Durasi</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Jadwal</th>
                <th className="p-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {movies.map((m) => (
                <tr key={m.id} className="hover:bg-white/[0.02]">
                  <td className="p-3.5">
                    <div className="flex items-center gap-3">
                      <img
                        src={m.posterUrl}
                        alt={m.title}
                        className="w-10 h-14 object-cover border border-white/15 bg-[#0D0D0D] shrink-0"
                      />
                      <div>
                        <p className="font-serif text-base text-white">{m.title}</p>
                        <p className="text-[11px] text-[#A7AFBD]">
                          {m.director}
                          {typeof m.rating === 'number' && m.rating > 0 ? (
                            <span className="ml-2 font-mono text-[#FBBF24]">
                              ★ {m.rating.toFixed(1)}/10
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3.5 text-[#A7AFBD]">
                    <p className="text-white">{m.genre}</p>
                    <p>
                      {m.durationMinutes} m · {m.ageRating}
                    </p>
                  </td>
                  <td className="p-3.5">
                    <span className="font-mono text-[10px] uppercase px-2 py-0.5 border border-white/20">
                      {m.status}
                    </span>
                  </td>
                  <td className="p-3.5 font-mono">{m._count?.showtimes ?? 0} sesi</td>
                  <td className="p-3.5 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        aria-label={`Edit ${m.title}`}
                        className="p-2 border border-white/20 hover:border-[#E64B33] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleArchive(m)}
                        aria-label={`Arsipkan ${m.title}`}
                        className="p-2 border border-white/20 hover:border-[#E5A93D] cursor-pointer"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(m)}
                        aria-label={`Hapus ${m.title}`}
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

      {/* Modal Create/Edit */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="w-full max-w-2xl bg-[#161616] border border-white/20 p-6 sm:p-8 my-8">
            <div className="flex items-center justify-between border-b border-white/15 pb-4 mb-6">
              <h2 className="font-serif text-2xl text-white">
                {editingId ? 'Edit Data Film' : 'Tambah Film Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 border border-white/20 hover:border-[#E64B33] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 border border-[#E05252] bg-[#E05252]/10 px-4 py-2.5 text-xs text-white">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                    Judul Film
                  </label>
                  <input
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                    Genre
                  </label>
                  <input
                    required
                    value={form.genre}
                    onChange={(e) => setForm({ ...form, genre: e.target.value })}
                    className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                    Durasi (menit)
                  </label>
                  <input
                    type="number"
                    min={15}
                    required
                    value={form.durationMinutes}
                    onChange={(e) =>
                      setForm({ ...form, durationMinutes: Number(e.target.value) })
                    }
                    className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                    Rating Usia
                  </label>
                  <input
                    required
                    value={form.ageRating}
                    onChange={(e) => setForm({ ...form, ageRating: e.target.value })}
                    className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                    Tanggal Rilis
                  </label>
                  <input
                    type="date"
                    required
                    value={form.releaseDate}
                    onChange={(e) => setForm({ ...form, releaseDate: e.target.value })}
                    className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                    Sutradara
                  </label>
                  <input
                    required
                    value={form.director}
                    onChange={(e) => setForm({ ...form, director: e.target.value })}
                    className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                    Pemeran
                  </label>
                  <input
                    required
                    value={form.cast}
                    onChange={(e) => setForm({ ...form, cast: e.target.value })}
                    className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                  Sinopsis
                </label>
                <textarea
                  rows={3}
                  required
                  value={form.synopsis}
                  onChange={(e) => setForm({ ...form, synopsis: e.target.value })}
                  className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                    Poster URL
                  </label>
                  <input
                    type="url"
                    required
                    value={form.posterUrl}
                    onChange={(e) => setForm({ ...form, posterUrl: e.target.value })}
                    className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                    Trailer URL
                  </label>
                  <input
                    type="url"
                    required
                    value={form.trailerUrl}
                    onChange={(e) => setForm({ ...form, trailerUrl: e.target.value })}
                    className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as MovieStatus })
                    }
                    className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white"
                  >
                    <option value="now_showing">now_showing</option>
                    <option value="coming_soon">coming_soon</option>
                    <option value="archived">archived</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
                    Warna Spine
                  </label>
                  <input
                    type="color"
                    value={form.spineColor}
                    onChange={(e) => setForm({ ...form, spineColor: e.target.value })}
                    className="w-full h-10 bg-[#0D0D0D] border border-white/20 p-1 cursor-pointer"
                  />
                </div>
                <label className="flex items-center gap-2 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isPopular}
                    onChange={(e) => setForm({ ...form, isPopular: e.target.checked })}
                    className="accent-[#E64B33]"
                  />
                  <span className="text-xs text-white">Tandai Film Populer</span>
                </label>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-white/15">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="font-mono text-xs uppercase tracking-[0.16em] px-4 py-2.5 border border-white/25 cursor-pointer"
                >
                  BATAL
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] px-5 py-2.5 bg-[#E64B33] text-white hover:bg-[#F04438] cursor-pointer disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  SIMPAN FILM
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
