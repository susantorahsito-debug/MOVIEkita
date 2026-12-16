'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  Check,
  Lock,
  Ban,
  Crown,
  AlertCircle,
  Loader2,
  Info,
  RefreshCw,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { generateDemoSeatsForShowtime } from '@/lib/demoCatalog';
import { formatIDR, formatTimeWIB } from '@/lib/format';
import { SeatItem, ShowtimeSeatsResponse } from '@/lib/types';
import { EditorialButton } from '@/components/motion/EditorialButton';

const ADMIN_FEE_IDR = 5000;

export default function SeatSelectionPage() {
  const params = useParams<{ showtimeId: string }>();
  const showtimeId = params?.showtimeId || '';
  const router = useRouter();
  const { user } = useAuth();
  const prefersReducedMotion = useReducedMotion();

  const [data, setData] = useState<ShowtimeSeatsResponse | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const loadSeats = useCallback(async () => {
    if (!showtimeId) return;
    setLoading(true);
    setErrorMsg(null);
    setIsDemoMode(false);

    try {
      const res = await apiFetch<ShowtimeSeatsResponse>(
        `/showtimes/${encodeURIComponent(showtimeId)}/seats`
      );
      setData(res);
      // Clear any selected seat that is no longer available
      setSelectedIds((prev) =>
        prev.filter((id) =>
          res.seats.some((s) => s.id === id && s.status === 'available')
        )
      );
    } catch (err) {
      const demo = generateDemoSeatsForShowtime(showtimeId);
      if (demo) {
        setData(demo);
        setIsDemoMode(true);
      } else if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal memuat denah kursi.');
      }
    } finally {
      setLoading(false);
    }
  }, [showtimeId]);

  useEffect(() => {
    loadSeats();
  }, [loadSeats]);

  const rowsMap = useMemo(() => {
    const map = new Map<string, SeatItem[]>();
    if (!data) return map;
    for (const seat of data.seats) {
      if (!map.has(seat.rowLabel)) {
        map.set(seat.rowLabel, []);
      }
      map.get(seat.rowLabel)!.push(seat);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.seatNumber - b.seatNumber);
    }
    return map;
  }, [data]);

  const selectedSeats = useMemo(() => {
    if (!data) return [];
    return data.seats.filter((s) => selectedIds.includes(s.id));
  }, [data, selectedIds]);

  const subtotal = useMemo(
    () => selectedSeats.reduce((sum, s) => sum + s.price, 0),
    [selectedSeats]
  );

  const toggleSeat = (seat: SeatItem) => {
    if (seat.status !== 'available') return;
    setErrorMsg(null);
    setSelectedIds((prev) => {
      if (prev.includes(seat.id)) {
        return prev.filter((id) => id !== seat.id);
      }
      if (prev.length >= 8) {
        setErrorMsg('Maksimal 8 kursi per transaksi.');
        return prev;
      }
      return [...prev, seat.id];
    });
  };

  const handleConfirmHold = async () => {
    if (!data || selectedIds.length === 0) return;

    if (!user) {
      router.push('/auth/login');
      return;
    }

    if (isDemoMode) {
      setErrorMsg(
        'Mode Pratinjau aktif karena PostgreSQL belum berjalan. Jalankan PostgreSQL dan seed database untuk membuat booking nyata.'
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const booking = await apiFetch<{ bookingId: string }>('/bookings', {
        method: 'POST',
        body: JSON.stringify({
          showtimeId: data.showtime.id,
          seatIds: selectedIds,
        }),
      });
      router.push(`/checkout/${booking.bookingId}`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
        if (err.code === 'SEAT_UNAVAILABLE') {
          loadSeats();
        }
      } else {
        setErrorMsg('Gagal menahan kursi. Silakan coba lagi.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] py-14 px-4 sm:px-6 lg:px-10">
        <div className="max-w-5xl mx-auto space-y-6 animate-pulse">
          <div className="h-10 w-56 bg-white/10" />
          <div className="h-96 w-full bg-white/10" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] text-white flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full border border-white/15 bg-[#161616] p-8 text-center">
          <AlertCircle className="w-8 h-8 text-[#E05252] mx-auto mb-3" />
          <h1 className="font-serif text-3xl">Jadwal Tidak Tersedia</h1>
          <p className="mt-2 text-sm text-[#A7AFBD]">
            {errorMsg || 'Sesi tayang ini sudah tidak tersedia atau telah berakhir.'}
          </p>
          <div className="mt-6 flex justify-center">
            <EditorialButton href="/movies" variant="dark">
              KEMBALI KE FILM
            </EditorialButton>
          </div>
        </div>
      </div>
    );
  }

  const { showtime } = data;
  const total = selectedSeats.length > 0 ? subtotal + ADMIN_FEE_IDR : 0;

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] text-[#F5F7FA] py-10 sm:py-14 px-4 sm:px-6 lg:px-10">
      <div className="max-w-[1440px] mx-auto">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-5 mb-8">
          <Link
            href={`/movies/${showtime.movie.slug}`}
            className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] px-4 py-2 border border-white/25 hover:border-[#E64B33] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            GANTI JADWAL
          </Link>

          <div className="text-right">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#E64B33]">
              {showtime.studio.cinema.city} · {showtime.studio.cinema.name}
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl text-white">
              {showtime.movie.title}
            </h1>
            <p className="font-mono text-xs text-[#A7AFBD]">
              {showtime.studio.name} ·{' '}
              {new Date(showtime.startsAt).toLocaleDateString('id-ID', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
              })}{' '}
              · {formatTimeWIB(showtime.startsAt)}
            </p>
          </div>
        </div>

        {isDemoMode && (
          <div className="mb-8 flex items-center gap-2.5 border border-[#E5A93D]/40 bg-[#E5A93D]/10 px-4 py-3 text-xs text-[#F5F7FA]">
            <Info className="w-4 h-4 text-[#E5A93D] shrink-0" />
            <span>
              Mode Pratinjau interaktif aktif. Untuk membuat transaksi nyata, pastikan
              PostgreSQL aktif dan pilih jadwal dari katalog live.
            </span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mb-8 flex items-center justify-between gap-3 border border-[#E05252]/60 bg-[#E05252]/10 px-4 py-3 text-sm"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#E05252] shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={loadSeats}
              className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] px-3 py-1.5 border border-white/25 hover:border-white cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              REFRESH
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Theater Screen & Seat Grid */}
          <div className="lg:col-span-8 border border-white/15 bg-[#141414] p-5 sm:p-8">
            {/* Screen Indicator */}
            <div className="max-w-xl mx-auto mb-10 text-center">
              <div className="h-2.5 w-full rounded-t-[50%] bg-gradient-to-b from-white/75 to-white/10 shadow-[0_-6px_28px_rgba(230,75,51,0.45)]" />
              <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.3em] text-[#A7AFBD]">
                LAYAR BIOSKOP
              </p>
            </div>

            {/* Seat Matrix (horizontally scrollable cleanly inside card on 360px without page overflow) */}
            <div className="overflow-x-auto pb-2">
              <div className="min-w-[480px] space-y-2.5 mx-auto w-fit">
                {Array.from(rowsMap.entries()).map(([rowLabel, seats]) => (
                  <div key={rowLabel} className="flex items-center gap-2">
                    <span className="w-6 font-mono text-xs text-[#A7AFBD] text-center">
                      {rowLabel}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {seats.map((seat, idx) => {
                        const isSelected = selectedIds.includes(seat.id);
                        const isAvailable = seat.status === 'available';
                        const isVip = seat.seatType === 'vip';
                        const seatCode = `${seat.rowLabel}${seat.seatNumber}`;

                        const statusLabel =
                          seat.status === 'unavailable'
                            ? 'Tidak aktif'
                            : seat.status === 'booked'
                            ? 'Sudah terpesan'
                            : seat.status === 'held'
                            ? 'Sedang dikunci pengguna lain'
                            : isSelected
                            ? 'Dipilih'
                            : isVip
                            ? 'Tersedia VIP'
                            : 'Tersedia';

                        return (
                          <div key={seat.id} className="flex items-center">
                            {idx === 5 && <div className="w-5" aria-hidden="true" />}
                            <motion.button
                              type="button"
                              disabled={!isAvailable}
                              onClick={() => toggleSeat(seat)}
                              whileTap={
                                isAvailable && !prefersReducedMotion
                                  ? { scale: 0.9 }
                                  : undefined
                              }
                              aria-label={`Kursi ${seatCode}, ${statusLabel}, ${formatIDR(
                                seat.price
                              )}`}
                              aria-pressed={isSelected}
                              className={`w-9 h-9 border flex flex-col items-center justify-center text-[10px] font-mono transition-colors ${
                                isSelected
                                  ? 'bg-[#E64B33] border-[#E64B33] text-white cursor-pointer'
                                  : seat.status === 'available'
                                  ? isVip
                                    ? 'bg-[#1D1812] border-[#E5A93D]/60 text-[#E5A93D] hover:border-[#E64B33] cursor-pointer'
                                    : 'bg-[#0D0D0D] border-white/30 text-white hover:border-[#E64B33] cursor-pointer'
                                  : seat.status === 'held'
                                  ? 'bg-white/10 border-white/15 text-[#E5A93D] opacity-60 cursor-not-allowed'
                                  : 'bg-white/5 border-white/10 text-white/30 opacity-45 cursor-not-allowed'
                              }`}
                            >
                              {isSelected ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : seat.status === 'booked' ||
                                seat.status === 'held' ? (
                                <Lock className="w-3 h-3" />
                              ) : seat.status === 'unavailable' ? (
                                <Ban className="w-3 h-3" />
                              ) : (
                                <span>{seat.seatNumber}</span>
                              )}
                            </motion.button>
                          </div>
                        );
                      })}
                    </div>

                    <span className="w-6 font-mono text-xs text-[#A7AFBD] text-center">
                      {rowLabel}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Accessible Legend (Color + Icon + Label) */}
            <div className="mt-10 pt-6 border-t border-white/10 flex flex-wrap items-center justify-center gap-5 text-xs text-[#A7AFBD]">
              <span className="inline-flex items-center gap-2">
                <span className="w-5 h-5 border border-white/30 bg-[#0D0D0D] inline-flex items-center justify-center text-[9px] font-mono text-white">
                  1
                </span>
                Tersedia
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-5 h-5 border border-[#E5A93D]/60 bg-[#1D1812] inline-flex items-center justify-center text-[#E5A93D]">
                  <Crown className="w-3 h-3" />
                </span>
                VIP (+{formatIDR(showtime.vipSurcharge)})
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-5 h-5 border border-[#E64B33] bg-[#E64B33] inline-flex items-center justify-center text-white">
                  <Check className="w-3 h-3" />
                </span>
                Dipilih
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-5 h-5 border border-white/10 bg-white/5 inline-flex items-center justify-center text-white/40">
                  <Lock className="w-3 h-3" />
                </span>
                Terisi / Dikunci
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-5 h-5 border border-white/10 bg-white/5 inline-flex items-center justify-center text-white/40">
                  <Ban className="w-3 h-3" />
                </span>
                Tidak Aktif
              </span>
            </div>
          </div>

          {/* Right: Summary & Atomic Hold CTA */}
          <div className="lg:col-span-4 border border-white/15 bg-[#161616] p-6 sm:p-8 space-y-6">
            <div className="border-b border-white/15 pb-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#E64B33]">
                RINGKASAN KURSI
              </p>
              <h2 className="font-serif text-2xl text-white mt-1">
                {selectedSeats.length > 0
                  ? `${selectedSeats.length} Kursi Dipilih`
                  : 'Belum Ada Kursi Dipilih'}
              </h2>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-[#A7AFBD]">Kursi</span>
                <span className="font-mono text-white text-right">
                  {selectedSeats.length > 0
                    ? selectedSeats
                        .map((s) => `${s.rowLabel}${s.seatNumber}`)
                        .join(', ')
                    : '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A7AFBD]">Subtotal Tiket</span>
                <span className="font-mono text-white">{formatIDR(subtotal)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#A7AFBD]">Biaya Admin</span>
                <span className="font-mono text-white">
                  {selectedSeats.length > 0 ? formatIDR(ADMIN_FEE_IDR) : 'Rp 0'}
                </span>
              </div>
              <div className="pt-3 border-t border-white/15 flex justify-between items-baseline gap-2">
                <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#A7AFBD]">
                  Estimasi Total
                </span>
                <span className="font-mono text-xl font-bold text-[#E64B33]">
                  {formatIDR(total)}
                </span>
              </div>
            </div>

            <div className="border border-white/10 bg-[#0D0D0D] p-3.5 text-xs text-[#A7AFBD] leading-relaxed">
              Setelah konfirmasi, kursi akan dikunci sementara selama{' '}
              <strong className="text-white">7 menit</strong> untuk proses checkout dan
              pembayaran.
            </div>

            {!user && (
              <div className="border border-[#E64B33]/40 bg-[#E64B33]/10 p-3.5 text-xs text-white">
                Anda perlu login untuk mengunci kursi dan melanjutkan checkout.
              </div>
            )}

            <EditorialButton
              type="button"
              variant="vermilion"
              disabled={selectedSeats.length === 0 || submitting}
              onClick={handleConfirmHold}
              withArrowCircle
              className="w-full bg-[#E64B33] border-[#E64B33] hover:bg-[#F04438] hover:text-white"
            >
              {submitting ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  MENGUNCI KURSI...
                </span>
              ) : !user ? (
                'MASUK & KUNCI KURSI'
              ) : (
                'KONFIRMASI KURSI & CHECKOUT'
              )}
            </EditorialButton>
          </div>
        </div>
      </div>
    </div>
  );
}
