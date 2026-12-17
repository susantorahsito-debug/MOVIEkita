'use client';

import {
  FileSpreadsheet,
  Printer,
  Download,
  TrendingUp,
  Armchair,
  FileCheck2,
} from 'lucide-react';
import { AdminFullReport } from '@/lib/adminReportTypes';
import {
  downloadBookedSeatsCsv,
  downloadFullAdminRecapCsv,
  downloadRevenueReportCsv,
  openPrintableAdminReport,
} from '@/lib/adminReportExport';
import { formatIDR } from '@/lib/format';

interface FullReportDownloadSectionProps {
  report: AdminFullReport;
}

export function FullReportDownloadSection({
  report,
}: FullReportDownloadSectionProps) {
  const periodLabel =
    report.filters.startDate || report.filters.endDate
      ? `${report.filters.startDate || 'Awal'} s/d ${report.filters.endDate || 'Sekarang'}`
      : 'Semua Waktu';

  return (
    <div className="space-y-6">
      {/* Primary Complete Recap Card */}
      <div className="border border-[#E64B33]/40 bg-[#161616] p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#E64B33]">
              REKAP LENGKAP ADMIN · PERIODE: {periodLabel}
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl text-white">
              Unduh Rekap Laporan Lengkap Operasional
            </h2>
            <p className="text-sm text-[#A7AFBD]">
              Berisi ringkasan pemasukan penjualan tiket, tren harian, performa per film &amp; bioskop, daftar harga &amp; okupansi jadwal tayang, detail kursi terpesan, serta seluruh riwayat transaksi sesuai filter aktif.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              type="button"
              onClick={() => downloadFullAdminRecapCsv(report)}
              className="inline-flex items-center justify-center gap-2 font-mono text-xs uppercase tracking-[0.15em] px-5 py-3 bg-[#E64B33] text-white hover:bg-[#F04438] cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              UNDUH REKAP (.CSV / EXCEL)
            </button>

            <button
              type="button"
              onClick={() => openPrintableAdminReport(report)}
              className="inline-flex items-center justify-center gap-2 font-mono text-xs uppercase tracking-[0.15em] px-5 py-3 border border-white/25 bg-[#0D0D0D] text-white hover:border-[#E64B33] cursor-pointer"
            >
              <Printer className="w-4 h-4 text-[#E64B33]" />
              CETAK / SIMPAN PDF
            </button>
          </div>
        </div>
      </div>

      {/* Individual Export Options */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border border-white/15 bg-[#161616] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#2EAD72]">
              <TrendingUp className="w-4 h-4" />
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                EKSPOR KHUSUS PEMASUKAN
              </span>
            </div>
            <h3 className="font-serif text-xl text-white">
              Laporan Pemasukan Penjualan Tiket (.CSV)
            </h3>
            <p className="text-xs text-[#A7AFBD]">
              Mencakup total pemasukan ({formatIDR(report.summary.totalRevenue)}), rincian harian ({report.revenueByDate.length} hari), pemasukan per film ({report.revenueByMovie.length} film), dan per bioskop ({report.revenueByCinema.length} bioskop).
            </p>
          </div>

          <button
            type="button"
            onClick={() => downloadRevenueReportCsv(report)}
            className="inline-flex items-center justify-center gap-2 font-mono text-[11px] uppercase tracking-[0.15em] px-4 py-2.5 border border-white/25 hover:border-[#2EAD72] text-white cursor-pointer self-start"
          >
            <Download className="w-3.5 h-3.5 text-[#2EAD72]" />
            UNDUH LAPORAN PEMASUKAN
          </button>
        </div>

        <div className="border border-white/15 bg-[#161616] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#E5A93D]">
              <Armchair className="w-4 h-4" />
              <span className="font-mono text-[10px] uppercase tracking-[0.16em]">
                EKSPOR KHUSUS KURSI
              </span>
            </div>
            <h3 className="font-serif text-xl text-white">
              Laporan Kursi Terpesan (.CSV)
            </h3>
            <p className="text-xs text-[#A7AFBD]">
              Mencakup daftar lengkap {report.bookedSeats.length} kursi terpesan beserta kode booking, tipe kursi (Regular/VIP), harga, nama &amp; email pemesan, studio, dan status e-tiket.
            </p>
          </div>

          <button
            type="button"
            onClick={() => downloadBookedSeatsCsv(report)}
            className="inline-flex items-center justify-center gap-2 font-mono text-[11px] uppercase tracking-[0.15em] px-4 py-2.5 border border-white/25 hover:border-[#E5A93D] text-white cursor-pointer self-start"
          >
            <Download className="w-3.5 h-3.5 text-[#E5A93D]" />
            UNDUH LAPORAN KURSI
          </button>
        </div>
      </div>

      {/* Recap Preview Checklist */}
      <div className="border border-white/15 bg-[#161616] p-5 sm:p-6">
        <div className="flex items-center gap-2 border-b border-white/10 pb-3 mb-4">
          <FileCheck2 className="w-4 h-4 text-[#E64B33]" />
          <h3 className="font-serif text-xl text-white">Ringkasan Isi Rekap Saat Ini</h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
          <div className="border border-white/10 bg-[#0D0D0D] p-3">
            <p className="font-mono text-[10px] text-[#A7AFBD]">PEMASUKAN</p>
            <p className="font-mono text-sm font-bold text-white mt-1">
              {formatIDR(report.summary.totalRevenue)}
            </p>
          </div>
          <div className="border border-white/10 bg-[#0D0D0D] p-3">
            <p className="font-mono text-[10px] text-[#A7AFBD]">TRANSAKSI</p>
            <p className="font-mono text-sm font-bold text-white mt-1">
              {report.transactions.length} data
            </p>
          </div>
          <div className="border border-white/10 bg-[#0D0D0D] p-3">
            <p className="font-mono text-[10px] text-[#A7AFBD]">KURSI TERPESAN</p>
            <p className="font-mono text-sm font-bold text-white mt-1">
              {report.bookedSeats.length} kursi
            </p>
          </div>
          <div className="border border-white/10 bg-[#0D0D0D] p-3">
            <p className="font-mono text-[10px] text-[#A7AFBD]">JADWAL TAYANG</p>
            <p className="font-mono text-sm font-bold text-white mt-1">
              {report.showtimeOccupancy.length} sesi
            </p>
          </div>
          <div className="border border-white/10 bg-[#0D0D0D] p-3">
            <p className="font-mono text-[10px] text-[#A7AFBD]">FILM TERJUAL</p>
            <p className="font-mono text-sm font-bold text-white mt-1">
              {report.revenueByMovie.length} film
            </p>
          </div>
          <div className="border border-white/10 bg-[#0D0D0D] p-3">
            <p className="font-mono text-[10px] text-[#A7AFBD]">BIOSKOP AKTIF</p>
            <p className="font-mono text-sm font-bold text-white mt-1">
              {report.summary.totalCinemas} lokasi
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
