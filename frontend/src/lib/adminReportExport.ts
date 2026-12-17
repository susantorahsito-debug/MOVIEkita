import { AdminFullReport } from './adminReportTypes';
import { formatIDR, formatTimeWIB } from './format';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvContent(rows: Array<Array<string | number | null | undefined>>): string {
  return '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatDateId(isoOrDate: string): string {
  const d = isoOrDate.length === 10 ? new Date(`${isoOrDate}T12:00:00+07:00`) : new Date(isoOrDate);
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  });
}

function fileDateStamp(): string {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

export function downloadRevenueReportCsv(report: AdminFullReport) {
  const rows: Array<Array<string | number | null | undefined>> = [
    ['LAPORAN PEMASUKAN PENJUALAN TIKET - MOVIEKITA'],
    ['Dibuat Pada', new Date(report.generatedAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })],
    [
      'Periode',
      report.filters.startDate || report.filters.endDate
        ? `${report.filters.startDate || 'Awal'} s/d ${report.filters.endDate || 'Sekarang'}`
        : 'Semua Waktu',
    ],
    [],
    ['RINGKASAN PEMASUKAN'],
    ['Total Pemasukan (IDR)', report.summary.totalRevenue],
    ['Subtotal Tiket (IDR)', report.summary.totalTicketSubtotal],
    ['Biaya Admin (IDR)', report.summary.totalAdminFee],
    ['Transaksi Lunas', report.summary.paidBookingsCount],
    ['Total Tiket Terjual', report.summary.ticketsSold],
    ['Rata-rata Harga Tiket (IDR)', report.summary.averageTicketPrice],
    [],
    ['PEMASUKAN HARIAN'],
    ['Tanggal', 'Jumlah Transaksi', 'Tiket Terjual', 'Subtotal Tiket (IDR)', 'Total Pemasukan (IDR)'],
    ...report.revenueByDate.map((r) => [r.date, r.bookings, r.ticketsSold, r.subtotal, r.revenue]),
    [],
    ['PEMASUKAN PER FILM'],
    ['Judul Film', 'Genre', 'Transaksi Lunas', 'Tiket Terjual', 'Total Pemasukan (IDR)'],
    ...report.revenueByMovie.map((m) => [m.title, m.genre, m.bookings, m.ticketsSold, m.revenue]),
    [],
    ['PEMASUKAN PER BIOSKOP'],
    ['Bioskop', 'Kota', 'Transaksi Lunas', 'Tiket Terjual', 'Total Pemasukan (IDR)'],
    ...report.revenueByCinema.map((c) => [c.name, c.city, c.bookings, c.ticketsSold, c.revenue]),
  ];

  triggerFileDownload(
    `MOVIEkita-Laporan-Pemasukan-${fileDateStamp()}.csv`,
    buildCsvContent(rows),
    'text/csv;charset=utf-8;'
  );
}

export function downloadBookedSeatsCsv(report: AdminFullReport) {
  const rows: Array<Array<string | number | null | undefined>> = [
    ['LAPORAN KURSI TERPESAN - MOVIEKITA'],
    ['Dibuat Pada', new Date(report.generatedAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })],
    ['Total Kursi Terkonfirmasi', report.summary.ticketsSold],
    ['Total Kursi Ditahan (Pending)', report.summary.heldSeatsCount],
    [],
    [
      'Kode Booking',
      'Status Booking',
      'Kode Kursi',
      'Tipe Kursi',
      'Status Kursi',
      'Harga Kursi (IDR)',
      'Film',
      'Bioskop',
      'Kota',
      'Studio',
      'Tanggal Tayang',
      'Jam Tayang',
      'Nama Pemesan',
      'Email Pemesan',
      'Kode E-Tiket',
      'Status E-Tiket',
    ],
    ...report.bookedSeats.map((s) => [
      s.bookingCode,
      s.bookingStatus,
      s.seatCode,
      s.seatType.toUpperCase(),
      s.seatStatus,
      s.priceSnapshot,
      s.movieTitle,
      s.cinemaName,
      s.city,
      s.studioName,
      formatDateId(s.startsAt),
      formatTimeWIB(s.startsAt),
      s.customerName,
      s.customerEmail,
      s.ticketCode || '-',
      s.ticketStatus || '-',
    ]),
  ];

  triggerFileDownload(
    `MOVIEkita-Laporan-Kursi-Terpesan-${fileDateStamp()}.csv`,
    buildCsvContent(rows),
    'text/csv;charset=utf-8;'
  );
}

export function downloadFullAdminRecapCsv(report: AdminFullReport) {
  const rows: Array<Array<string | number | null | undefined>> = [
    ['REKAP LAPORAN LENGKAP ADMIN - MOVIEKITA'],
    ['Dibuat Pada', new Date(report.generatedAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })],
    [
      'Periode Filter',
      report.filters.startDate || report.filters.endDate
        ? `${report.filters.startDate || 'Awal'} s/d ${report.filters.endDate || 'Sekarang'}`
        : 'Semua Waktu',
    ],
    [],
    ['1. RINGKASAN EKSEKUTIF'],
    ['Metrik', 'Nilai'],
    ['Total Pemasukan Lunas (IDR)', report.summary.totalRevenue],
    ['Subtotal Penjualan Tiket (IDR)', report.summary.totalTicketSubtotal],
    ['Total Biaya Admin (IDR)', report.summary.totalAdminFee],
    ['Total Transaksi', report.summary.totalBookingsCount],
    ['Transaksi Lunas', report.summary.paidBookingsCount],
    ['Transaksi Menunggu Bayar', report.summary.pendingBookingsCount],
    ['Transaksi Batal/Kadaluarsa/Gagal', report.summary.cancelledOrExpiredCount],
    ['Total Kursi Terjual (Confirmed)', report.summary.ticketsSold],
    ['Total E-Tiket Sudah Dipindai', report.summary.ticketsUsed],
    ['Kursi Sedang Ditahan (Held)', report.summary.heldSeatsCount],
    ['Rata-rata Harga Tiket (IDR)', report.summary.averageTicketPrice],
    ['Film Sedang Tayang / Total Film', `${report.summary.nowShowingMovies} / ${report.summary.totalMovies}`],
    ['Jadwal Aktif Mendatang', report.summary.activeShowtimes],
    ['Bioskop Aktif', report.summary.totalCinemas],
    [],
    ['2. PEMASUKAN HARIAN'],
    ['Tanggal', 'Transaksi Lunas', 'Tiket Terjual', 'Subtotal Tiket (IDR)', 'Total Pemasukan (IDR)'],
    ...report.revenueByDate.map((r) => [r.date, r.bookings, r.ticketsSold, r.subtotal, r.revenue]),
    [],
    ['3. PEMASUKAN PER FILM'],
    ['Film', 'Genre', 'Transaksi Lunas', 'Tiket Terjual', 'Total Pemasukan (IDR)'],
    ...report.revenueByMovie.map((m) => [m.title, m.genre, m.bookings, m.ticketsSold, m.revenue]),
    [],
    ['4. PEMASUKAN PER BIOSKOP'],
    ['Bioskop', 'Kota', 'Transaksi Lunas', 'Tiket Terjual', 'Total Pemasukan (IDR)'],
    ...report.revenueByCinema.map((c) => [c.name, c.city, c.bookings, c.ticketsSold, c.revenue]),
    [],
    ['5. OKUPANSI & HARGA TIKET PER JADWAL TAYANG'],
    [
      'Film',
      'Bioskop',
      'Kota',
      'Studio',
      'Tanggal',
      'Jam',
      'Harga Dasar (IDR)',
      'Status',
      'Kursi Terpesan',
      'Kursi Ditahan',
      'Kapasitas',
      'Okupansi (%)',
      'Daftar Kursi Terpesan',
    ],
    ...report.showtimeOccupancy.map((st) => [
      st.movieTitle,
      st.cinemaName,
      st.city,
      st.studioName,
      formatDateId(st.startsAt),
      formatTimeWIB(st.startsAt),
      st.basePrice,
      st.status,
      st.confirmedSeatsCount,
      st.heldSeatsCount,
      st.capacity,
      `${st.occupancyPercent}%`,
      st.bookedSeatCodes.join(' ') || '-',
    ]),
    [],
    ['6. DETAIL KURSI TERPESAN'],
    [
      'Kode Booking',
      'Kode Kursi',
      'Tipe',
      'Status Kursi',
      'Harga (IDR)',
      'Film',
      'Bioskop',
      'Studio',
      'Jadwal',
      'Pemesan',
      'Email',
      'Kode Tiket',
    ],
    ...report.bookedSeats.map((s) => [
      s.bookingCode,
      s.seatCode,
      s.seatType.toUpperCase(),
      s.seatStatus,
      s.priceSnapshot,
      s.movieTitle,
      s.cinemaName,
      s.studioName,
      `${formatDateId(s.startsAt)} ${formatTimeWIB(s.startsAt)}`,
      s.customerName,
      s.customerEmail,
      s.ticketCode || '-',
    ]),
    [],
    ['7. DAFTAR TRANSAKSI'],
    [
      'Kode Booking',
      'Waktu Transaksi',
      'Nama Pemesan',
      'Email',
      'Film',
      'Bioskop',
      'Studio',
      'Kursi',
      'Jumlah Kursi',
      'Subtotal (IDR)',
      'Biaya Admin (IDR)',
      'Total (IDR)',
      'Status',
      'Metode Pembayaran',
    ],
    ...report.transactions.map((t) => [
      t.bookingCode,
      new Date(t.createdAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }),
      t.customerName,
      t.customerEmail,
      t.movieTitle,
      t.cinemaName,
      t.studioName,
      t.seats.join(' ') || '-',
      t.seatCount,
      t.subtotal,
      t.adminFee,
      t.total,
      t.status,
      t.paymentMethod,
    ]),
  ];

  triggerFileDownload(
    `MOVIEkita-Rekap-Lengkap-Admin-${fileDateStamp()}.csv`,
    buildCsvContent(rows),
    'text/csv;charset=utf-8;'
  );
}

function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function openPrintableAdminReport(report: AdminFullReport) {
  const periodLabel =
    report.filters.startDate || report.filters.endDate
      ? `${report.filters.startDate || 'Awal'} s/d ${report.filters.endDate || 'Sekarang'}`
      : 'Semua Waktu';

  const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Rekap Laporan Lengkap Admin - MOVIEkita</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111; margin: 24px; font-size: 12px; line-height: 1.45; }
    h1 { margin: 0 0 4px; font-size: 20px; }
    h2 { margin: 22px 0 8px; font-size: 14px; border-bottom: 2px solid #111; padding-bottom: 4px; text-transform: uppercase; letter-spacing: 0.06em; }
    .meta { color: #555; font-size: 11px; margin-bottom: 16px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
    .card { border: 1px solid #ddd; padding: 10px; background: #fafafa; }
    .card-label { font-size: 10px; text-transform: uppercase; color: #666; }
    .card-val { font-size: 16px; font-weight: 700; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11px; }
    th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f2f2f2; font-weight: 600; }
    .right { text-align: right; }
    .print-btn { padding: 8px 14px; background: #E64B33; color: #fff; border: none; cursor: pointer; font-weight: 600; margin-bottom: 16px; }
    @media print { .print-btn { display: none; } body { margin: 10px; } }
  </style>
</head>
<body>
  <button class="print-btn" onclick="window.print()">Cetak / Simpan sebagai PDF</button>
  <h1>Rekap Laporan Lengkap Admin — MOVIEkita</h1>
  <div class="meta">
    Periode: <strong>${escapeHtml(periodLabel)}</strong> ·
    Dicetak: ${escapeHtml(new Date(report.generatedAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }))} WIB
  </div>

  <div class="grid">
    <div class="card">
      <div class="card-label">Total Pemasukan (Lunas)</div>
      <div class="card-val">${escapeHtml(formatIDR(report.summary.totalRevenue))}</div>
    </div>
    <div class="card">
      <div class="card-label">Tiket Terjual (Lunas)</div>
      <div class="card-val">${report.summary.ticketsSold} Kursi</div>
    </div>
    <div class="card">
      <div class="card-label">Transaksi Lunas / Total</div>
      <div class="card-val">${report.summary.paidBookingsCount} / ${report.summary.totalBookingsCount}</div>
    </div>
    <div class="card">
      <div class="card-label">Rata-rata Harga Tiket</div>
      <div class="card-val">${escapeHtml(formatIDR(report.summary.averageTicketPrice))}</div>
    </div>
  </div>

  <h2>1. Pemasukan per Film</h2>
  <table>
    <thead><tr><th>Film</th><th>Genre</th><th class="right">Transaksi</th><th class="right">Tiket Terjual</th><th class="right">Pemasukan</th></tr></thead>
    <tbody>
      ${
        report.revenueByMovie.length === 0
          ? '<tr><td colspan="5">Belum ada data pemasukan film.</td></tr>'
          : report.revenueByMovie
              .map(
                (m) =>
                  `<tr><td>${escapeHtml(m.title)}</td><td>${escapeHtml(m.genre)}</td><td class="right">${m.bookings}</td><td class="right">${m.ticketsSold}</td><td class="right">${escapeHtml(formatIDR(m.revenue))}</td></tr>`
              )
              .join('')
      }
    </tbody>
  </table>

  <h2>2. Pemasukan per Bioskop</h2>
  <table>
    <thead><tr><th>Bioskop</th><th>Kota</th><th class="right">Transaksi</th><th class="right">Tiket Terjual</th><th class="right">Pemasukan</th></tr></thead>
    <tbody>
      ${
        report.revenueByCinema.length === 0
          ? '<tr><td colspan="5">Belum ada data pemasukan bioskop.</td></tr>'
          : report.revenueByCinema
              .map(
                (c) =>
                  `<tr><td>${escapeHtml(c.name)}</td><td>${escapeHtml(c.city)}</td><td class="right">${c.bookings}</td><td class="right">${c.ticketsSold}</td><td class="right">${escapeHtml(formatIDR(c.revenue))}</td></tr>`
              )
              .join('')
      }
    </tbody>
  </table>

  <h2>3. Okupansi & Kursi Terpesan per Jadwal</h2>
  <table>
    <thead><tr><th>Film</th><th>Bioskop & Studio</th><th>Jadwal</th><th class="right">Harga</th><th class="right">Terisi</th><th>Nomor Kursi</th></tr></thead>
    <tbody>
      ${
        report.showtimeOccupancy.length === 0
          ? '<tr><td colspan="6">Belum ada jadwal tayang.</td></tr>'
          : report.showtimeOccupancy
              .slice(0, 60)
              .map(
                (st) =>
                  `<tr><td>${escapeHtml(st.movieTitle)}</td><td>${escapeHtml(st.cinemaName)} · ${escapeHtml(st.studioName)}</td><td>${escapeHtml(formatDateId(st.startsAt))} ${escapeHtml(formatTimeWIB(st.startsAt))}</td><td class="right">${escapeHtml(formatIDR(st.basePrice))}</td><td class="right">${st.confirmedSeatsCount}/${st.capacity} (${st.occupancyPercent}%)</td><td>${escapeHtml(st.bookedSeatCodes.join(', ') || '-')}</td></tr>`
              )
              .join('')
      }
    </tbody>
  </table>

  <h2>4. Detail Kursi Terpesan (${report.bookedSeats.length})</h2>
  <table>
    <thead><tr><th>Kode Booking</th><th>Kursi</th><th>Film</th><th>Bioskop & Studio</th><th>Pemesan</th><th class="right">Harga</th><th>Status</th></tr></thead>
    <tbody>
      ${
        report.bookedSeats.length === 0
          ? '<tr><td colspan="7">Belum ada kursi terpesan.</td></tr>'
          : report.bookedSeats
              .slice(0, 150)
              .map(
                (s) =>
                  `<tr><td>${escapeHtml(s.bookingCode)}</td><td>${escapeHtml(s.seatCode)} (${escapeHtml(s.seatType.toUpperCase())})</td><td>${escapeHtml(s.movieTitle)}</td><td>${escapeHtml(s.cinemaName)} · ${escapeHtml(s.studioName)}</td><td>${escapeHtml(s.customerName)}</td><td class="right">${escapeHtml(formatIDR(s.priceSnapshot))}</td><td>${escapeHtml(s.seatStatus)}</td></tr>`
              )
              .join('')
      }
    </tbody>
  </table>
</body>
</html>`;

  const win = window.open('', '_blank');
  if (!win) {
    // Fallback: download as HTML file if popup blocked
    triggerFileDownload(
      `MOVIEkita-Rekap-Lengkap-Admin-${fileDateStamp()}.html`,
      html,
      'text/html;charset=utf-8;'
    );
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}
