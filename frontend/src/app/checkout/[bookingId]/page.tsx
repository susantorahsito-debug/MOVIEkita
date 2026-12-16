'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Clock,
  AlertCircle,
  Loader2,
  CreditCard,
  QrCode,
  XCircle,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatIDR, formatTimeWIB } from '@/lib/format';
import { Booking, PaymentMethod } from '@/lib/types';
import { MaskedText } from '@/components/motion/MaskedText';
import { EditorialButton } from '@/components/motion/EditorialButton';

const PAYMENT_METHODS: Array<{
  id: PaymentMethod;
  label: string;
  desc: string;
}> = [
  { id: 'QRIS', label: 'QRIS', desc: 'Scan QR dengan semua e-wallet & m-banking' },
  { id: 'VA_BCA', label: 'BCA Virtual Account', desc: 'Transfer otomatis virtual account BCA' },
  {
    id: 'VA_MANDIRI',
    label: 'Mandiri Virtual Account',
    desc: 'Transfer otomatis virtual account Mandiri',
  },
  { id: 'VA_BRI', label: 'BRI Virtual Account', desc: 'Transfer otomatis virtual account BRI' },
];

export default function CheckoutPage() {
  const params = useParams<{ bookingId: string }>();
  const bookingId = params?.bookingId || '';
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('QRIS');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  const loadBooking = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ booking: Booking }>(
        `/bookings/${encodeURIComponent(bookingId)}`
      );
      setBooking(res.booking);
      const diff = Math.max(
        0,
        Math.floor(
          (new Date(res.booking.holdExpiresAt).getTime() - Date.now()) / 1000
        )
      );
      setSecondsLeft(diff);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal memuat ringkasan pesanan.');
      }
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/auth/login');
      return;
    }
    if (user) {
      loadBooking();
    }
  }, [authLoading, user, router, loadBooking]);

  useEffect(() => {
    if (!booking || booking.status !== 'pending_payment') return;
    const timer = setInterval(() => {
      const diff = Math.max(
        0,
        Math.floor(
          (new Date(booking.holdExpiresAt).getTime() - Date.now()) / 1000
        )
      );
      setSecondsLeft(diff);
      if (diff === 0) {
        clearInterval(timer);
        loadBooking();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [booking, loadBooking]);

  const handleCreatePayment = async () => {
    if (!booking) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await apiFetch('/payments', {
        method: 'POST',
        headers: {
          'idempotency-key': `${booking.id}:${selectedMethod}`,
        },
        body: JSON.stringify({
          bookingId: booking.id,
          method: selectedMethod,
        }),
      });
      router.push(`/payment/${booking.id}`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal membuat permintaan pembayaran.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooking = async () => {
    if (!booking) return;
    setCancelling(true);
    setErrorMsg(null);
    try {
      await apiFetch(`/bookings/${booking.id}/cancel`, { method: 'POST' });
      router.push(`/movies/${booking.showtime.movie.slug}`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal membatalkan pesanan.');
      }
    } finally {
      setCancelling(false);
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#ECECE8] py-14 px-4 sm:px-6 lg:px-10">
        <div className="max-w-5xl mx-auto h-80 bg-[#141414]/10 animate-pulse" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#ECECE8] text-[#141414] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white border border-[#141414]/15 p-8 text-center">
          <AlertCircle className="w-8 h-8 text-[#E05252] mx-auto mb-3" />
          <h1 className="font-serif text-3xl">Pesanan Tidak Ditemukan</h1>
          <p className="mt-2 text-sm text-[#555550]">{errorMsg}</p>
          <div className="mt-6 flex justify-center">
            <EditorialButton href="/movies" variant="light">
              KE KATALOG FILM
            </EditorialButton>
          </div>
        </div>
      </div>
    );
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const isPending = booking.status === 'pending_payment' && secondsLeft > 0;

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#ECECE8] text-[#141414] py-12 sm:py-16 px-4 sm:px-6 lg:px-10">
      <div className="max-w-5xl mx-auto">
        {/* Header + Countdown */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#141414]/20 pb-5 mb-8">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E64B33]">
              CHECKOUT · {booking.bookingCode}
            </span>
            <MaskedText
              as="h1"
              lines={['Konfirmasi Pesanan']}
              className="font-serif text-4xl sm:text-5xl text-[#141414] mt-1"
            />
          </div>

          <div
            className={`px-4 py-3 border flex items-center gap-3 ${
              isPending
                ? 'border-[#E64B33] bg-[#E64B33]/10 text-[#141414]'
                : 'border-[#E05252] bg-[#E05252]/10 text-[#E05252]'
            }`}
          >
            <Clock className="w-4 h-4 text-[#E64B33]" />
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.18em]">
                BATAS WAKTU SEAT HOLD
              </p>
              <p className="font-mono text-lg font-bold">
                {isPending ? `${mm}:${ss}` : booking.status.toUpperCase()}
              </p>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-2.5 border border-[#E05252] bg-[#E05252]/10 px-4 py-3 text-sm"
          >
            <AlertCircle className="w-4 h-4 text-[#E05252] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {!isPending && (
          <div className="mb-8 bg-white border border-[#141414]/20 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-[#141414]">
              Status pesanan ini adalah <strong>{booking.status}</strong>.
            </p>
            {booking.status === 'paid' ? (
              <EditorialButton href="/tickets" variant="light">
                BUKA E-TIKET SAYA
              </EditorialButton>
            ) : (
              <EditorialButton
                href={`/booking/${booking.showtimeId}`}
                variant="light"
              >
                PILIH KURSI ULANG
              </EditorialButton>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Order Summary */}
          <div className="lg:col-span-7 bg-white border border-[#141414]/15 p-6 sm:p-8 space-y-6">
            <div className="border-b border-[#141414]/10 pb-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#E64B33]">
                DETAIL PENAYANGAN
              </p>
              <h2 className="font-serif text-3xl text-[#141414] mt-1">
                {booking.showtime.movie.title}
              </h2>
              <p className="text-sm text-[#555550] mt-1">
                {booking.showtime.studio.cinema.name} (
                {booking.showtime.studio.cinema.city}) · {booking.showtime.studio.name}
              </p>
              <p className="font-mono text-xs text-[#141414] mt-2">
                {new Date(booking.showtime.startsAt).toLocaleDateString('id-ID', {
                  weekday: 'long',
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })}{' '}
                · {formatTimeWIB(booking.showtime.startsAt)}
              </p>
            </div>

            {/* Seats Breakdown */}
            <div className="space-y-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#555550]">
                RINCIAN KURSI ({booking.bookingSeats.length} TIKET)
              </p>
              {booking.bookingSeats.map((bs) => (
                <div
                  key={bs.id}
                  className="flex items-center justify-between text-sm border-b border-[#141414]/5 pb-2"
                >
                  <span>
                    Kursi{' '}
                    <strong className="font-mono">
                      {bs.seat.rowLabel}
                      {bs.seat.seatNumber}
                    </strong>{' '}
                    <span className="text-xs text-[#555550] uppercase">
                      ({bs.seat.seatType})
                    </span>
                  </span>
                  <span className="font-mono">{formatIDR(bs.priceSnapshot)}</span>
                </div>
              ))}
            </div>

            {/* Transparent Fee Summary */}
            <div className="pt-2 space-y-2 text-sm">
              <div className="flex justify-between text-[#555550]">
                <span>Subtotal Tiket</span>
                <span className="font-mono">{formatIDR(booking.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#555550]">
                <span>Biaya Administrasi</span>
                <span className="font-mono">{formatIDR(booking.adminFee)}</span>
              </div>
              <div className="pt-3 border-t border-[#141414]/15 flex justify-between items-baseline">
                <span className="font-mono text-xs uppercase tracking-[0.18em]">
                  TOTAL PEMBAYARAN
                </span>
                <span className="font-mono text-2xl font-bold text-[#E64B33]">
                  {formatIDR(booking.total)}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Payment Method Selection */}
          <div className="lg:col-span-5 bg-white border border-[#141414]/15 p-6 sm:p-8 space-y-6">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#E64B33]">
                METODE PEMBAYARAN (SANDBOX)
              </p>
              <h2 className="font-serif text-2xl text-[#141414] mt-1">
                Pilih Kanal Bayar
              </h2>
            </div>

            <div className="space-y-2.5">
              {PAYMENT_METHODS.map((pm) => {
                const active = selectedMethod === pm.id;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    disabled={!isPending}
                    onClick={() => setSelectedMethod(pm.id)}
                    className={`w-full text-left p-4 border transition-colors cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'border-[#E64B33] bg-[#E64B33]/5'
                        : 'border-[#141414]/20 hover:border-[#141414]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm text-[#141414] flex items-center gap-2">
                        {pm.id === 'QRIS' ? (
                          <QrCode className="w-4 h-4 text-[#E64B33]" />
                        ) : (
                          <CreditCard className="w-4 h-4 text-[#E64B33]" />
                        )}
                        {pm.label}
                      </span>
                      <span
                        className={`w-3.5 h-3.5 rounded-full border ${
                          active
                            ? 'border-[#E64B33] bg-[#E64B33]'
                            : 'border-[#141414]/35'
                        }`}
                      />
                    </div>
                    <p className="mt-1 text-xs text-[#555550]">{pm.desc}</p>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3 pt-2">
              <EditorialButton
                type="button"
                variant="vermilion"
                disabled={!isPending || submitting}
                onClick={handleCreatePayment}
                withArrowCircle
                className="w-full bg-[#E64B33] border-[#E64B33] hover:bg-[#F04438] hover:text-white"
              >
                {submitting ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    MEMBUAT PEMBAYARAN...
                  </span>
                ) : (
                  'LANJUT KE PEMBAYARAN'
                )}
              </EditorialButton>

              {isPending && (
                <button
                  type="button"
                  onClick={handleCancelBooking}
                  disabled={cancelling}
                  className="w-full inline-flex items-center justify-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] py-3 border border-[#141414]/25 text-[#555550] hover:border-[#E05252] hover:text-[#E05252] transition-colors cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  {cancelling ? 'MEMBATALKAN...' : 'BATALKAN & LEPAS KURSI'}
                </button>
              )}

              <Link
                href="/tickets"
                className="block text-center font-mono text-[10px] uppercase tracking-[0.16em] text-[#555550] hover:text-[#141414] pt-2"
              >
                Lihat Riwayat Booking
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
