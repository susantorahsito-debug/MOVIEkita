'use client';

import { useCallback, useEffect, useState } from 'react';
import { Search, Eye, X, AlertCircle } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { formatIDR, formatTimeWIB } from '@/lib/format';
import { AdminShell } from '@/components/layout/AdminShell';

interface AdminTransaction {
  id: string;
  bookingCode: string;
  status: string;
  subtotal: number;
  adminFee: number;
  total: number;
  createdAt: string;
  user: { id: string; name: string; email: string };
  showtime: {
    startsAt: string;
    movie: { id: string; title: string };
    studio: {
      name: string;
      cinema: { name: string; city: string };
    };
  };
  bookingSeats: Array<{
    id: string;
    priceSnapshot: number;
    seat: { rowLabel: string; seatNumber: number; seatType: string };
    ticket: { ticketCode: string; status: string } | null;
  }>;
  payments: Array<{
    id: string;
    method: string;
    providerReference: string;
    status: string;
    paidAt: string | null;
  }>;
}

export default function AdminTransactionsPage() {
  const [items, setItems] = useState<AdminTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selected, setSelected] = useState<AdminTransaction | null>(null);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (statusFilter) params.set('status', statusFilter);
      const res = await apiFetch<{ items: AdminTransaction[] }>(
        `/admin/transactions?${params.toString()}`
      );
      setItems(res.items);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Gagal memuat transaksi.'
      );
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  return (
    <AdminShell
      title="Monitoring Transaksi"
      subtitle="BOOKING, PEMBAYARAN & E-TIKET"
    >
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#A7AFBD] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari kode booking, email customer, atau film..."
            className="w-full bg-[#161616] border border-white/20 pl-10 pr-4 py-2.5 text-sm text-white focus:border-[#E64B33] focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-[#161616] border border-white/20 px-4 py-2.5 text-sm text-white focus:border-[#E64B33] focus:outline-none"
        >
          <option value="">Semua Status</option>
          <option value="pending_payment">pending_payment</option>
          <option value="paid">paid</option>
          <option value="payment_failed">payment_failed</option>
          <option value="expired">expired</option>
          <option value="cancelled">cancelled</option>
        </select>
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

      {loading ? (
        <div className="h-64 bg-white/10 animate-pulse" />
      ) : items.length === 0 ? (
        <div className="border border-white/15 bg-[#161616] p-10 text-center text-sm text-[#A7AFBD]">
          Belum ada transaksi yang sesuai.
        </div>
      ) : (
        <div className="overflow-x-auto border border-white/15 bg-[#161616]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/15 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A7AFBD] bg-[#121214]">
                <th className="p-3.5">Kode Booking</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Film &amp; Jadwal</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Total</th>
                <th className="p-3.5 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {items.map((tx) => (
                <tr key={tx.id} className="hover:bg-white/[0.02]">
                  <td className="p-3.5 font-mono text-[#E64B33]">{tx.bookingCode}</td>
                  <td className="p-3.5">
                    <p className="text-white">{tx.user.name}</p>
                    <p className="text-[11px] text-[#A7AFBD]">{tx.user.email}</p>
                  </td>
                  <td className="p-3.5">
                    <p className="text-white font-medium">{tx.showtime.movie.title}</p>
                    <p className="text-[11px] text-[#A7AFBD]">
                      {tx.showtime.studio.cinema.name} ·{' '}
                      {formatTimeWIB(tx.showtime.startsAt)}
                    </p>
                  </td>
                  <td className="p-3.5 font-mono uppercase text-[10px]">{tx.status}</td>
                  <td className="p-3.5 font-mono text-white">{formatIDR(tx.total)}</td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelected(tx)}
                      className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] px-3 py-1.5 border border-white/25 hover:border-[#E64B33] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      LIHAT
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-xl bg-[#161616] border border-white/20 p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#E64B33]">
                  DETAIL TRANSAKSI
                </p>
                <h2 className="font-serif text-2xl text-white">
                  {selected.bookingCode}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 border border-white/20 hover:border-[#E64B33] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <p>
                <span className="text-[#A7AFBD]">Customer:</span> {selected.user.name} (
                {selected.user.email})
              </p>
              <p>
                <span className="text-[#A7AFBD]">Film:</span>{' '}
                {selected.showtime.movie.title}
              </p>
              <p>
                <span className="text-[#A7AFBD]">Status Booking:</span>{' '}
                <strong className="font-mono uppercase">{selected.status}</strong>
              </p>
            </div>

            <div className="border-t border-white/10 pt-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A7AFBD] mb-2">
                KURSI &amp; E-TIKET
              </p>
              <div className="space-y-2">
                {selected.bookingSeats.map((bs) => (
                  <div
                    key={bs.id}
                    className="flex items-center justify-between border border-white/10 bg-[#0D0D0D] px-3 py-2 text-xs"
                  >
                    <span className="font-mono text-white">
                      {bs.seat.rowLabel}
                      {bs.seat.seatNumber} ({bs.seat.seatType})
                    </span>
                    <span className="font-mono text-[#A7AFBD]">
                      {bs.ticket
                        ? `${bs.ticket.ticketCode} (${bs.ticket.status})`
                        : 'Belum terbit'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {selected.payments.length > 0 && (
              <div className="border-t border-white/10 pt-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A7AFBD] mb-2">
                  RIWAYAT PAYMENT GATEWAY
                </p>
                <div className="space-y-2">
                  {selected.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between border border-white/10 bg-[#0D0D0D] px-3 py-2 text-xs"
                    >
                      <span className="font-mono text-white">
                        {p.method} · {p.providerReference}
                      </span>
                      <span className="font-mono uppercase text-[#E64B33]">
                        {p.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </AdminShell>
  );
}
