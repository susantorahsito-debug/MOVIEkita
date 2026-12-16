import { PrismaClient, MovieStatus, SeatType, UserRole } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding MOVIEkita database...');

  const adminPasswordHash = await bcrypt.hash('Admin123!', 12);
  const customerPasswordHash = await bcrypt.hash('User123!', 12);

  await prisma.user.upsert({
    where: { email: 'admin@moviekita.id' },
    update: { name: 'Administrator MOVIEkita', role: UserRole.admin },
    create: {
      name: 'Administrator MOVIEkita',
      email: 'admin@moviekita.id',
      passwordHash: adminPasswordHash,
      phone: '08110000001',
      role: UserRole.admin,
    },
  });

  await prisma.user.upsert({
    where: { email: 'user@moviekita.id' },
    update: { name: 'Raka Pratama', role: UserRole.customer },
    create: {
      name: 'Raka Pratama',
      email: 'user@moviekita.id',
      passwordHash: customerPasswordHash,
      phone: '081234567890',
      role: UserRole.customer,
    },
  });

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
      status: MovieStatus.coming_soon,
      isPopular: true,
    },
  ];

  const movies = [];
  for (const movie of moviesData) {
    const saved = await prisma.movie.upsert({
      where: { slug: movie.slug },
      update: movie,
      create: movie,
    });
    movies.push(saved);
  }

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
    let cinema = await prisma.cinema.findFirst({
      where: { name: cinemaData.name, city: cinemaData.city },
    });
    if (!cinema) {
      cinema = await prisma.cinema.create({ data: cinemaData });
    }

    for (const studioName of ['Studio 1 (Reguler)', 'Studio 2 (Premier)']) {
      let studio = await prisma.studio.findUnique({
        where: { cinemaId_name: { cinemaId: cinema.id, name: studioName } },
      });
      if (!studio) {
        studio = await prisma.studio.create({
          data: {
            cinemaId: cinema.id,
            name: studioName,
            capacity: 60,
          },
        });

        const rows = ['A', 'B', 'C', 'D', 'E', 'F'];
        const seatPayloads = [];
        for (const row of rows) {
          for (let num = 1; num <= 10; num++) {
            seatPayloads.push({
              studioId: studio.id,
              rowLabel: row,
              seatNumber: num,
              seatType: row === 'E' || row === 'F' ? SeatType.vip : SeatType.regular,
              isActive: true,
            });
          }
        }
        await prisma.seat.createMany({ data: seatPayloads, skipDuplicates: true });
      }
      studios.push({ id: studio.id, cinemaName: cinema.name, name: studio.name });
    }
  }

  // Create showtimes only if none exist yet so re-seeding stays idempotent
  const existingShowtimeCount = await prisma.showtime.count();
  if (existingShowtimeCount === 0) {
    const nowShowingMovies = movies.filter((m) => m.status === MovieStatus.now_showing);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const hours = [13, 16, 19, 21];
    const showtimesPayload = [];

    for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
      for (let sIdx = 0; sIdx < studios.length; sIdx++) {
        const studio = studios[sIdx];
        for (let hIdx = 0; hIdx < hours.length; hIdx++) {
          const movie = nowShowingMovies[(sIdx + hIdx + dayOffset) % nowShowingMovies.length];
          const startsAt = new Date(today);
          startsAt.setDate(today.getDate() + dayOffset);
          startsAt.setHours(hours[hIdx], 30, 0, 0);

          const endsAt = new Date(startsAt.getTime() + movie.durationMinutes * 60 * 1000);
          const isPremier = studio.name.includes('Premier');

          showtimesPayload.push({
            movieId: movie.id,
            studioId: studio.id,
            startsAt,
            endsAt,
            basePrice: isPremier ? 65000 : 45000,
          });
        }
      }
    }

    await prisma.showtime.createMany({ data: showtimesPayload });
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
