'use client';

import { useMemo, useState } from 'react';
import { Armchair, Search, CheckCircle2, Clock } from 'lucide-react';
import { AdminFullReport } from '@/lib/adminReportTypes';
import { formatIDR, formatTimeWIB } from '@/lib/format';

interface BookedSeatsSectionProps {
  report: AdminFullReport;
}

export function BookedSeatsSection({ report }: BookedSeatsSectionProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmed' | 'held'>('all');
  const [showtimeFilter, setShowtimeFilter] = useState<string>('all');

  const filteredSeats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return report.bookedSeats.filter((item) => {
      if (statusFilter !== 'all' && item.seatStatus !== statusFilter) return false;
      if (showtimeFilter !== 'all' && item.showtimeId !== showtimeFilter) return false;
      if (!q) return true;
      return (
        item.seatCode.toLowerCase().includes(q) ||
        item.bookingCode.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.customerEmail.toLowerCase().includes(q) ||
        item.movieTitle.toLowerCase().includes(q) ||
        item.cinemaName.toLowerCase().includes(q)
      );
    });
  }, [report.bookedSeats, search, statusFilter, showtimeFilter]);

  const showtimesWithBookings = useMemo(
    () =>
      report.showtimeOccupancy.filter(
        (st) => st.confirmedSeatsCount > 0 || st.heldSeatsCount > 0
      ),
    [report.showtimeOccupancy]
  );

  const avgOccupancy = useMemo(() => {
    if (report.showtimeOccupancy.length === 0) return 0;
    const sum = report.showtimeOccupancy.reduce((acc, st) => acc + st.occupancyPercent, 0);
    return Math.round(sum / report.showtimeOccupancy.length);
  }, [report.showtimeOccupancy]);

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="border border-white/15 bg-[#161616] p-4 sm:p-5">
          <div className="flex items-center justify-between text-[#A7AFBD] mb-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
              KURSI TERKONFIRMASI (LUNAS)
            </span>
            <CheckCircle2 className="w-4 h-4 text-[#2EAD72]" />
          </div>
          <p className="font-mono text-2xl font-bold text-white">
            {report.summary.ticketsSold} Kursi
          </p>
          <p className="text-xs text-[#A7AFBD] mt-1">
            {report.summary.ticketsUsed} sudah check-in / dipindai
          </p>
        </div>

        <div className="border border-white/15 bg-[#161616] p-4 sm:p-5">
          <div className="flex items-center justify-between text-[#A7AFBD] mb-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
              KURSI SEDANG DITAHAN (PENDING)
            </span>
            <Clock className="w-4 h-4 text-[#E5A93D]" />
          </div>
          <p className="font-mono text-2xl font-bold text-white">
            {report.summary.heldSeatsCount} Kursi
          </p>
          <p className="text-xs text-[#A7AFBD] mt-1">Menunggu penyelesaian pembayaran</p>
        </div>

        <div className="border border-white/15 bg-[#161616] p-4 sm:p-5">
          <div className="flex items-center justify-between text-[#A7AFBD] mb-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
              RATA-RATA OKUPANSI STUDIO
            </span>
            <Armchair className="w-4 h-4 text-[#E64B33]" />
          </div>
          <p className="font-mono text-2xl font-bold text-white">{avgOccupancy}%</p>
          <p className="text-xs text-[#A7AFBD] mt-1">
            {showtimesWithBookings.length} dari {report.showtimeOccupancy.length} jadwal terisi
          </p>
        </div>
      </div>

      {/* Per-Showtime Occupancy Summary */}
      <div className="border border-white/15 bg-[#161616] p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
          <div>
            <h2 className="font-serif text-xl sm:text-2xl text-white">
              Okupansi &amp; Nomor Kursi per Jadwal Tayang
            </h2>
            <p className="text-xs text-[#A7AFBD]">
              Pantau kursi yang sudah terpesan di setiap studio dan sesi tayang
            </p>
          </div>
          <span className="font-mono text-[10px] text-[#A7AFBD]">
            {report.showtimeOccupancy.length} sesi
          </span>
        </div>

        {report.showtimeOccupancy.length === 0 ? (
          <p className="text-sm text-[#A7AFBD] py-6 text-center">
            Belum ada data jadwal tayang.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {report.showtimeOccupancy.slice(0, 12).map((st) => (
              <div
                key={st.showtimeId}
                className="border border-white/10 bg-[#0D0D0D] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-serif text-base text-white">{st.movieTitle}</p>
                    <p className="text-xs text-[#A7AFBD]">
                      {st.cinemaName} ({st.city}) · {st.studioName}
                    </p>
                  </div>
                  <div className="text-right font-mono text-xs shrink-0">
                    <p className="text-white">
                      {new Date(st.startsAt).toLocaleDateString('id-ID')}
                    </p>
                    <p className="text-[#E64B33]">{formatTimeWIB(st.startsAt)}</p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                    <span className="text-[#A7AFBD]">
                      Terisi: <strong className="text-white">{st.confirmedSeatsCount}</strong> /{' '}
                      {st.capacity} kursi
                      {st.heldSeatsCount > 0 ? (
                        <span className="text-[#E5A93D]"> (+{st.heldSeatsCount} held)</span>
                      ) : null}
                    </span>
                    <span className="text-white">{st.occupancyPercent}%</span>
                  </div>
                  <div className="h-2 bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#2EAD72]"
                      style={{ width: `${st.occupancyPercent}%` }}
                    />
                  </div>
                </div>

                {st.bookedSeatCodes.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {st.bookedSeatCodes.map((code) => (
                      <span
                        key={code}
                        className="font-mono text-[10px] px-2 py-0.5 border border-[#2EAD72]/50 bg-[#2EAD72]/15 text-[#DCFCE7]"
                      >
                        {code}
                      </span>
                    ))}
                    {st.heldSeatCodes.map((code) => (
                      <span
                        key={`held-${code}`}
                        className="font-mono text-[10px] px-2 py-0.5 border border-[#E5A93D]/50 bg-[#E5A93D]/15 text-[#FEF3C7]"
                      >
                        {code} (held)
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-[#A7AFBD] italic">
                    Belum ada kursi terpesan pada jadwal ini.
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Detailed Booked Seats Table */}
      <div className="border border-white/15 bg-[#161616] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h2 className="font-serif text-xl sm:text-2xl text-white">
              Daftar Detail Kursi Terpesan
            </h2>
            <p className="text-xs text-[#A7AFBD]">
              Menampilkan {filteredSeats.length} dari {report.bookedSeats.length} kursi
            </p>
          </div>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#A7AFBD] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor kursi (A1), kode booking, nama pemesan, atau film..."
              className="w-full bg-[#0D0D0D] border border-white/20 pl-9 pr-3 py-2 text-xs text-white focus:border-[#E64B33] focus:outline-none"
            />
          </div>

          <select
            value={showtimeFilter}
            onChange={(e) => setShowtimeFilter(e.target.value)}
            className="bg-[#0D0D0D] border border-white/20 px-3 py-2 text-xs text-white focus:border-[#E64B33] focus:outline-none"
          >
            <option value="all">Semua Jadwal</option>
            {showtimesWithBookings.map((st) => (
              <option key={st.showtimeId} value={st.showtimeId}>
                {st.movieTitle} · {st.studioName} ({formatTimeWIB(st.startsAt)})
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'confirmed' | 'held')
            }
            className="bg-[#0D0D0D] border border-white/20 px-3 py-2 text-xs text-white focus:border-[#E64B33] focus:outline-none"
          >
            <option value="all">Semua Status Kursi</option>
            <option value="confirmed">Terkonfirmasi (Lunas)</option>
            <option value="held">Ditahan (Pending)</option>
          </select>
        </div>

        {filteredSeats.length === 0 ? (
          <p className="text-sm text-[#A7AFBD] py-8 text-center">
            Tidak ada data kursi terpesan yang sesuai filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7AFBD]">
                  <th className="py-2.5 pr-3">Kursi</th>
                  <th className="py-2.5 pr-3">Kode Booking</th>
                  <th className="py-2.5 pr-3">Film &amp; Studio</th>
                  <th className="py-2.5 pr-3">Pemesan</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Harga</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredSeats.slice(0, 100).map((s) => (
                  <tr key={s.bookingSeatId} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-3 font-mono">
                      <span className="inline-block px-2 py-0.5 bg-[#E64B33]/15 border border-[#E64B33]/50 text-white font-semibold">
                        {s.seatCode}
                      </span>
                      <span className="ml-1.5 text-[10px] uppercase text-[#A7AFBD]">
                        {s.seatType}
                      </span>
                    </td>
                    <td className="py-3 pr-3 font-mono text-[#E64B33]">
                      <p>{s.bookingCode}</p>
                      {s.ticketCode && (
                        <p className="text-[10px] text-[#A7AFBD]">{s.ticketCode}</p>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <p className="text-white font-medium">{s.movieTitle}</p>
                      <p className="text-[11px] text-[#A7AFBD]">
                        {s.cinemaName} · {s.studioName} · {formatTimeWIB(s.startsAt)}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="text-white">{s.customerName}</p>
                      <p className="text-[11px] text-[#A7AFBD]">{s.customerEmail}</p>
                    </td>
                    <td className="py-3 pr-3 font-mono uppercase text-[10px]">
                      <span
                        className={`px-2 py-0.5 border ${
                          s.seatStatus === 'confirmed'
                            ? 'border-[#2EAD72]/50 text-[#2EAD72]'
                            : 'border-[#E5A93D]/50 text-[#E5A93D]'
                        }`}
                      >
                        {s.seatStatus === 'confirmed' ? 'LUNAS' : 'DITAHAN'}
                      </span>
                    </td>
                    <td className="py-3 text-right font-mono text-white">
                      {formatIDR(s.priceSnapshot)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
