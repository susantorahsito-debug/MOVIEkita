# MOVIEkita — Cinema Ticketing Web Application

Aplikasi pemesanan tiket bioskop berbasis web responsif dengan desain editorial sinematik (*dark cinema*, *editorial paper*, dan *vermilion red* beserta animasi masked reveal & organic ink reveal).

## Struktur Proyek (Fase 1 — Foundation)

```text
MOVIEkita/
├── docker-compose.yml   # PostgreSQL 16 service
├── backend/             # Express.js + TypeScript + Prisma + PostgreSQL
└── frontend/            # Next.js (App Router) + React + TypeScript + Tailwind CSS
```

## Cara Menjalankan (Development)

### 1. Database PostgreSQL
Pastikan PostgreSQL berjalan (bisa menggunakan Docker atau PostgreSQL lokal di port `5432`):

```bash
docker compose up -d
```

Atau sesuaikan `DATABASE_URL` pada `backend/.env` jika memakai PostgreSQL lokal.

### 2. Backend (`http://localhost:4000`)

```bash
cd backend
cp .env.example .env   # (opsional, .env dev sudah disiapkan)
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

Akun seed awal:
- **Admin:** `admin@moviekita.id` / `Admin123!`
- **Customer:** `user@moviekita.id` / `User123!`

### 3. Frontend (`http://localhost:3000`)

```bash
cd frontend
npm install
npm run dev
```

## Endpoint Fase 1
- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `PATCH /api/auth/me`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`
