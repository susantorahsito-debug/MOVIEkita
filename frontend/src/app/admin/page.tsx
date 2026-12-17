'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  TrendingUp,
  Tag,
  Film,
  Armchair,
  Download,
  RefreshCw,
  AlertCircle,
  Receipt,
  Building2,
  QrCode,
  Calendar,
} from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { formatIDR } from '@/lib/format';
import {
  AdminFullReport,
  SimpleCinemaOption,
  SimpleMovieOption,
  SimpleStudioOption,
} from '@/lib/adminReportTypes';
import { downloadFullAdminRecapCsv } from '@/lib/adminReportExport';
import { AdminShell } from '@/components/layout/AdminShell';
import { RevenueReportSection } from '@/components/admin/RevenueReportSection';
import { TicketPricingSection } from '@/components/admin/TicketPricingSection';
import { MovieAndScheduleSection } from '@/components/admin/MovieAndScheduleSection';
import { BookedSeatsSection } from '@/components/admin/BookedSeatsSection';
import { FullReportDownloadSection } from '@/components/admin/FullReportDownloadSection';

type AdminTab = 'revenue' | 'pricing' | 'movies' | 'seats' | 'recap';

const TABS: Array<{
  id: AdminTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'revenue', label: 'Laporan Pemasukan', shortLabel: 'Pemasukan', icon: TrendingUp },
  { id: 'pricing', label: 'Input Harga Tiket', shortLabel: 'Harga Tiket', icon: Tag },
  { id: 'movies', label: 'Input Film & Jadwal', shortLabel: 'Film & Jadwal', icon: Film },
  { id: 'seats', label: 'Laporan Kursi Terpesan', shortLabel: 'Kursi Terpesan', icon: Armchair },
  { id: 'recap', label: 'Unduh Rekap Lengkap', shortLabel: 'Unduh Rekap', icon: Download },
];

function getWibDateKey(offsetDays = 0): string {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000 + offsetDays * 86_400_000);
  return wib.toISOString().slice(0, 10);
}

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState<AdminTab>('revenue');

  // Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [movieFilter, setMovieFilter] = useState('');
  const [cinemaFilter, setCinemaFilter] = useState('');

  // Data
  const [report, setReport] = useState<AdminFullReport | null>(null);
  const [movies, setMovies] = useState<SimpleMovieOption[]>([]);
  const [cinemas, setCinemas] = useState<SimpleCinemaOption[]>([]);
  const [studios, setStudios] = useState<SimpleStudioOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      if (movieFilter) params.set('movieId', movieFilter);
      if (cinemaFilter) params.set('cinemaId', cinemaFilter);

      const queryStr = params.toString();
      const [reportRes, moviesRes, cinemasRes, studiosRes] = await Promise.all([
        apiFetch<AdminFullReport>(
          `/admin/reports/full${queryStr ? `?${queryStr}` : ''}`
        ),
        apiFetch<{ items: SimpleMovieOption[] }>('/admin/movies?limit=50'),
        apiFetch<{ items: SimpleCinemaOption[] }>('/admin/cinemas'),
        apiFetch<{ items: SimpleStudioOption[] }>('/admin/studios'),
      ]);

      setReport(reportRes);
      setMovies(moviesRes.items);
      setCinemas(cinemasRes.items);
      setStudios(studiosRes.items);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(
          'Gagal memuat data dashboard admin. Pastikan server backend dan Firestore aktif.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, movieFilter, cinemaFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const applyPreset = (preset: 'all' | 'today' | '7d' | '30d') => {
    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
    } else if (preset === 'today') {
      const today = getWibDateKey(0);
      setStartDate(today);
      setEndDate(today);
    } else if (preset === '7d') {
      setStartDate(getWibDateKey(-6));
      setEndDate(getWibDateKey(0));
    } else if (preset === '30d') {
      setStartDate(getWibDateKey(-29));
      setEndDate(getWibDateKey(0));
    }
  };

  return (
    <AdminShell
      title="Dashboard Admin"
      subtitle="PANEL KENDALI & LAPORAN · MOVIEKITA"
      actions={
        <div className="flex flex-wrap items-center gap-2.5">
          {report && (
            <button
              type="button"
              onClick={() => downloadFullAdminRecapCsv(report)}
              className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.15em] px-4 py-2 bg-[#E64B33] text-white hover:bg-[#F04438] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              UNDUH REKAP
            </button>
          )}
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.15em] px-4 py-2 border border-white/25 hover:border-[#E64B33] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            REFRESH
          </button>
        </div>
      }
    >
      {errorMsg && (
        <div
          role="alert"
          className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-[#E05252] bg-[#E05252]/10 px-4 py-3 text-sm"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#E05252] shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={loadAll}
            className="font-mono text-[10px] uppercase tracking-[0.16em] px-3 py-1.5 border border-white/25 cursor-pointer self-start sm:self-auto"
          >
            COBA LAGI
          </button>
        </div>
      )}

      {/* Top Overview KPI Cards */}
      {loading && !report ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 bg-white/10 border border-white/10" />
          ))}
        </div>
      ) : report ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          <div className="border border-white/15 bg-[#161616] p-4 sm:p-5">
            <div className="flex items-center justify-between text-[#A7AFBD] mb-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                PEMASUKAN TIKET
              </span>
              <Receipt className="w-4 h-4 text-[#2EAD72]" />
            </div>
            <p className="font-mono text-xl sm:text-2xl font-bold text-white">
              {formatIDR(report.summary.totalRevenue)}
            </p>
            <p className="text-xs text-[#A7AFBD] mt-1">
              {report.summary.paidBookingsCount} dari {report.summary.totalBookingsCount} transaksi
            </p>
          </div>

          <div className="border border-white/15 bg-[#161616] p-4 sm:p-5">
            <div className="flex items-center justify-between text-[#A7AFBD] mb-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                KURSI TERPESAN
              </span>
              <Armchair className="w-4 h-4 text-[#E64B33]" />
            </div>
            <p className="font-mono text-xl sm:text-2xl font-bold text-white">
              {report.summary.ticketsSold} Lunas
            </p>
            <p className="text-xs text-[#A7AFBD] mt-1">
              +{report.summary.heldSeatsCount} kursi sedang ditahan
            </p>
          </div>

          <div className="border border-white/15 bg-[#161616] p-4 sm:p-5">
            <div className="flex items-center justify-between text-[#A7AFBD] mb-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                FILM &amp; JADWAL AKTIF
              </span>
              <Building2 className="w-4 h-4 text-[#E5A93D]" />
            </div>
            <p className="font-mono text-xl sm:text-2xl font-bold text-white">
              {report.summary.nowShowingMovies} Film · {report.summary.activeShowtimes} Sesi
            </p>
            <p className="text-xs text-[#A7AFBD] mt-1">
              Di {report.summary.totalCinemas} bioskop aktif
            </p>
          </div>

          <div className="border border-white/15 bg-[#161616] p-4 sm:p-5">
            <div className="flex items-center justify-between text-[#A7AFBD] mb-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                CHECK-IN E-TIKET
              </span>
              <QrCode className="w-4 h-4 text-[#2EAD72]" />
            </div>
            <p className="font-mono text-xl sm:text-2xl font-bold text-white">
              {report.summary.ticketsUsed} / {report.summary.ticketsSold}
            </p>
            <p className="text-xs text-[#A7AFBD] mt-1">E-tiket sudah dipindai</p>
          </div>
        </div>
      ) : null}

      {/* Simple Responsive Filter Bar */}
      <div className="border border-white/15 bg-[#121214] p-4 mb-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A7AFBD]">
            <Calendar className="w-3.5 h-3.5 text-[#E64B33]" />
            FILTER PERIODE &amp; DATA
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'Semua' },
              { id: 'today', label: 'Hari Ini' },
              { id: '7d', label: '7 Hari' },
              { id: '30d', label: '30 Hari' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id as 'all' | 'today' | '7d' | '30d')}
                className="font-mono text-[10px] uppercase tracking-[0.12em] px-2.5 py-1 border border-white/15 bg-[#161616] text-[#A7AFBD] hover:border-[#E64B33] hover:text-white cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-mono text-[10px] text-[#A7AFBD] mb-1">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white focus:border-[#E64B33] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] text-[#A7AFBD] mb-1">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white focus:border-[#E64B33] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] text-[#A7AFBD] mb-1">
              Filter Film
            </label>
            <select
              value={movieFilter}
              onChange={(e) => setMovieFilter(e.target.value)}
              className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white focus:border-[#E64B33] focus:outline-none"
            >
              <option value="">Semua Film</option>
              {movies.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] text-[#A7AFBD] mb-1">
              Filter Bioskop
            </label>
            <select
              value={cinemaFilter}
              onChange={(e) => setCinemaFilter(e.target.value)}
              className="w-full bg-[#0D0D0D] border border-white/20 px-3 py-2 text-white focus:border-[#E64B33] focus:outline-none"
            >
              <option value="">Semua Bioskop</option>
              {cinemas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.city} · {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Responsive Feature Tabs */}
      <div
        role="tablist"
        aria-label="Menu Dashboard Admin"
        className="flex gap-2 overflow-x-auto pb-2 mb-6 border-b border-white/10"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] px-4 py-2.5 border transition-colors cursor-pointer ${
                isActive
                  ? 'border-[#E64B33] bg-[#E64B33]/15 text-white'
                  : 'border-white/10 bg-[#161616] text-[#A7AFBD] hover:border-white/30 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 text-[#E64B33]" />
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {loading && !report ? (
        <div className="h-72 bg-white/10 animate-pulse border border-white/10" />
      ) : report ? (
        <div>
          {activeTab === 'revenue' && <RevenueReportSection report={report} />}

          {activeTab === 'pricing' && (
            <TicketPricingSection
              showtimes={report.showtimeOccupancy}
              movies={movies}
              cinemas={cinemas}
              studios={studios}
              onUpdated={loadAll}
            />
          )}

          {activeTab === 'movies' && (
            <MovieAndScheduleSection
              movies={movies}
              studios={studios}
              showtimes={report.showtimeOccupancy}
              onCreated={loadAll}
            />
          )}

          {activeTab === 'seats' && <BookedSeatsSection report={report} />}

          {activeTab === 'recap' && <FullReportDownloadSection report={report} />}
        </div>
      ) : null}
    </AdminShell>
  );
}
