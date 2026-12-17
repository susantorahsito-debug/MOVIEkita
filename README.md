# MOVIEkita — Cinema Ticketing Web Application (MVP)

Aplikasi pemesanan tiket bioskop berbasis web responsif (**Next.js + React + TypeScript + Tailwind CSS + Express.js + Prisma + PostgreSQL**) dengan desain editorial sinematik (*Cinema Matte Black*, *Editorial Paper*, *Vermilion Red*), **3D Film Spine Shelf**, **Ink-Blot Reveal**, **Atomic Seat Hold (7 menit)**, **Payment Sandbox + Idempotent Webhook**, **E-Ticket QR**, dan **Admin Dashboard**.

---

## Ringkasan Fitur MVP (Fase 1–5)

### Customer Flow
- **Homepage & Cinematography Landing (`/`)**: Masked line-by-line typography reveal, smooth scroll (`Lenis`), organic SVG ink-blot reveal, dan 3D Film Spine Shelf interaktif.
- **Katalog Film 3D (`/movies`)**: Rak spine film 3D ala arsip sinema dengan filter (`Semua`, `Sedang Tayang`, `Segera Tayang`, `Populer`), pencarian judul, dan toggle tampilan *Rak 3D / Grid*.
- **Detail Film & Jadwal (`/movies/[id]`)**: Split-screen editorial berlatar off-white, modal trailer, filter kota & tanggal, serta pilihan jam tayang dan harga per studio.
- **Daftar Bioskop (`/cinemas`)**: Filter kota dan informasi kapasitas studio.
- **Theater Mode Seat Selection (`/booking/[showtimeId]`)**: Denah kursi interaktif dengan legend aksesibel (warna + ikon + label), dukungan keyboard, kursi Reguler & VIP, serta penguncian kursi atomik di server (`7 menit`).
- **Checkout & Pembayaran (`/checkout/[bookingId]`, `/payment/[bookingId]`)**: Ringkasan harga transparan (subtotal + biaya admin), countdown sinkron server, kanal `QRIS` & `Virtual Account`, webhook terverifikasi HMAC-SHA256 idempotent, dan simulator gateway sandbox.
- **Dompet E-Ticket & Riwayat (`/tickets`, `/tickets/[id]`)**: E-ticket bergaya *cinema ticket stub* dengan QR Code unik per kursi dan filter status riwayat transaksi.
- **Autentikasi & Profil (`/auth/*`, `/profile`)**: Registrasi, login (`HttpOnly` cookie session), lupa/reset password, dan edit profil.

### Administrator Flow (`/admin/*`)
- **Dashboard (`/admin`)**: Ringkasan pendapatan, status booking, film aktif, dan audit log terbaru.
- **Manajemen Film (`/admin/movies`)**: Tambah, edit, arsipkan, dan hapus (dilindungi relasi jadwal).
- **Bioskop, Studio & Kursi (`/admin/cinemas`)**: CRUD bioskop/studio, Bulk Seat Generator, dan toggle status aktif kursi.
- **Jadwal & Harga (`/admin/showtimes`)**: Penjadwalan sesi dengan deteksi bentrok studio otomatis (`SHOWTIME_OVERLAP`).
- **Monitoring Transaksi (`/admin/transactions`)**: Pencarian booking/email, filter status, dan detail kursi/payment.
- **Verifikasi QR (`/admin/verify`)**: Pemindaian/input token QR sekali pakai (`valid` → `used`) dengan audit log.

---

## Cara Menjalankan (Local Development)

### 1. Jalankan PostgreSQL
```bash
docker compose up -d
```
*(Atau gunakan PostgreSQL lokal pada port `5432` sesuai `backend/.env`.)*

### 2. Setup & Jalankan Backend (`http://localhost:4000`)
```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```
Akun seed default:
- **Admin:** `admin@moviekita.id` / `Admin123!`
- **Customer:** `user@moviekita.id` / `User123!`

### 3. Setup & Jalankan Frontend (`http://localhost:3000`)
```bash
cd frontend
npm install
npm run dev
```

---

## Pengujian Otomatis (Backend)

1. **Unit & Security Contract Tests** (HMAC signature, QR hash, validasi Zod, auth guard `401`, admin guard `403`, invalid webhook `400`, error envelope):
   ```bash
   cd backend
   npm test
   ```
2. **E2E & 20-User Parallel Concurrency Integration Test** (wajib PostgreSQL aktif + sudah di-seed):
   ```bash
   cd backend
   npm run test:e2e
   ```

---

## Checklist Release Gate Produksi (PRD Section 24.1 & Lampiran B)
Sebelum membuka transaksi riil ke publik:
- [ ] Perjanjian kerja sama & SOP validasi tiket QR dengan operator bioskop pilot ditandatangani.
- [ ] Akun merchant production payment gateway disetujui, kredensial live & `PAYMENT_WEBHOOK_SECRET` dikonfigurasi.
- [ ] `JWT_SECRET` diganti dengan secret acak kuat dan `NODE_ENV=production` aktif (HTTPS wajib untuk cookie `Secure`).
- [ ] Kebijakan biaya administrasi, pembatalan, perubahan jadwal, dan refund dipublikasikan.
- [ ] Hak lisensi/izin penggunaan poster, sinopsis, dan trailer film terverifikasi.
- [ ] Backup database terotomasi, monitoring/alerting webhook & error 5xx aktif, serta UAT disetujui stakeholder.
