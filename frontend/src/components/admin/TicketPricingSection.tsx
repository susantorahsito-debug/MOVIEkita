'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Tag, Save, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import {
  ShowtimeOccupancyItem,
  SimpleCinemaOption,
  SimpleMovieOption,
  SimpleStudioOption,
} from '@/lib/adminReportTypes';
import { formatIDR, formatTimeWIB } from '@/lib/format';

const VIP_SURCHARGE_IDR = 20000;

interface TicketPricingSectionProps {
  showtimes: ShowtimeOccupancyItem[];
  movies: SimpleMovieOption[];
  cinemas: SimpleCinemaOption[];
  studios: SimpleStudioOption[];
  onUpdated: () => Promise<void>;
}

export function TicketPricingSection({
  showtimes,
  movies,
  cinemas,
  studios,
  onUpdated,
}: TicketPricingSectionProps) {
  const [targetType, setTargetType] = useState<'all' | 'movie' | 'cinema' | 'studio'>('all');
  const [targetMovieId, setTargetMovieId] = useState('');
  const [targetCinemaId, setTargetCinemaId] = useState('');
  const [targetStudioId, setTargetStudioId] = useState('');
  const [bulkPrice, setBulkPrice] = useState(50000);
  const [onlyActive, setOnlyActive] = useState(true);
  const [bulkSaving, setBulkSaving] = useState(false);

  // Per-showtime inline price drafts
  const [priceDrafts, setPriceDrafts] = useState<Record<string, number>>({});
  const [savingRowId, setSavingRowId] = useState<string | null>(null);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const next: Record<string, number> = {};
    for (const st of showtimes) {
      next[st.showtimeId] = st.basePrice;
    }
    setPriceDrafts(next);
  }, [showtimes]);

  const handleBulkSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBulkSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const payload: {
        basePrice: number;
        onlyActive: boolean;
        movieId?: string;
        cinemaId?: string;
        studioId?: string;
      } = {
        basePrice: bulkPrice,
        onlyActive,
      };
      if (targetType === 'movie' && targetMovieId) payload.movieId = targetMovieId;
      if (targetType === 'cinema' && targetCinemaId) payload.cinemaId = targetCinemaId;
      if (targetType === 'studio' && targetStudioId) payload.studioId = targetStudioId;

      const res = await apiFetch<{ updatedCount: number; basePrice: number }>(
        '/admin/showtimes/bulk-price',
        {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }
      );

      setSuccessMsg(
        `Berhasil memperbarui harga tiket untuk ${res.updatedCount} jadwal tayang menjadi ${formatIDR(res.basePrice)}.`
      );
      await onUpdated();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Gagal memperbarui harga tiket massal.'
      );
    } finally {
      setBulkSaving(false);
    }
  };

  const handleSaveSinglePrice = async (showtimeId: string) => {
    const nextPrice = priceDrafts[showtimeId];
    if (nextPrice === undefined || nextPrice < 0) return;

    setSavingRowId(showtimeId);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await apiFetch(`/admin/showtimes/${showtimeId}`, {
        method: 'PATCH',
        body: JSON.stringify({ basePrice: nextPrice }),
      });
      setSuccessMsg(`Harga tiket berhasil diperbarui menjadi ${formatIDR(nextPrice)}.`);
      await onUpdated();
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Gagal memperbarui harga tiket.'
      );
    } finally {
      setSavingRowId(null);
    }
  };

  return (
    <div className="space-y-6">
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

      {/* Bulk Price Input Card */}
      <form
        onSubmit={handleBulkSubmit}
        className="border border-white/15 bg-[#161616] p-5 sm:p-6 space-y-5"
      >
        <div className="border-b border-white/10 pb-3">
          <h2 className="font-serif text-xl sm:text-2xl text-white flex items-center gap-2">
            <Tag className="w-5 h-5 text-[#E64B33]" />
            Input &amp; Update Harga Tiket Massal
          </h2>
          <p className="text-xs text-[#A7AFBD] mt-1">
            Atur harga dasar kursi Regular sekaligus untuk semua jadwal, film tertentu, bioskop, atau studio. Kursi VIP otomatis +{formatIDR(VIP_SURCHARGE_IDR)}.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7AFBD] mb-1.5">
              Target Penerapan
            </label>
            <select
              value={targetType}
              onChange={(e) =>
                setTargetType(e.target.value as 'all' | 'movie' | 'cinema' | 'studio')
              }
              className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2.5 text-sm text-white focus:border-[#E64B33] focus:outline-none"
            >
              <option value="all">Semua Jadwal</option>
              <option value="movie">Berdasarkan Film</option>
              <option value="cinema">Berdasarkan Bioskop</option>
              <option value="studio">Berdasarkan Studio</option>
            </select>
          </div>

          {targetType === 'movie' && (
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7AFBD] mb-1.5">
                Pilih Film
              </label>
              <select
                required
                value={targetMovieId}
                onChange={(e) => setTargetMovieId(e.target.value)}
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2.5 text-sm text-white focus:border-[#E64B33] focus:outline-none"
              >
                <option value="">-- Pilih Film --</option>
                {movies.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {targetType === 'cinema' && (
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7AFBD] mb-1.5">
                Pilih Bioskop
              </label>
              <select
                required
                value={targetCinemaId}
                onChange={(e) => setTargetCinemaId(e.target.value)}
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2.5 text-sm text-white focus:border-[#E64B33] focus:outline-none"
              >
                <option value="">-- Pilih Bioskop --</option>
                {cinemas.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.city} · {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {targetType === 'studio' && (
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7AFBD] mb-1.5">
                Pilih Studio
              </label>
              <select
                required
                value={targetStudioId}
                onChange={(e) => setTargetStudioId(e.target.value)}
                className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2.5 text-sm text-white focus:border-[#E64B33] focus:outline-none"
              >
                <option value="">-- Pilih Studio --</option>
                {studios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.cinema?.name || '-'} — {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7AFBD] mb-1.5">
              Harga Tiket Regular (IDR)
            </label>
            <input
              type="number"
              min={0}
              step={1000}
              required
              value={bulkPrice}
              onChange={(e) => setBulkPrice(Number(e.target.value))}
              className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2.5 text-sm font-mono text-white focus:border-[#E64B33] focus:outline-none"
            />
          </div>

          <div className="bg-[#0D0D0D] border border-white/10 px-3.5 py-2.5 flex flex-col justify-center">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7AFBD]">
              ESTIMASI HARGA KURSI
            </span>
            <p className="text-xs text-white mt-1 font-mono">
              Reg: <strong className="text-[#2EAD72]">{formatIDR(bulkPrice)}</strong> · VIP:{' '}
              <strong className="text-[#E5A93D]">{formatIDR(bulkPrice + VIP_SURCHARGE_IDR)}</strong>
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-[#A7AFBD] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyActive}
              onChange={(e) => setOnlyActive(e.target.checked)}
              className="accent-[#E64B33]"
            />
            <span>Hanya perbarui jadwal yang berstatus aktif</span>
          </label>

          <button
            type="submit"
            disabled={bulkSaving}
            className="inline-flex items-center justify-center gap-2 font-mono text-xs uppercase tracking-[0.16em] px-5 py-2.5 bg-[#E64B33] text-white hover:bg-[#F04438] disabled:opacity-50 cursor-pointer"
          >
            {bulkSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            TERAPKAN HARGA TIKET
          </button>
        </div>
      </form>

      {/* Inline Per-Showtime Price Editor */}
      <div className="border border-white/15 bg-[#161616] p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
          <div>
            <h2 className="font-serif text-xl text-white">
              Atur Harga per Jadwal Tayang
            </h2>
            <p className="text-xs text-[#A7AFBD]">
              Ubah harga tiket satuan untuk masing-masing sesi penayangan
            </p>
          </div>
          <span className="font-mono text-[10px] text-[#A7AFBD]">
            {showtimes.length} jadwal
          </span>
        </div>

        {showtimes.length === 0 ? (
          <p className="text-sm text-[#A7AFBD] py-6 text-center">
            Belum ada jadwal tayang. Tambahkan film dan jadwal terlebih dahulu.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7AFBD]">
                  <th className="py-2.5 pr-3">Film</th>
                  <th className="py-2.5 pr-3">Bioskop &amp; Studio</th>
                  <th className="py-2.5 pr-3">Jadwal</th>
                  <th className="py-2.5 pr-3">Harga Regular (IDR)</th>
                  <th className="py-2.5 pr-3">Harga VIP</th>
                  <th className="py-2.5 text-right">Simpan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {showtimes.slice(0, 30).map((st) => {
                  const draft = priceDrafts[st.showtimeId] ?? st.basePrice;
                  const changed = draft !== st.basePrice;
                  return (
                    <tr key={st.showtimeId} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-3 font-medium text-white">
                        {st.movieTitle}
                      </td>
                      <td className="py-3 pr-3 text-[#A7AFBD]">
                        <p className="text-white">{st.cinemaName}</p>
                        <p className="text-[11px]">
                          {st.city} · {st.studioName}
                        </p>
                      </td>
                      <td className="py-3 pr-3 font-mono">
                        <p className="text-white">
                          {new Date(st.startsAt).toLocaleDateString('id-ID')}
                        </p>
                        <p className="text-[#E64B33]">{formatTimeWIB(st.startsAt)}</p>
                      </td>
                      <td className="py-3 pr-3">
                        <input
                          type="number"
                          min={0}
                          step={1000}
                          value={draft}
                          onChange={(e) =>
                            setPriceDrafts((prev) => ({
                              ...prev,
                              [st.showtimeId]: Number(e.target.value),
                            }))
                          }
                          className="w-32 bg-[#0D0D0D] border border-white/20 px-2.5 py-1.5 font-mono text-white focus:border-[#E64B33] focus:outline-none"
                        />
                      </td>
                      <td className="py-3 pr-3 font-mono text-[#E5A93D]">
                        {formatIDR(draft + VIP_SURCHARGE_IDR)}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          disabled={!changed || savingRowId === st.showtimeId}
                          onClick={() => handleSaveSinglePrice(st.showtimeId)}
                          className={`inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] px-3 py-1.5 border cursor-pointer transition-colors ${
                            changed
                              ? 'border-[#E64B33] bg-[#E64B33] text-white hover:bg-[#F04438]'
                              : 'border-white/15 text-[#A7AFBD] opacity-50 cursor-not-allowed'
                          }`}
                        >
                          {savingRowId === st.showtimeId ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Save className="w-3 h-3" />
                          )}
                          SIMPAN
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
