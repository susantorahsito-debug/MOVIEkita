'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { QrCode, Receipt, ArrowRight, Ticket as TicketIcon, AlertCircle } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { formatIDR, formatTimeWIB } from '@/lib/format';
import { Booking, Ticket } from '@/lib/types';
import { MaskedText } from '@/components/motion/MaskedText';
import { EditorialButton } from '@/components/motion/EditorialButton';

export default function TicketsAndHistoryPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<'tickets' | 'history'>('tickets');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [tRes, bRes] = await Promise.all([
        apiFetch<{ items: Ticket[] }>('/tickets?limit=50'),
        apiFetch<{ items: Booking[] }>('/bookings?limit=50'),
      ]);
      setTickets(tRes.items);
      setBookings(bRes.items);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal memuat daftar tiket dan riwayat transaksi.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/auth/login');
      return;
    }
    if (user) {
      loadData();
    }
  }, [authLoading, user, router, loadData]);

  const filteredBookings =
    statusFilter === 'all'
      ? bookings
      : bookings.filter((b) => b.status === statusFilter);

  if (authLoading || !user) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] py-14 px-4">
        <div className="max-w-5xl mx-auto h-72 bg-white/10 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] text-[#F5F7FA] py-12 sm:py-16 px-4 sm:px-6 lg:px-10">
      <div className="max-w-[1440px] mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/15 pb-6 mb-10">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#E64B33] mb-2">
              DOMPET TIKET &amp; TRANSAKSI
            </p>
            <MaskedText
              as="h1"
              lines={['Tiket & Riwayat Booking']}
              className="font-serif text-4xl sm:text-5xl text-white"
            />
          </div>

          <div className="flex border border-white/20 bg-[#141414] p-1 w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('tickets')}
              className={`inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] px-4 py-2.5 transition-colors cursor-pointer ${
                activeTab === 'tickets'
                  ? 'bg-[#E64B33] text-white'
                  : 'text-[#A7AFBD] hover:text-white'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              E-TIKET ({tickets.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] px-4 py-2.5 transition-colors cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-[#E64B33] text-white'
                  : 'text-[#A7AFBD] hover:text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              RIWAYAT ({bookings.length})
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-8 flex items-center justify-between gap-3 border border-[#E05252] bg-[#E05252]/10 px-4 py-3 text-sm"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#E05252]" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="font-mono text-[10px] uppercase tracking-[0.16em] px-3 py-1.5 border border-white/25 cursor-pointer"
            >
              COBA LAGI
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-56 bg-white/10 animate-pulse border border-white/10" />
            ))}
          </div>
        ) : activeTab === 'tickets' ? (
          tickets.length === 0 ? (
            <div className="border border-white/15 bg-[#161616] p-12 text-center">
              <TicketIcon className="w-9 h-9 text-[#E64B33] mx-auto mb-3" />
              <h2 className="font-serif text-3xl text-white">Belum Ada E-Ticket</h2>
              <p className="mt-2 text-sm text-[#A7AFBD]">
                Tiket digital akan otomatis terbit di sini setelah pembayaran Anda
                terverifikasi.
              </p>
              <div className="mt-6 flex justify-center">
                <EditorialButton href="/movies" variant="dark" withArrowCircle>
                  CARI FILM SEKARANG
                </EditorialButton>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {tickets.map((t) => (
                <Link
                  key={t.id}
                  href={`/tickets/${t.id}`}
                  className="group border border-white/15 bg-[#ECECE8] text-[#141414] p-6 flex flex-col justify-between hover:border-[#E64B33] transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between border-b border-[#141414]/15 pb-3 mb-4">
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#E64B33]">
                        {t.ticketCode}
                      </span>
                      <span
                        className={`font-mono text-[10px] uppercase tracking-[0.16em] px-2 py-0.5 border ${
                          t.status === 'valid'
                            ? 'border-[#2EAD72] text-[#2EAD72] bg-[#2EAD72]/10'
                            : 'border-[#555550] text-[#555550]'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>

                    <h3 className="font-serif text-2xl text-[#141414]">
                      {t.showtime.movie.title}
                    </h3>
                    <p className="text-xs text-[#555550] mt-1">
                      {t.showtime.studio.cinema.name} · {t.showtime.studio.name}
                    </p>
                    <p className="font-mono text-xs text-[#141414] mt-3">
                      {new Date(t.showtime.startsAt).toLocaleDateString('id-ID', {
                        weekday: 'short',
                        day: '2-digit',
                        month: 'short',
                      })}{' '}
                      · {formatTimeWIB(t.showtime.startsAt)}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-dashed border-[#141414]/25 flex items-center justify-between">
                    <div>
                      <span className="block font-mono text-[9px] uppercase text-[#555550]">
                        KURSI
                      </span>
                      <span className="font-mono text-lg font-bold text-[#141414]">
                        {t.seat.rowLabel}
                        {t.seat.seatNumber}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-[#E64B33] group-hover:translate-x-1 transition-transform">
                      BUKA QR <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              {[
                { key: 'all', label: 'SEMUA' },
                { key: 'paid', label: 'PAID' },
                { key: 'pending_payment', label: 'MENUNGGU BAYAR' },
                { key: 'expired', label: 'EXPIRED' },
                { key: 'cancelled', label: 'DIBATALKAN' },
              ].map((st) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => setStatusFilter(st.key)}
                  className={`font-mono text-[10px] uppercase tracking-[0.16em] px-3.5 py-2 border cursor-pointer ${
                    statusFilter === st.key
                      ? 'bg-[#E64B33] border-[#E64B33] text-white'
                      : 'border-white/20 text-[#A7AFBD] hover:text-white'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {filteredBookings.length === 0 ? (
              <div className="border border-white/15 bg-[#161616] p-10 text-center text-sm text-[#A7AFBD]">
                Belum ada riwayat transaksi untuk filter ini.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredBookings.map((b) => (
                  <div
                    key={b.id}
                    className="border border-white/15 bg-[#161616] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-3 mb-1.5">
                        <span className="font-mono text-xs text-[#E64B33]">
                          {b.bookingCode}
                        </span>
                        <span className="font-mono text-[10px] uppercase px-2 py-0.5 border border-white/20 text-[#A7AFBD]">
                          {b.status}
                        </span>
                      </div>
                      <h3 className="font-serif text-2xl text-white">
                        {b.showtime.movie.title}
                      </h3>
                      <p className="text-xs text-[#A7AFBD] mt-1">
                        {b.showtime.studio.cinema.name} · Kursi:{' '}
                        {b.bookingSeats
                          .map((bs) => `${bs.seat.rowLabel}${bs.seat.seatNumber}`)
                          .join(', ')}
                      </p>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3">
                      <span className="font-mono text-lg font-bold text-white">
                        {formatIDR(b.total)}
                      </span>
                      {b.status === 'pending_payment' ? (
                        <Link
                          href={
                            b.payments && b.payments.length > 0
                              ? `/payment/${b.id}`
                              : `/checkout/${b.id}`
                          }
                          className="font-mono text-[11px] uppercase tracking-[0.16em] px-4 py-2 bg-[#E64B33] text-white hover:bg-[#F04438]"
                        >
                          LANJUT BAYAR
                        </Link>
                      ) : b.status === 'paid' ? (
                        <button
                          type="button"
                          onClick={() => setActiveTab('tickets')}
                          className="font-mono text-[11px] uppercase tracking-[0.16em] px-4 py-2 border border-white/25 hover:border-white cursor-pointer"
                        >
                          LIHAT TIKET
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
