'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Building2,
  Armchair,
  AlertCircle,
  Loader2,
  Power,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { AdminShell } from '@/components/layout/AdminShell';

interface AdminStudio {
  id: string;
  cinemaId: string;
  name: string;
  capacity: number;
  status: 'active' | 'inactive';
  _count?: { seats: number; showtimes: number };
}

interface AdminCinema {
  id: string;
  name: string;
  city: string;
  address: string;
  status: 'active' | 'inactive';
  studios: AdminStudio[];
}

interface AdminSeat {
  id: string;
  rowLabel: string;
  seatNumber: number;
  seatType: 'regular' | 'vip';
  isActive: boolean;
}

export default function AdminCinemasPage() {
  const [cinemas, setCinemas] = useState<AdminCinema[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New cinema form
  const [cinemaName, setCinemaName] = useState('');
  const [cinemaCity, setCinemaCity] = useState('');
  const [cinemaAddress, setCinemaAddress] = useState('');
  const [savingCinema, setSavingCinema] = useState(false);

  // New studio form
  const [selectedCinemaId, setSelectedCinemaId] = useState('');
  const [studioName, setStudioName] = useState('');
  const [studioCapacity, setStudioCapacity] = useState(60);
  const [savingStudio, setSavingStudio] = useState(false);

  // Seat inspector & generator
  const [inspectStudioId, setInspectStudioId] = useState('');
  const [seats, setSeats] = useState<AdminSeat[]>([]);
  const [rowsInput, setRowsInput] = useState('A,B,C,D,E,F');
  const [seatsPerRow, setSeatsPerRow] = useState(10);
  const [vipRowsInput, setVipRowsInput] = useState('E,F');
  const [generatingSeats, setGeneratingSeats] = useState(false);

  const loadCinemas = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ items: AdminCinema[] }>('/admin/cinemas');
      setCinemas(res.items);
      if (res.items.length > 0 && !selectedCinemaId) {
        setSelectedCinemaId(res.items[0].id);
        if (res.items[0].studios.length > 0 && !inspectStudioId) {
          setInspectStudioId(res.items[0].studios[0].id);
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Gagal memuat data bioskop.'
      );
    } finally {
      setLoading(false);
    }
  }, [selectedCinemaId, inspectStudioId]);

  const loadSeats = useCallback(async (studioId: string) => {
    if (!studioId) {
      setSeats([]);
      return;
    }
    try {
      const res = await apiFetch<{ items: AdminSeat[] }>(
        `/admin/seats?studioId=${encodeURIComponent(studioId)}`
      );
      setSeats(res.items);
    } catch {
      setSeats([]);
    }
  }, []);

  useEffect(() => {
    loadCinemas();
  }, [loadCinemas]);

  useEffect(() => {
    if (inspectStudioId) {
      loadSeats(inspectStudioId);
    }
  }, [inspectStudioId, loadSeats]);

  const handleCreateCinema = async (e: FormEvent) => {
    e.preventDefault();
    setSavingCinema(true);
    setErrorMsg(null);
    try {
      await apiFetch('/admin/cinemas', {
        method: 'POST',
        body: JSON.stringify({
          name: cinemaName,
          city: cinemaCity,
          address: cinemaAddress,
        }),
      });
      setCinemaName('');
      setCinemaCity('');
      setCinemaAddress('');
      await loadCinemas();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Gagal menambah bioskop.');
    } finally {
      setSavingCinema(false);
    }
  };

  const handleToggleCinemaStatus = async (c: AdminCinema) => {
    try {
      await apiFetch(`/admin/cinemas/${c.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: c.status === 'active' ? 'inactive' : 'active',
        }),
      });
      await loadCinemas();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Gagal memperbarui status.');
    }
  };

  const handleCreateStudio = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCinemaId) return;
    setSavingStudio(true);
    setErrorMsg(null);
    try {
      await apiFetch('/admin/studios', {
        method: 'POST',
        body: JSON.stringify({
          cinemaId: selectedCinemaId,
          name: studioName,
          capacity: studioCapacity,
        }),
      });
      setStudioName('');
      await loadCinemas();
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Gagal menambah studio.');
    } finally {
      setSavingStudio(false);
    }
  };

  const handleBulkSeats = async (e: FormEvent) => {
    e.preventDefault();
    if (!inspectStudioId) return;
    setGeneratingSeats(true);
    setErrorMsg(null);
    try {
      const rows = rowsInput
        .split(',')
        .map((r) => r.trim().toUpperCase())
        .filter(Boolean);
      const vipRows = vipRowsInput
        .split(',')
        .map((r) => r.trim().toUpperCase())
        .filter(Boolean);

      await apiFetch('/admin/seats/bulk', {
        method: 'POST',
        body: JSON.stringify({
          studioId: inspectStudioId,
          rows,
          seatsPerRow,
          vipRows,
        }),
      });
      await Promise.all([loadSeats(inspectStudioId), loadCinemas()]);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Gagal generate kursi.');
    } finally {
      setGeneratingSeats(false);
    }
  };

  const handleToggleSeatActive = async (seat: AdminSeat) => {
    try {
      await apiFetch(`/admin/seats/${seat.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !seat.isActive }),
      });
      await loadSeats(inspectStudioId);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Gagal mengubah kursi.');
    }
  };

  const allStudios = cinemas.flatMap((c) =>
    c.studios.map((s) => ({ ...s, cinemaName: c.name }))
  );

  return (
    <AdminShell
      title="Bioskop, Studio & Kursi"
      subtitle="MASTER DATA LOKASI TEATER"
    >
      {errorMsg && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-2.5 border border-[#E05252] bg-[#E05252]/10 px-4 py-3 text-sm"
        >
          <AlertCircle className="w-4 h-4 text-[#E05252] shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
        {/* Create Cinema Form */}
        <form
          onSubmit={handleCreateCinema}
          className="border border-white/15 bg-[#161616] p-6 space-y-4"
        >
          <h2 className="font-serif text-2xl text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#E64B33]" />
            Tambah Bioskop Baru
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              placeholder="Nama Bioskop"
              value={cinemaName}
              onChange={(e) => setCinemaName(e.target.value)}
              className="bg-[#0D0D0D] border border-white/20 px-3 py-2 text-sm text-white"
            />
            <input
              required
              placeholder="Kota (mis. Jakarta)"
              value={cinemaCity}
              onChange={(e) => setCinemaCity(e.target.value)}
              className="bg-[#0D0D0D] border border-white/20 px-3 py-2 text-sm text-white"
            />
          </div>
          <input
            required
            placeholder="Alamat Lengkap"
            value={cinemaAddress}
            onChange={(e) => setCinemaAddress(e.target.value)}
            className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-sm text-white"
          />
          <button
            type="submit"
            disabled={savingCinema}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] px-4 py-2.5 bg-[#E64B33] text-white hover:bg-[#F04438] cursor-pointer disabled:opacity-50"
          >
            {savingCinema ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            SIMPAN BIOSKOP
          </button>
        </form>

        {/* Create Studio Form */}
        <form
          onSubmit={handleCreateStudio}
          className="border border-white/15 bg-[#161616] p-6 space-y-4"
        >
          <h2 className="font-serif text-2xl text-white flex items-center gap-2">
            <Armchair className="w-5 h-5 text-[#E64B33]" />
            Tambah Studio Baru
          </h2>
          <select
            required
            value={selectedCinemaId}
            onChange={(e) => setSelectedCinemaId(e.target.value)}
            className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-sm text-white"
          >
            <option value="">Pilih Bioskop</option>
            {cinemas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.city} — {c.name}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              placeholder="Nama Studio (mis. Studio 3)"
              value={studioName}
              onChange={(e) => setStudioName(e.target.value)}
              className="bg-[#0D0D0D] border border-white/20 px-3 py-2 text-sm text-white"
            />
            <input
              type="number"
              min={1}
              required
              placeholder="Kapasitas"
              value={studioCapacity}
              onChange={(e) => setStudioCapacity(Number(e.target.value))}
              className="bg-[#0D0D0D] border border-white/20 px-3 py-2 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={savingStudio}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] px-4 py-2.5 border border-[#E64B33] text-[#E64B33] hover:bg-[#E64B33] hover:text-white cursor-pointer disabled:opacity-50"
          >
            {savingStudio ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            SIMPAN STUDIO
          </button>
        </form>
      </div>

      {/* Cinemas & Studios List */}
      {loading ? (
        <div className="h-48 bg-white/10 animate-pulse mb-10" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-10">
          {cinemas.map((c) => (
            <div key={c.id} className="border border-white/15 bg-[#161616] p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#E64B33]">
                    {c.city} · {c.status}
                  </span>
                  <h3 className="font-serif text-xl text-white mt-0.5">{c.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleCinemaStatus(c)}
                  title="Aktif/Nonaktifkan Bioskop"
                  className="p-2 border border-white/20 hover:border-[#E64B33] cursor-pointer"
                >
                  <Power className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-[#A7AFBD]">{c.address}</p>

              <div className="space-y-2 pt-2 border-t border-white/10">
                {c.studios.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setInspectStudioId(s.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs border text-left cursor-pointer ${
                      inspectStudioId === s.id
                        ? 'border-[#E64B33] bg-[#E64B33]/10 text-white'
                        : 'border-white/10 bg-[#0D0D0D] text-[#A7AFBD] hover:text-white'
                    }`}
                  >
                    <span>{s.name}</span>
                    <span className="font-mono">
                      {s._count?.seats ?? s.capacity} kursi
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Seat Generator & Inspector */}
      <div className="border border-white/15 bg-[#161616] p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#E64B33]">
              KONFIGURASI DENAH KURSI
            </p>
            <h2 className="font-serif text-2xl text-white">
              Generator &amp; Inspektor Kursi Studio
            </h2>
          </div>

          <select
            value={inspectStudioId}
            onChange={(e) => setInspectStudioId(e.target.value)}
            className="bg-[#0D0D0D] border border-white/20 px-3 py-2 text-sm text-white"
          >
            <option value="">Pilih Studio</option>
            {allStudios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.cinemaName} — {s.name}
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleBulkSeats} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
              Baris (koma)
            </label>
            <input
              value={rowsInput}
              onChange={(e) => setRowsInput(e.target.value)}
              className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
              Kursi per Baris
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={seatsPerRow}
              onChange={(e) => setSeatsPerRow(Number(e.target.value))}
              className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-sm text-white"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase text-[#A7AFBD] mb-1">
              Baris VIP (koma)
            </label>
            <input
              value={vipRowsInput}
              onChange={(e) => setVipRowsInput(e.target.value)}
              className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={!inspectStudioId || generatingSeats}
            className="font-mono text-xs uppercase tracking-[0.16em] px-4 py-2.5 bg-[#E64B33] text-white hover:bg-[#F04438] cursor-pointer disabled:opacity-50"
          >
            {generatingSeats ? 'MEMPROSES...' : 'GENERATE KURSI'}
          </button>
        </form>

        {seats.length > 0 && (
          <div>
            <p className="text-xs text-[#A7AFBD] mb-3">
              Klik kursi untuk toggle status aktif / nonaktif ({seats.length} kursi):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {seats.map((seat) => (
                <button
                  key={seat.id}
                  type="button"
                  onClick={() => handleToggleSeatActive(seat)}
                  className={`px-2 py-1 border font-mono text-[10px] cursor-pointer ${
                    !seat.isActive
                      ? 'border-white/10 bg-white/5 text-white/30 line-through'
                      : seat.seatType === 'vip'
                      ? 'border-[#E5A93D]/60 bg-[#1D1812] text-[#E5A93D]'
                      : 'border-white/25 bg-[#0D0D0D] text-white'
                  }`}
                >
                  {seat.rowLabel}
                  {seat.seatNumber}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
