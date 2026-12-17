'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Film,
  Building2,
  Receipt,
  QrCode,
  RefreshCw,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { formatIDR, formatTimeWIB } from '@/lib/format';
import { AdminShell } from '@/components/layout/AdminShell';

interface DashboardData {
  metrics: {
    totalMovies: number;
    nowShowingMovies: number;
    totalCinemas: number;
    activeShowtimes: number;
    totalBookings: number;
    paidBookings: number;
    totalRevenue: number;
    ticketsIssued: number;
    ticketsUsed: number;
  };
  recentBookings: Array<{
    id: string;
    bookingCode: string;
    status: string;
    total: number;
    createdAt: string;
    user: { id: string; name: string; email: string };
    showtime: {
      startsAt: string;
      movie: { title: string };
      studio: { name: string; cinema: { name: string; city: string } };
    };
  }>;
  recentAuditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    createdAt: string;
    actor: { name: string; email: string } | null;
  }>;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch<DashboardData>('/admin/dashboard');
      setData(res);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal memuat ringkasan dashboard. Pastikan database PostgreSQL aktif.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return (
    <AdminShell
      title="Dashboard Operasional"
      subtitle="RINGKASAN SISTEM · MOVIEKITA"
      actions={
        <button
          type="button"
          onClick={loadDashboard}
          className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] px-4 py-2 border border-white/25 hover:border-[#E64B33] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          REFRESH
        </button>
      }
    >
      {errorMsg && (
        <div
          role="alert"
          className="mb-8 flex items-center justify-between gap-3 border border-[#E05252] bg-[#E05252]/10 px-4 py-3 text-sm"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#E05252] shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={loadDashboard}
            className="font-mono text-[10px] uppercase tracking-[0.16em] px-3 py-1.5 border border-white/25 cursor-pointer"
          >
            COBA LAGI
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 bg-white/10 border border-white/10" />
          ))}
        </div>
      ) : data ? (
        <div className="space-y-10">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="border border-white/15 bg-[#161616] p-5">
              <div className="flex items-center justify-between text-[#A7AFBD] mb-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                  TOTAL PENDAPATAN (PAID)
                </span>
                <Receipt className="w-4 h-4 text-[#2EAD72]" />
              </div>
              <p className="font-mono text-2xl font-bold text-white">
                {formatIDR(data.metrics.totalRevenue)}
              </p>
              <p className="text-xs text-[#A7AFBD] mt-1">
                {data.metrics.paidBookings} dari {data.metrics.totalBookings} booking
              </p>
            </div>

            <div className="border border-white/15 bg-[#161616] p-5">
              <div className="flex items-center justify-between text-[#A7AFBD] mb-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                  KATALOG FILM
                </span>
                <Film className="w-4 h-4 text-[#E64B33]" />
              </div>
              <p className="font-mono text-2xl font-bold text-white">
                {data.metrics.nowShowingMovies} Tayang
              </p>
              <p className="text-xs text-[#A7AFBD] mt-1">
                Total {data.metrics.totalMovies} film terdaftar
              </p>
            </div>

            <div className="border border-white/15 bg-[#161616] p-5">
              <div className="flex items-center justify-between text-[#A7AFBD] mb-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                  BIOSKOP &amp; JADWAL
                </span>
                <Building2 className="w-4 h-4 text-[#E5A93D]" />
              </div>
              <p className="font-mono text-2xl font-bold text-white">
                {data.metrics.activeShowtimes} Sesi Aktif
              </p>
              <p className="text-xs text-[#A7AFBD] mt-1">
                Di {data.metrics.totalCinemas} lokasi bioskop aktif
              </p>
            </div>

            <div className="border border-white/15 bg-[#161616] p-5">
              <div className="flex items-center justify-between text-[#A7AFBD] mb-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                  E-TIKET QR
                </span>
                <QrCode className="w-4 h-4 text-[#E64B33]" />
              </div>
              <p className="font-mono text-2xl font-bold text-white">
                {data.metrics.ticketsUsed} / {data.metrics.ticketsIssued}
              </p>
              <p className="text-xs text-[#A7AFBD] mt-1">Tiket sudah dipindai</p>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
            {/* Recent Transactions */}
            <div className="xl:col-span-7 border border-white/15 bg-[#161616] p-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
                <h2 className="font-serif text-2xl text-white">Transaksi Terbaru</h2>
                <Link
                  href="/admin/transactions"
                  className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#E64B33] hover:underline"
                >
                  LIHAT SEMUA →
                </Link>
              </div>

              {data.recentBookings.length === 0 ? (
                <p className="text-sm text-[#A7AFBD] py-6">Belum ada transaksi.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7AFBD]">
                        <th className="py-2 pr-3">Kode</th>
                        <th className="py-2 pr-3">Film</th>
                        <th className="py-2 pr-3">Customer</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {data.recentBookings.map((b) => (
                        <tr key={b.id}>
                          <td className="py-3 pr-3 font-mono text-[#E64B33]">
                            {b.bookingCode}
                          </td>
                          <td className="py-3 pr-3">
                            <p className="text-white font-medium">{b.showtime.movie.title}</p>
                            <p className="text-[11px] text-[#A7AFBD]">
                              {b.showtime.studio.cinema.name} ·{' '}
                              {formatTimeWIB(b.showtime.startsAt)}
                            </p>
                          </td>
                          <td className="py-3 pr-3 text-[#A7AFBD]">{b.user.email}</td>
                          <td className="py-3 pr-3 font-mono text-[10px] uppercase">
                            {b.status}
                          </td>
                          <td className="py-3 text-right font-mono text-white">
                            {formatIDR(b.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Recent Audit Logs */}
            <div className="xl:col-span-5 border border-white/15 bg-[#161616] p-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
                <h2 className="font-serif text-2xl text-white">Audit Log Terbaru</h2>
                <Clock className="w-4 h-4 text-[#E64B33]" />
              </div>

              {data.recentAuditLogs.length === 0 ? (
                <p className="text-sm text-[#A7AFBD] py-6">Belum ada catatan aktivitas.</p>
              ) : (
                <div className="space-y-3">
                  {data.recentAuditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="border border-white/10 bg-[#0D0D0D] px-3.5 py-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#E64B33]">
                          {log.action}
                        </span>
                        <span className="font-mono text-[10px] text-[#A7AFBD]">
                          {new Date(log.createdAt).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="text-[#A7AFBD] mt-1 truncate">
                        {log.entityType} · {log.actor?.email || 'system'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </AdminShell>
  );
}
