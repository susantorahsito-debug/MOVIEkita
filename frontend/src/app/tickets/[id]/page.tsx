'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, AlertCircle, CheckCircle2, Ban } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatIDR, formatTimeWIB } from '@/lib/format';
import { Ticket } from '@/lib/types';
import { EditorialButton } from '@/components/motion/EditorialButton';

export default function TicketDetailPage() {
  const params = useParams<{ id: string }>();
  const ticketId = params?.id || '';
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadTicket = useCallback(async () => {
    if (!ticketId) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<{ ticket: Ticket }>(
        `/tickets/${encodeURIComponent(ticketId)}`
      );
      setTicket(res.ticket);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal memuat e-ticket.');
      }
    } finally {
      setLoading(false);
    }
  }, [ticketId]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/auth/login');
      return;
    }
    if (user) {
      loadTicket();
    }
  }, [authLoading, user, router, loadTicket]);

  if (loading || authLoading) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] py-14 px-4">
        <div className="max-w-lg mx-auto h-[520px] bg-white/10 animate-pulse" />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] text-white flex items-center justify-center px-4">
        <div className="max-w-md w-full border border-white/15 bg-[#161616] p-8 text-center">
          <AlertCircle className="w-8 h-8 text-[#E05252] mx-auto mb-3" />
          <h1 className="font-serif text-3xl">E-Ticket Tidak Ditemukan</h1>
          <p className="mt-2 text-sm text-[#A7AFBD]">{errorMsg}</p>
          <div className="mt-6 flex justify-center">
            <EditorialButton href="/tickets" variant="dark">
              KEMBALI KE TIKET SAYA
            </EditorialButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] py-10 sm:py-14 px-4 sm:px-6 lg:px-10">
      <div className="max-w-lg mx-auto">
        <Link
          href="/tickets"
          className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7AFBD] hover:text-white mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          KEMBALI KE TIKET SAYA
        </Link>

        {/* Collectible Cinema Stub */}
        <article className="bg-[#ECECE8] text-[#141414] border border-white/20 shadow-2xl overflow-hidden">
          <div className="bg-[#E64B33] text-white px-6 py-4 flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-[0.2em]">
              MOVIEKITA E-TICKET
            </span>
            <span className="font-mono text-xs uppercase tracking-[0.16em] px-2.5 py-0.5 bg-black/25">
              {ticket.booking.bookingCode}
            </span>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#E64B33]">
                {ticket.showtime.movie.ageRating} ·{' '}
                {ticket.showtime.movie.durationMinutes} MENIT
              </p>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#141414] mt-1">
                {ticket.showtime.movie.title}
              </h1>
            </div>

            <div className="grid grid-cols-2 gap-4 border-y border-[#141414]/15 py-4 text-xs">
              <div>
                <span className="block font-mono text-[9px] uppercase text-[#555550]">
                  BIOSKOP
                </span>
                <strong className="text-sm text-[#141414]">
                  {ticket.showtime.studio.cinema.name}
                </strong>
                <span className="block text-[#555550]">
                  {ticket.showtime.studio.name}
                </span>
              </div>
              <div>
                <span className="block font-mono text-[9px] uppercase text-[#555550]">
                  WAKTU TAYANG
                </span>
                <strong className="text-sm text-[#141414]">
                  {formatTimeWIB(ticket.showtime.startsAt)}
                </strong>
                <span className="block text-[#555550]">
                  {new Date(ticket.showtime.startsAt).toLocaleDateString('id-ID', {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
              <div>
                <span className="block font-mono text-[9px] uppercase text-[#555550]">
                  NOMOR KURSI
                </span>
                <strong className="font-mono text-2xl text-[#E64B33]">
                  {ticket.seat.rowLabel}
                  {ticket.seat.seatNumber}
                </strong>
                <span className="block uppercase text-[10px] text-[#555550]">
                  {ticket.seat.seatType}
                </span>
              </div>
              <div>
                <span className="block font-mono text-[9px] uppercase text-[#555550]">
                  HARGA KURSI
                </span>
                <strong className="font-mono text-base text-[#141414]">
                  {formatIDR(ticket.priceSnapshot)}
                </strong>
              </div>
            </div>

            {/* Perforated Tear Line */}
            <div className="relative border-t-2 border-dashed border-[#141414]/25 pt-6 text-center space-y-4">
              <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em]">
                {ticket.status === 'valid' ? (
                  <span className="inline-flex items-center gap-1.5 text-[#2EAD72]">
                    <CheckCircle2 className="w-4 h-4" />
                    TIKET VALID (SIAP DIPINDAI)
                  </span>
                ) : ticket.status === 'used' ? (
                  <span className="inline-flex items-center gap-1.5 text-[#555550]">
                    <CheckCircle2 className="w-4 h-4" />
                    SUDAH DIGUNAKAN
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[#E05252]">
                    <Ban className="w-4 h-4" />
                    TIKET DIBATALKAN (VOID)
                  </span>
                )}
              </div>

              <div className="inline-block bg-white p-4 border border-[#141414]/15">
                <QRCodeSVG value={ticket.qrToken} size={180} level="M" />
              </div>

              <div>
                <p className="font-mono text-sm font-bold tracking-[0.18em] text-[#141414]">
                  {ticket.ticketCode}
                </p>
                <p className="font-mono text-[10px] text-[#555550] mt-1 break-all">
                  {ticket.qrToken}
                </p>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
