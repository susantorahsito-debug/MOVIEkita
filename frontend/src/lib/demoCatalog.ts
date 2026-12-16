import { Cinema, Movie, SeatItem, Showtime, ShowtimeSeatsResponse } from './types';
import { toWibDateKey } from './format';

export const DEMO_MOVIES: Movie[] = [
  {
    id: 'demo-movie-1',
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
    releaseDate: '2026-11-20',
    status: 'now_showing',
    isPopular: true,
  },
  {
    id: 'demo-movie-2',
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
    releaseDate: '2026-12-01',
    status: 'now_showing',
    isPopular: true,
  },
  {
    id: 'demo-movie-3',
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
    releaseDate: '2026-12-05',
    status: 'now_showing',
    isPopular: true,
  },
  {
    id: 'demo-movie-4',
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
    releaseDate: '2026-11-28',
    status: 'now_showing',
    isPopular: false,
  },
  {
    id: 'demo-movie-5',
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
    releaseDate: '2026-12-10',
    status: 'now_showing',
    isPopular: true,
  },
  {
    id: 'demo-movie-6',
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
    releaseDate: '2026-12-12',
    status: 'now_showing',
    isPopular: false,
  },
  {
    id: 'demo-movie-7',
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
    releaseDate: '2027-01-15',
    status: 'coming_soon',
    isPopular: false,
  },
  {
    id: 'demo-movie-8',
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
    releaseDate: '2027-02-04',
    status: 'coming_soon',
    isPopular: true,
  },
];

export const DEMO_CINEMAS: Cinema[] = [
  {
    id: 'demo-cinema-1',
    name: 'MOVIEkita Grand Indonesia',
    city: 'Jakarta',
    address: 'Jl. M.H. Thamrin No.1, Menteng, Jakarta Pusat',
    studios: [
      { id: 'demo-studio-1', name: 'Studio 1 (Reguler)', capacity: 60 },
      { id: 'demo-studio-2', name: 'Studio 2 (Premier)', capacity: 60 },
    ],
  },
  {
    id: 'demo-cinema-2',
    name: 'MOVIEkita Paris Van Java',
    city: 'Bandung',
    address: 'Jl. Sukajadi No.131-139, Cipedes, Bandung',
    studios: [
      { id: 'demo-studio-3', name: 'Studio 1 (Reguler)', capacity: 60 },
      { id: 'demo-studio-4', name: 'Studio 2 (Premier)', capacity: 60 },
    ],
  },
  {
    id: 'demo-cinema-3',
    name: 'MOVIEkita Tunjungan Plaza',
    city: 'Surabaya',
    address: 'Jl. Jenderal Basuki Rachmat No.8-12, Surabaya',
    studios: [
      { id: 'demo-studio-5', name: 'Studio 1 (Reguler)', capacity: 60 },
      { id: 'demo-studio-6', name: 'Studio 2 (Premier)', capacity: 60 },
    ],
  },
];

export function generateDemoShowtimesForMovie(movieIdOrSlug: string): {
  items: Showtime[];
  availableDates: string[];
  availableCities: string[];
} {
  const movie = DEMO_MOVIES.find(
    (m) => m.id === movieIdOrSlug || m.slug === movieIdOrSlug
  );
  if (!movie || movie.status !== 'now_showing') {
    return { items: [], availableDates: [], availableCities: [] };
  }

  const now = new Date();
  const baseHours = [13, 16, 19, 21];
  const items: Showtime[] = [];

  for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
    for (const cinema of DEMO_CINEMAS) {
      for (const studio of cinema.studios) {
        const isPremier = studio.name.includes('Premier');
        const hours = isPremier ? [14, 17, 20] : baseHours;

        for (const hr of hours) {
          const startsAt = new Date(now);
          startsAt.setDate(now.getDate() + dayOffset);
          startsAt.setHours(hr, 30, 0, 0);

          if (startsAt <= now) continue;

          const endsAt = new Date(
            startsAt.getTime() + movie.durationMinutes * 60 * 1000
          );

          items.push({
            id: `demo-st-${movie.slug}-${studio.id}-d${dayOffset}-h${hr}`,
            movieId: movie.id,
            studioId: studio.id,
            startsAt: startsAt.toISOString(),
            endsAt: endsAt.toISOString(),
            basePrice: isPremier ? 65000 : 45000,
            status: 'active',
            totalSeats: studio.capacity,
            availableSeats: isPremier ? 42 : 51,
            studio: {
              id: studio.id,
              name: studio.name,
              capacity: studio.capacity,
              cinema: {
                id: cinema.id,
                name: cinema.name,
                city: cinema.city,
                address: cinema.address,
              },
            },
          });
        }
      }
    }
  }

  const availableDates = Array.from(
    new Set(items.map((i) => toWibDateKey(i.startsAt)))
  ).sort();
  const availableCities = Array.from(
    new Set(items.map((i) => i.studio.cinema.city))
  ).sort();

  return { items, availableDates, availableCities };
}

export function generateDemoSeatsForShowtime(
  showtimeId: string
): ShowtimeSeatsResponse | null {
  if (!showtimeId.startsWith('demo-st-')) return null;

  const movie =
    DEMO_MOVIES.find((m) => showtimeId.includes(m.slug)) || DEMO_MOVIES[0];
  const cinema = DEMO_CINEMAS[0];
  const studio = cinema.studios[0];
  const basePrice = 45000;
  const vipSurcharge = 15000;

  const startsAt = new Date();
  startsAt.setHours(19, 30, 0, 0);
  if (startsAt <= new Date()) {
    startsAt.setDate(startsAt.getDate() + 1);
  }
  const endsAt = new Date(startsAt.getTime() + movie.durationMinutes * 60_000);

  const rows = ['A', 'B', 'C', 'D', 'E', 'F'];
  const seats: SeatItem[] = [];
  for (const row of rows) {
    for (let num = 1; num <= 10; num++) {
      const isVip = row === 'E' || row === 'F';
      const isBooked = (row === 'C' && (num === 5 || num === 6)) || (row === 'D' && num === 4);
      seats.push({
        id: `demo-seat-${row}${num}`,
        rowLabel: row,
        seatNumber: num,
        seatType: isVip ? 'vip' : 'regular',
        price: isVip ? basePrice + vipSurcharge : basePrice,
        status: isBooked ? 'booked' : 'available',
      });
    }
  }

  return {
    showtime: {
      id: showtimeId,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      basePrice,
      vipSurcharge,
      movie: {
        id: movie.id,
        slug: movie.slug,
        title: movie.title,
        genre: movie.genre,
        durationMinutes: movie.durationMinutes,
        ageRating: movie.ageRating,
        posterUrl: movie.posterUrl,
      },
      studio: {
        id: studio.id,
        name: studio.name,
        capacity: studio.capacity,
        cinema: {
          id: cinema.id,
          name: cinema.name,
          city: cinema.city,
          address: cinema.address,
        },
      },
    },
    seats,
  };
}
