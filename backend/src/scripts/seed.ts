import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { COLLECTIONS, getDb } from '../lib/firebase';
import { chunkArray, snapToList } from '../lib/firestore-helpers';
import {
  CinemaDoc,
  EntityStatus,
  MovieDoc,
  MovieStatus,
  SeatDoc,
  SeatType,
  ShowtimeDoc,
  ShowtimeStatus,
  StudioDoc,
  UserDoc,
  UserRole,
} from '../lib/types';

async function main() {
  console.log('Seeding MOVIEkita Firestore database...');
  const db = getDb();
  const now = new Date();

  const adminPasswordHash = await bcrypt.hash('Admin123!', 12);
  const customerPasswordHash = await bcrypt.hash('User123!', 12);

  // 1. Seed Users (idempotent by email)
  const seedUsers = [
    {
      name: 'Administrator MOVIEkita',
      email: 'admin@moviekita.id',
      passwordHash: adminPasswordHash,
      phone: '08110000001',
      role: UserRole.admin,
    },
    {
      name: 'Raka Pratama',
      email: 'user@moviekita.id',
      passwordHash: customerPasswordHash,
      phone: '081234567890',
      role: UserRole.customer,
    },
  ];

  for (const u of seedUsers) {
    const snap = await db
      .collection(COLLECTIONS.users)
      .where('email', '==', u.email)
      .limit(1)
      .get();
    if (snap.empty) {
      const id = crypto.randomUUID();
      const doc: UserDoc = { id, ...u, createdAt: now, updatedAt: now };
      await db.collection(COLLECTIONS.users).doc(id).set(doc);
    } else {
      await snap.docs[0]!.ref.update({
        name: u.name,
        role: u.role,
        updatedAt: now,
      });
    }
  }

  // 2. Seed Movies (idempotent by slug)
  const moviesData = [
    {
      slug: 'senja-di-jakarta',
      title: 'Senja di Jakarta',
      synopsis:
        'Seorang proyektoris bioskop tua di Jakarta berusaha menyelamatkan arsip film seluloid terakhir sebelum gedung teater bersejarah itu diruntuhkan.',
      genre: 'Drama / Sinema',
      durationMinutes: 124,
      ageRating: '13+',
      director: 'Arya Kusuma',
      cast: 'Reza Rahadian, Putri Marino, Lukman Sardi',
      posterUrl: 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=800&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1600&q=80',
      spineColor: '#E64B33',
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      releaseDate: new Date('2026-11-20'),
      rating: 8.6,
      status: MovieStatus.now_showing,
      isPopular: true,
    },
    {
      slug: 'bayangan-tengah-malam',
      title: 'Bayangan Tengah Malam',
      synopsis:
        'Di sebuah kota pelabuhan berkabut, seorang detektif investigasi menemukan rekaman suara misterius yang mengungkap konspirasi dua dekade lalu.',
      genre: 'Thriller / Noir',
      durationMinutes: 132,
      ageRating: '17+',
      director: 'Joko Anwar',
      cast: 'Tara Basro, Rio Dewanto, Marthino Lio',
      posterUrl: 'https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=800&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=1600&q=80',
      spineColor: '#1E293B',
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      releaseDate: new Date('2026-12-01'),
      rating: 8.4,
      status: MovieStatus.now_showing,
      isPopular: true,
    },
    {
      slug: 'orbit-nusantara',
      title: 'Orbit Nusantara',
      synopsis:
        'Misi satelit pertama awak Indonesia menghadapi badai surya tak terduga, memaksa komandan stasiun mengambil keputusan mustahil demi menyelamatkan kru.',
      genre: 'Sci-Fi / Adventure',
      durationMinutes: 145,
      ageRating: '13+',
      director: 'Angga Dwimas Sasongko',
      cast: 'Iqbaal Ramadhan, Laura Basuki, Chicco Jerikho',
      posterUrl: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1600&q=80',
      spineColor: '#0F4C81',
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      releaseDate: new Date('2026-12-05'),
      rating: 8.7,
      status: MovieStatus.now_showing,
      isPopular: true,
    },
    {
      slug: 'lagu-untuk-nadia',
      title: 'Lagu Untuk Nadia',
      synopsis:
        'Dua musisi jalanan di Bandung bertemu kembali setelah lima tahun berpisah untuk menyelesaikan satu album yang pernah mereka janjikan.',
      genre: 'Romansa / Musik',
      durationMinutes: 112,
      ageRating: 'SU',
      director: 'Yandy Laurens',
      cast: 'Ringgo Agus Rahman, Nirina Zubir, Sheila Dara',
      posterUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1600&q=80',
      spineColor: '#C27D38',
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      releaseDate: new Date('2026-11-28'),
      rating: 8.2,
      status: MovieStatus.now_showing,
      isPopular: false,
    },
    {
      slug: 'samurai-dari-timur',
      title: 'Samurai Dari Timur',
      synopsis:
        'Kisah epik persaudaraan dan kehormatan di perbatasan kepulauan pada abad ke-17, disajikan dengan sinematografi monokrom yang memukau.',
      genre: 'Action / Historical',
      durationMinutes: 138,
      ageRating: '17+',
      director: 'Timo Tjahjanto',
      cast: 'Iko Uwais, Joe Taslim, Julie Estelle',
      posterUrl: 'https://images.unsplash.com/photo-1509347528160-9a9e33742cdb?w=800&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1600&q=80',
      spineColor: '#2B2B2B',
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      releaseDate: new Date('2026-12-10'),
      rating: 8.8,
      status: MovieStatus.now_showing,
      isPopular: true,
    },
    {
      slug: 'kabut-merapi',
      title: 'Kabut Merapi',
      synopsis:
        'Tim dokumenter alam terjebak di lereng gunung berapi aktif dan harus bekerja sama dengan warga lokal untuk menemukan jalur evakuasi.',
      genre: 'Drama / Survival',
      durationMinutes: 118,
      ageRating: '13+',
      director: 'Kamila Andini',
      cast: 'Nicholas Saputra, Happy Salma, Ibnu Jamil',
      posterUrl: 'https://images.unsplash.com/photo-1518676590629-3dcbd9c5a5c9?w=800&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?w=1600&q=80',
      spineColor: '#3B5249',
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      releaseDate: new Date('2026-12-12'),
      rating: 8.1,
      status: MovieStatus.now_showing,
      isPopular: false,
    },
    {
      slug: 'arsitek-mimpi',
      title: 'Arsitek Mimpi',
      synopsis:
        'Seorang arsitek muda merancang teater terbuka di tepi laut yang mengubah hidup seluruh masyarakat pesisir.',
      genre: 'Drama / Biografi',
      durationMinutes: 120,
      ageRating: 'SU',
      director: 'Riri Riza',
      cast: 'Adinia Wirasti, Vino G. Bastian',
      posterUrl: 'https://images.unsplash.com/photo-1524985069026-dd778a71c7b4?w=800&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1574267432553-4b4628081c31?w=1600&q=80',
      spineColor: '#6B4E71',
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      releaseDate: new Date('2027-01-15'),
      rating: 8.0,
      status: MovieStatus.coming_soon,
      isPopular: false,
    },
    {
      slug: 'kereta-terakhir-surabaya',
      title: 'Kereta Terakhir Surabaya',
      synopsis:
        'Perjalanan kereta malam lintas Jawa mempertemukan empat orang asing dengan rahasia masa lalu yang saling terhubung.',
      genre: 'Mystery / Drama',
      durationMinutes: 126,
      ageRating: '13+',
      director: 'Ernest Prakasa',
      cast: 'Dian Sastrowardoyo, Dion Wiyoko, Jerome Kurnia',
      posterUrl: 'https://images.unsplash.com/photo-1460881680858-30d872d5b530?w=800&q=80',
      bannerUrl: 'https://images.unsplash.com/photo-1505686994434-e3cc5abf1330?w=1600&q=80',
      spineColor: '#7C2D12',
      trailerUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      releaseDate: new Date('2027-02-04'),
      rating: 8.5,
      status: MovieStatus.coming_soon,
      isPopular: true,
    },
  ];

  const movies: MovieDoc[] = [];
  for (const movie of moviesData) {
    const snap = await db
      .collection(COLLECTIONS.movies)
      .where('slug', '==', movie.slug)
      .limit(1)
      .get();
    if (snap.empty) {
      const id = crypto.randomUUID();
      const doc: MovieDoc = { id, ...movie, createdAt: now, updatedAt: now };
      await db.collection(COLLECTIONS.movies).doc(id).set(doc);
      movies.push(doc);
    } else {
      const existing = snapToList<MovieDoc>(snap.docs)[0]!;
      await snap.docs[0]!.ref.update({ ...movie, updatedAt: now });
      movies.push({ ...existing, ...movie, updatedAt: now });
    }
  }

  // 3. Seed Cinemas, Studios & Seats
  const cinemasSeed = [
    {
      name: 'MOVIEkita Grand Indonesia',
      city: 'Jakarta',
      address: 'Jl. M.H. Thamrin No.1, Menteng, Jakarta Pusat',
    },
    {
      name: 'MOVIEkita Paris Van Java',
      city: 'Bandung',
      address: 'Jl. Sukajadi No.131-139, Cipedes, Bandung',
    },
    {
      name: 'MOVIEkita Tunjungan Plaza',
      city: 'Surabaya',
      address: 'Jl. Jenderal Basuki Rachmat No.8-12, Surabaya',
    },
  ];

  const studios: { id: string; cinemaName: string; name: string }[] = [];
  for (const cinemaData of cinemasSeed) {
    const cSnap = await db
      .collection(COLLECTIONS.cinemas)
      .where('name', '==', cinemaData.name)
      .limit(1)
      .get();

    let cinema: CinemaDoc;
    if (cSnap.empty) {
      const id = crypto.randomUUID();
      cinema = {
        id,
        ...cinemaData,
        status: EntityStatus.active,
        createdAt: now,
        updatedAt: now,
      };
      await db.collection(COLLECTIONS.cinemas).doc(id).set(cinema);
    } else {
      cinema = snapToList<CinemaDoc>(cSnap.docs)[0]!;
    }

    const existingStudiosSnap = await db
      .collection(COLLECTIONS.studios)
      .where('cinemaId', '==', cinema.id)
      .get();
    const existingStudios = snapToList<StudioDoc>(existingStudiosSnap.docs);

    for (const studioName of ['Studio 1 (Reguler)', 'Studio 2 (Premier)']) {
      let studio = existingStudios.find((s) => s.name === studioName);
      if (!studio) {
        const studioId = crypto.randomUUID();
        studio = {
          id: studioId,
          cinemaId: cinema.id,
          name: studioName,
          capacity: 60,
          status: EntityStatus.active,
          createdAt: now,
          updatedAt: now,
        };
        await db.collection(COLLECTIONS.studios).doc(studioId).set(studio);

        const rows = ['A', 'B', 'C', 'D', 'E', 'F'];
        const seatPayloads: SeatDoc[] = [];
        for (const row of rows) {
          for (let num = 1; num <= 10; num++) {
            seatPayloads.push({
              id: crypto.randomUUID(),
              studioId: studio.id,
              rowLabel: row,
              seatNumber: num,
              seatType: row === 'E' || row === 'F' ? SeatType.vip : SeatType.regular,
              isActive: true,
            });
          }
        }

        const batch = db.batch();
        for (const seat of seatPayloads) {
          batch.set(db.collection(COLLECTIONS.seats).doc(seat.id), seat);
        }
        await batch.commit();
      }
      studios.push({ id: studio.id, cinemaName: cinema.name, name: studio.name });
    }
  }

  // 4. Create showtimes only if none exist yet
  const existingShowtimes = await db.collection(COLLECTIONS.showtimes).limit(1).get();
  if (existingShowtimes.empty) {
    const nowShowingMovies = movies.filter((m) => m.status === MovieStatus.now_showing);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const hours = [13, 16, 19, 21];
    const showtimesPayload: ShowtimeDoc[] = [];

    for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
      for (let sIdx = 0; sIdx < studios.length; sIdx++) {
        const studio = studios[sIdx]!;
        for (let hIdx = 0; hIdx < hours.length; hIdx++) {
          const movie = nowShowingMovies[(sIdx + hIdx + dayOffset) % nowShowingMovies.length]!;
          const startsAt = new Date(today);
          startsAt.setDate(today.getDate() + dayOffset);
          startsAt.setHours(hours[hIdx]!, 30, 0, 0);

          const endsAt = new Date(startsAt.getTime() + movie.durationMinutes * 60 * 1000);
          const isPremier = studio.name.includes('Premier');

          showtimesPayload.push({
            id: crypto.randomUUID(),
            movieId: movie.id,
            studioId: studio.id,
            startsAt,
            endsAt,
            basePrice: isPremier ? 65000 : 45000,
            status: ShowtimeStatus.active,
            createdAt: now,
            updatedAt: now,
          });
        }
      }
    }

    for (const chunk of chunkArray(showtimesPayload, 450)) {
      const batch = db.batch();
      for (const st of chunk) {
        batch.set(db.collection(COLLECTIONS.showtimes).doc(st.id), st);
      }
      await batch.commit();
    }
  }

  console.log('Firestore seed completed successfully.');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
