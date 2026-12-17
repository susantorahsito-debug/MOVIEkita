'use client';

import { TrendingUp, Ticket, Wallet, Building2, Film } from 'lucide-react';
import { AdminFullReport } from '@/lib/adminReportTypes';
import { formatIDR } from '@/lib/format';

interface RevenueReportSectionProps {
  report: AdminFullReport;
}

export function RevenueReportSection({ report }: RevenueReportSectionProps) {
  const { summary, revenueByDate, revenueByMovie, revenueByCinema } = report;
  const maxDailyRevenue = Math.max(1, ...revenueByDate.map((d) => d.revenue));

  return (
    <div className="space-y-6">
      {/* Sub-KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-white/15 bg-[#161616] p-4 sm:p-5">
          <div className="flex items-center justify-between text-[#A7AFBD] mb-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
              TOTAL PEMASUKAN LUNAS
            </span>
            <Wallet className="w-4 h-4 text-[#2EAD72]" />
          </div>
          <p className="font-mono text-xl sm:text-2xl font-bold text-white">
            {formatIDR(summary.totalRevenue)}
          </p>
          <p className="text-xs text-[#A7AFBD] mt-1">
            {summary.paidBookingsCount} transaksi lunas
          </p>
        </div>

        <div className="border border-white/15 bg-[#161616] p-4 sm:p-5">
          <div className="flex items-center justify-between text-[#A7AFBD] mb-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
              SUBTOTAL TIKET &amp; ADMIN
            </span>
            <TrendingUp className="w-4 h-4 text-[#E64B33]" />
          </div>
          <p className="font-mono text-xl sm:text-2xl font-bold text-white">
            {formatIDR(summary.totalTicketSubtotal)}
          </p>
          <p className="text-xs text-[#A7AFBD] mt-1">
            Biaya admin: {formatIDR(summary.totalAdminFee)}
          </p>
        </div>

        <div className="border border-white/15 bg-[#161616] p-4 sm:p-5">
          <div className="flex items-center justify-between text-[#A7AFBD] mb-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
              TIKET TERJUAL
            </span>
            <Ticket className="w-4 h-4 text-[#E5A93D]" />
          </div>
          <p className="font-mono text-xl sm:text-2xl font-bold text-white">
            {summary.ticketsSold} Kursi
          </p>
          <p className="text-xs text-[#A7AFBD] mt-1">
            {summary.ticketsUsed} e-tiket sudah dipindai
          </p>
        </div>

        <div className="border border-white/15 bg-[#161616] p-4 sm:p-5">
          <div className="flex items-center justify-between text-[#A7AFBD] mb-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
              RATA-RATA HARGA TIKET
            </span>
            <TrendingUp className="w-4 h-4 text-[#2EAD72]" />
          </div>
          <p className="font-mono text-xl sm:text-2xl font-bold text-white">
            {formatIDR(summary.averageTicketPrice)}
          </p>
          <p className="text-xs text-[#A7AFBD] mt-1">
            Pending: {summary.pendingBookingsCount} · Batal: {summary.cancelledOrExpiredCount}
          </p>
        </div>
      </div>

      {/* Daily Revenue Chart */}
      <div className="border border-white/15 bg-[#161616] p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3 mb-5">
          <div>
            <h2 className="font-serif text-xl sm:text-2xl text-white">
              Tren Pemasukan Harian
            </h2>
            <p className="text-xs text-[#A7AFBD]">
              Pemasukan tiket lunas berdasarkan tanggal transaksi (WIB)
            </p>
          </div>
          <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#A7AFBD]">
            {revenueByDate.length} hari tercatat
          </span>
        </div>

        {revenueByDate.length === 0 ? (
          <p className="text-sm text-[#A7AFBD] py-8 text-center">
            Belum ada pemasukan tiket pada periode filter ini.
          </p>
        ) : (
          <div className="space-y-3">
            {revenueByDate.slice(-14).map((item) => {
              const pct = Math.max(4, Math.round((item.revenue / maxDailyRevenue) * 100));
              return (
                <div
                  key={item.date}
                  className="grid grid-cols-12 items-center gap-3 text-xs"
                >
                  <div className="col-span-4 sm:col-span-2 font-mono text-[#A7AFBD]">
                    {item.date}
                  </div>
                  <div className="col-span-8 sm:col-span-6">
                    <div className="h-6 bg-[#0D0D0D] border border-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#E64B33] to-[#F59E0B] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <div className="col-span-12 sm:col-span-4 flex items-center justify-between sm:justify-end gap-3 font-mono">
                    <span className="text-[11px] text-[#A7AFBD]">
                      {item.ticketsSold} tiket ({item.bookings} trx)
                    </span>
                    <span className="text-white font-semibold">
                      {formatIDR(item.revenue)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Revenue by Movie & Revenue by Cinema */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="border border-white/15 bg-[#161616] p-5 sm:p-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
            <h2 className="font-serif text-xl text-white flex items-center gap-2">
              <Film className="w-4 h-4 text-[#E64B33]" />
              Pemasukan per Film
            </h2>
            <span className="font-mono text-[10px] text-[#A7AFBD]">
              {revenueByMovie.length} film
            </span>
          </div>

          {revenueByMovie.length === 0 ? (
            <p className="text-sm text-[#A7AFBD] py-6">Belum ada penjualan film.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7AFBD]">
                    <th className="py-2 pr-3">Film</th>
                    <th className="py-2 pr-3 text-right">Tiket</th>
                    <th className="py-2 text-right">Pemasukan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {revenueByMovie.map((m) => (
                    <tr key={m.movieId}>
                      <td className="py-2.5 pr-3">
                        <p className="text-white font-medium">{m.title}</p>
                        <p className="text-[11px] text-[#A7AFBD]">{m.genre}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-[#A7AFBD]">
                        {m.ticketsSold}
                      </td>
                      <td className="py-2.5 text-right font-mono text-white font-medium">
                        {formatIDR(m.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="border border-white/15 bg-[#161616] p-5 sm:p-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
            <h2 className="font-serif text-xl text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#E5A93D]" />
              Pemasukan per Bioskop
            </h2>
            <span className="font-mono text-[10px] text-[#A7AFBD]">
              {revenueByCinema.length} bioskop
            </span>
          </div>

          {revenueByCinema.length === 0 ? (
            <p className="text-sm text-[#A7AFBD] py-6">Belum ada penjualan bioskop.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7AFBD]">
                    <th className="py-2 pr-3">Bioskop</th>
                    <th className="py-2 pr-3 text-right">Tiket</th>
                    <th className="py-2 text-right">Pemasukan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {revenueByCinema.map((c) => (
                    <tr key={c.cinemaId}>
                      <td className="py-2.5 pr-3">
                        <p className="text-white font-medium">{c.name}</p>
                        <p className="text-[11px] text-[#A7AFBD]">{c.city}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono text-[#A7AFBD]">
                        {c.ticketsSold}
                      </td>
                      <td className="py-2.5 text-right font-mono text-white font-medium">
                        {formatIDR(c.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
