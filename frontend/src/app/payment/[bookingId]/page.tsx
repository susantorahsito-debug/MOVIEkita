'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  AlertCircle,
  Clock,
  Copy,
  RefreshCw,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatIDR } from '@/lib/format';
import { Booking, PaymentInstructions } from '@/lib/types';
import { MaskedText } from '@/components/motion/MaskedText';
import { EditorialButton } from '@/components/motion/EditorialButton';

interface PaymentResponse {
  paymentId: string;
  bookingId: string;
  status: 'pending' | 'paid' | 'failed' | 'expired' | 'refunded';
  method: string;
  amount: number;
  providerReference: string;
  paymentInstructions: PaymentInstructions;
  expiresAt: string;
}

export default function PaymentPage() {
  const params = useParams<{ bookingId: string }>();
  const bookingId = params?.bookingId || '';
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [paymentData, setPaymentData] = useState<PaymentResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState<'paid' | 'failed' | null>(null);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const loadStatus = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const bookingRes = await apiFetch<{ booking: Booking }>(
        `/bookings/${encodeURIComponent(bookingId)}`
      );
      setBooking(bookingRes.booking);

      const diff = Math.max(
        0,
        Math.floor(
          (new Date(bookingRes.booking.holdExpiresAt).getTime() - Date.now()) / 1000
        )
      );
      setSecondsLeft(diff);

      const latestMethod = bookingRes.booking.payments?.[0]?.method || 'QRIS';
      if (
        bookingRes.booking.status === 'pending_payment' ||
        bookingRes.booking.payments?.length
      ) {
        try {
          const payRes = await apiFetch<PaymentResponse>('/payments', {
            method: 'POST',
            headers: {
              'idempotency-key': `${bookingRes.booking.id}:${latestMethod}`,
            },
            body: JSON.stringify({
              bookingId: bookingRes.booking.id,
              method: latestMethod,
            }),
          });
          setPaymentData(payRes);
        } catch {
          // Booking might already be paid/expired; bookingRes status drives UI
        }
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal memuat status pembayaran.');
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
      loadStatus();
    }
  }, [authLoading, user, router, loadStatus]);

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
        loadStatus();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [booking, loadStatus]);

  const handleSimulate = async (outcome: 'paid' | 'failed') => {
    if (!paymentData) return;
    setSimulating(outcome);
    setErrorMsg(null);
    try {
      await apiFetch('/payments/sandbox-simulate', {
        method: 'POST',
        body: JSON.stringify({
          paymentId: paymentData.paymentId,
          outcome,
        }),
      });
      await loadStatus();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Simulasi pembayaran gagal.');
      }
    } finally {
      setSimulating(null);
    }
  };

  const copyValue = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (loading || authLoading) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] py-14 px-4">
        <div className="max-w-2xl mx-auto h-96 bg-white/10 animate-pulse" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] text-white flex items-center justify-center px-4">
        <div className="max-w-md w-full border border-white/15 bg-[#161616] p-8 text-center">
          <AlertCircle className="w-8 h-8 text-[#E05252] mx-auto mb-3" />
          <h1 className="font-serif text-3xl">Pembayaran Tidak Ditemukan</h1>
          <p className="mt-2 text-sm text-[#A7AFBD]">{errorMsg}</p>
          <div className="mt-6 flex justify-center">
            <EditorialButton href="/tickets" variant="dark">
              LIHAT RIWAYAT BOOKING
            </EditorialButton>
          </div>
        </div>
      </div>
    );
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const isPaid = booking.status === 'paid';
  const isPending = booking.status === 'pending_payment';

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] text-[#F5F7FA] py-12 sm:py-16 px-4 sm:px-6 lg:px-10">
      <div className="max-w-2xl mx-auto border border-white/15 bg-[#161616] p-6 sm:p-10 space-y-7">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-5">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#E64B33]">
              PEMBAYARAN · {booking.bookingCode}
            </p>
            <MaskedText
              as="h1"
              lines={[
                isPaid
                  ? 'Pembayaran Berhasil'
                  : isPending
                  ? 'Menunggu Pembayaran'
                  : 'Status Pembayaran',
              ]}
              className="font-serif text-3xl sm:text-4xl text-white mt-1"
            />
          </div>

          <span
            className={`font-mono text-xs uppercase tracking-[0.16em] px-3 py-1.5 border ${
              isPaid
                ? 'border-[#2EAD72] text-[#2EAD72] bg-[#2EAD72]/10'
                : isPending
                ? 'border-[#E5A93D] text-[#E5A93D] bg-[#E5A93D]/10'
                : 'border-[#E05252] text-[#E05252] bg-[#E05252]/10'
            }`}
          >
            {booking.status.toUpperCase()}
          </span>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 border border-[#E05252] bg-[#E05252]/10 px-4 py-3 text-sm"
          >
            <AlertCircle className="w-4 h-4 text-[#E05252] shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Paid Success Box */}
        {isPaid && (
          <div className="border border-[#2EAD72] bg-[#2EAD72]/10 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-[#2EAD72] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-serif text-2xl text-white">
                  E-Ticket Anda Telah Terbit!
                </h2>
                <p className="text-sm text-[#A7AFBD] mt-1">
                  Pembayaran terverifikasi untuk{' '}
                  <strong className="text-white">{booking.showtime.movie.title}</strong>.
                  Sebanyak {booking.bookingSeats.length} e-ticket QR siap digunakan.
                </p>
              </div>
            </div>
            <EditorialButton
              href="/tickets"
              variant="vermilion"
              withArrowCircle
              className="w-full bg-[#2EAD72] border-[#2EAD72] hover:bg-[#259661] hover:text-white"
            >
              BUKA E-TIKET SAYA
            </EditorialButton>
          </div>
        )}

        {/* Pending Payment Instructions */}
        {isPending && paymentData && (
          <>
            <div className="flex items-center justify-between border border-white/10 bg-[#0D0D0D] px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-[#A7AFBD]">
                <Clock className="w-4 h-4 text-[#E64B33]" />
                <span>Selesaikan sebelum</span>
              </div>
              <span className="font-mono text-base font-bold text-[#E5A93D]">
                {mm}:{ss}
              </span>
            </div>

            <div className="border border-white/15 bg-[#0D0D0D] p-6 text-center space-y-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E64B33]">
                {paymentData.paymentInstructions.label}
              </p>

              {paymentData.paymentInstructions.type === 'qris' ? (
                <div className="inline-block bg-white p-4">
                  <QRCodeSVG
                    value={paymentData.paymentInstructions.value}
                    size={190}
                    level="M"
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <p className="font-mono text-2xl sm:text-3xl tracking-[0.12em] text-white font-bold">
                    {paymentData.paymentInstructions.value}
                  </p>
                  <button
                    type="button"
                    onClick={() => copyValue(paymentData.paymentInstructions.value)}
                    className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] px-3 py-1.5 border border-white/25 hover:border-[#E64B33] cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    {copied ? 'TERSALIN' : 'SALIN NOMOR VA'}
                  </button>
                </div>
              )}

              <div className="pt-3 border-t border-white/10 flex items-center justify-between text-sm">
                <span className="text-[#A7AFBD]">Total Tagihan</span>
                <span className="font-mono text-lg font-bold text-white">
                  {formatIDR(paymentData.amount)}
                </span>
              </div>
              <p className="font-mono text-[10px] text-[#A7AFBD]">
                REF: {paymentData.providerReference}
              </p>
            </div>

            {/* Sandbox Simulator Panel */}
            <div className="border border-dashed border-[#E64B33]/50 bg-[#E64B33]/5 p-5 space-y-3">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#E64B33]">
                <ShieldCheck className="w-4 h-4" />
                SANDBOX GATEWAY SIMULATOR (DEV / UJI COBA)
              </div>
              <p className="text-xs text-[#A7AFBD]">
                Gunakan tombol berikut untuk mengirim webhook callback ber-signature HMAC
                sebagai simulasi respon payment gateway.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={simulating !== null}
                  onClick={() => handleSimulate('paid')}
                  className="font-mono text-[11px] uppercase tracking-[0.16em] py-3 px-4 bg-[#2EAD72] text-white hover:bg-[#259661] transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  {simulating === 'paid' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  SIMULASI BAYAR BERHASIL
                </button>
                <button
                  type="button"
                  disabled={simulating !== null}
                  onClick={() => handleSimulate('failed')}
                  className="font-mono text-[11px] uppercase tracking-[0.16em] py-3 px-4 border border-[#E05252]/60 text-[#E05252] hover:bg-[#E05252] hover:text-white transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  {simulating === 'failed' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  SIMULASI GAGAL
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={loadStatus}
              className="w-full inline-flex items-center justify-center gap-2 font-mono text-xs uppercase tracking-[0.18em] py-3 border border-white/25 hover:border-white transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              CEK STATUS PEMBAYARAN
            </button>
          </>
        )}

        {/* Expired / Failed Recovery */}
        {!isPaid && !isPending && (
          <div className="border border-[#E05252]/40 bg-[#E05252]/10 p-6 space-y-4">
            <p className="text-sm text-[#F5F7FA]">
              Pembayaran untuk pesanan ini berstatus <strong>{booking.status}</strong>.
              Kursi telah dilepas kembali.
            </p>
            <div className="flex flex-wrap gap-3">
              <EditorialButton href={`/booking/${booking.showtimeId}`} variant="dark">
                PESAN ULANG JADWAL INI
              </EditorialButton>
              <Link
                href="/movies"
                className="font-mono text-xs uppercase tracking-[0.18em] px-4 py-3 border border-white/25 hover:border-white"
              >
                PILIH FILM LAIN
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
