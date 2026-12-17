import { z } from 'zod';
import { env } from '../../config/env';
import { listMovies } from '../movies/movies.service';
import { listShowtimes } from '../showtimes/showtimes.service';
import { listCinemas } from '../cinemas/cinemas.service';
import { ConciergeRequestInput } from './ai.schema';

// Load ESM-only `ai` and `@ai-sdk/google` packages dynamically so CommonJS serverless bundles never hit ERR_REQUIRE_ESM.
// Keep static references in an unreachable branch so @vercel/nft bundles both packages.
if (process.env.__VERCEL_NFT_TRACE_ONLY__ === '1') {
  void import('ai');
  void import('@ai-sdk/google');
}
const loadAiSdk = new Function('return import("ai")') as () => Promise<typeof import('ai')>;
const loadGoogleProvider = new Function('return import("@ai-sdk/google")') as () => Promise<
  typeof import('@ai-sdk/google')
>;

export interface ConciergeRecommendation {
  type: 'movie' | 'showtime';
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  href: string;
  posterUrl?: string;
  price?: number;
}

export interface ConciergeResponse {
  reply: string;
  recommendations: ConciergeRecommendation[];
  mode: 'gemini' | 'ai-gateway' | 'smart-fallback';
}

function formatWibTime(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

function formatIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function detectCity(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (lower.includes('jakarta')) return 'Jakarta';
  if (lower.includes('bandung')) return 'Bandung';
  if (lower.includes('surabaya')) return 'Surabaya';
  return undefined;
}

function detectMaxPrice(text: string): number | undefined {
  const lower = text.toLowerCase();
  const rbMatch = lower.match(/(?:dibawah|di bawah|maks|max|budget|<|<=)\s*(?:rp\.?\s*)?(\d{2,3})\s*(?:rb|ribu|k)/);
  if (rbMatch) return Number(rbMatch[1]) * 1000;
  const fullMatch = lower.match(/(?:dibawah|di bawah|maks|max|budget|<|<=)\s*(?:rp\.?\s*)?(\d{2,3}[.,]\d{3})/);
  if (fullMatch) return Number(fullMatch[1].replace(/[.,]/g, ''));
  return undefined;
}

async function runSmartFallback(lastUserMessage: string): Promise<ConciergeResponse> {
  const lower = lastUserMessage.toLowerCase();
  const city = detectCity(lastUserMessage);
  const maxPrice = detectMaxPrice(lastUserMessage);

  // Check if user is asking about cinemas
  if (lower.includes('bioskop') || lower.includes('lokasi') || lower.includes('kota mana')) {
    const cinemasRes = await listCinemas({ city, page: 1, limit: 10 });
    if (cinemasRes.items.length === 0) {
      return {
        reply: 'Saat ini belum ada bioskop aktif yang sesuai dengan pencarian Anda.',
        recommendations: [],
        mode: 'smart-fallback',
      };
    }

    const lines = cinemasRes.items.map(
      (c) => `• **${c.name}** (${c.city}) — ${c.studios.length} studio`
    );
    return {
      reply: `Berikut daftar bioskop MOVIEkita yang tersedia:\n${lines.join('\n')}\n\nAnda dapat memilih film lalu langsung memesan kursi di studio pilihan Anda.`,
      recommendations: [],
      mode: 'smart-fallback',
    };
  }

  // Check if user is asking for showtimes / price / city / tonight
  if (
    city ||
    maxPrice ||
    lower.includes('jadwal') ||
    lower.includes('jam tayang') ||
    lower.includes('malam ini') ||
    lower.includes('hari ini') ||
    lower.includes('besok')
  ) {
    const stRes = await listShowtimes({ city });
    let items = stRes.items;
    if (maxPrice) {
      items = items.filter((s) => s.basePrice <= maxPrice);
    }

    const top = items.slice(0, 4);
    if (top.length > 0) {
      const recs: ConciergeRecommendation[] = top.map((s) => ({
        type: 'showtime',
        id: s.id,
        title: s.movie?.title ?? 'Film Pilihan',
        subtitle: `${s.studio.cinema.name} · ${s.studio.name}`,
        meta: `${formatWibTime(s.startsAt)} WIB · ${s.availableSeats} kursi tersedia`,
        href: `/booking/${s.id}`,
        posterUrl: s.movie?.posterUrl,
        price: s.basePrice,
      }));

      const filterDesc = [
        city ? `di ${city}` : '',
        maxPrice ? `dengan harga maks ${formatIdr(maxPrice)}` : '',
      ]
        .filter(Boolean)
        .join(' ');

      return {
        reply: `Saya menemukan ${items.length} jadwal tayang aktif ${filterDesc}. Berikut rekomendasi terdekat yang masih memiliki kursi tersedia:`,
        recommendations: recs,
        mode: 'smart-fallback',
      };
    }
  }

  // Default: search movies by mood/genre/status
  const status = lower.includes('segera') || lower.includes('coming') ? 'coming_soon' : 'now_showing';
  const popular = lower.includes('populer') || lower.includes('terbaik') ? 'true' : undefined;
  const moviesRes = await listMovies({ status, popular, page: 1, limit: 20 });

  const keywords = lower
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !['film', 'yang', 'ada', 'mau', 'nonton', 'rekomendasi', 'cari', 'carikan', 'sekarang', 'sedang', 'tayang', 'apa', 'aja'].includes(w));

  let matched = moviesRes.items;
  if (keywords.length > 0) {
    const scored = moviesRes.items
      .map((m) => {
        const hay = `${m.title} ${m.genre} ${m.synopsis} ${m.director} ${m.ageRating}`.toLowerCase();
        const score = keywords.reduce((acc, kw) => acc + (hay.includes(kw) ? 1 : 0), 0);
        return { movie: m, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);

    if (scored.length > 0) {
      matched = scored.map((x) => x.movie);
    }
  }

  const topMovies = matched.slice(0, 4);
  const recs: ConciergeRecommendation[] = topMovies.map((m) => ({
    type: 'movie',
    id: m.id,
    title: m.title,
    subtitle: `${m.genre} · ${m.ageRating}`,
    meta: `${m.durationMinutes} menit · Sutradara ${m.director}`,
    href: `/movies/${m.slug}`,
    posterUrl: m.posterUrl,
  }));

  return {
    reply:
      topMovies.length > 0
        ? `Berikut rekomendasi film pilihan di MOVIEkita yang cocok untuk Anda. Klik kartu di bawah untuk melihat sinopsis lengkap dan jadwal tayang:`
        : 'Belum ada film yang cocok dengan kriteria tersebut. Coba lihat katalog lengkap kami di halaman Film.',
    recommendations: recs,
    mode: 'smart-fallback',
  };
}

export async function runCinemaConcierge(
  input: ConciergeRequestInput
): Promise<ConciergeResponse> {
  const lastUserMsg =
    [...input.messages].reverse().find((m) => m.role === 'user')?.content ?? '';

  const hasGeminiKey = Boolean(env.geminiApiKey);
  const hasGatewayAuth = Boolean(
    process.env.VERCEL_OIDC_TOKEN || process.env.AI_GATEWAY_API_KEY
  );

  if (!hasGeminiKey && !hasGatewayAuth) {
    return runSmartFallback(lastUserMsg);
  }

  const collectedRecs: ConciergeRecommendation[] = [];
  const seenRecKeys = new Set<string>();

  const pushRec = (rec: ConciergeRecommendation) => {
    const key = `${rec.type}:${rec.id}`;
    if (seenRecKeys.has(key) || collectedRecs.length >= 4) return;
    seenRecKeys.add(key);
    collectedRecs.push(rec);
  };

  try {
    const { generateText, stepCountIs, tool } = await loadAiSdk();

    let model: Parameters<typeof generateText>[0]['model'];
    let activeMode: 'gemini' | 'ai-gateway' = 'ai-gateway';

    if (hasGeminiKey) {
      const { createGoogleGenerativeAI } = await loadGoogleProvider();
      const google = createGoogleGenerativeAI({ apiKey: env.geminiApiKey });
      model = google(env.geminiModel);
      activeMode = 'gemini';
    } else {
      model = env.aiGatewayModel;
    }

    const result = await generateText({
      model,
      stopWhen: stepCountIs(4),
      system: [
        'Anda adalah MOVIEkita Cinema Concierge, asisten bioskop digital berbahasa Indonesia yang ramah, cerdas, ringkas, dan elegan.',
        'Anda dapat menjawab pertanyaan bebas seputar dunia film, rekomendasi berdasarkan suasana hati/teman menonton (keluarga, pasangan, teman), perbandingan film, maupun pertanyaan seputar layanan MOVIEkita (penguncian kursi atomik 7 menit, pembayaran QRIS & Virtual Account BCA/Mandiri/BRI, biaya admin Rp5.000, tambahan kursi VIP +Rp15.000, dan E-Ticket QR).',
        'Setiap kali user menanyakan film, sinopsis, sutradara, pemain, jadwal tayang, ketersediaan kursi, harga, atau lokasi bioskop MOVIEkita, SELALU panggil tools (searchMovies, searchShowtimes, listCinemas) agar data real-time dari Firestore akurat dan kartu rekomendasi tampil di UI. Jangan pernah mengarang judul film, jam tayang, atau harga yang tidak ada di katalog.',
        'Berikan jawaban natural, ramah, dan ringkas (maksimal 4-5 kalimat) dalam bahasa Indonesia. Jangan menuliskan URL mentah karena kartu rekomendasi yang bisa diklik akan tampil otomatis di bawah jawaban Anda.',
      ].join(' '),
      messages: input.messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      tools: {
        searchMovies: tool({
          description:
            'Cari film di katalog MOVIEkita berdasarkan status (now_showing, coming_soon, all), kata kunci judul/genre/sutradara, atau filter populer.',
          inputSchema: z.object({
            q: z.string().optional().describe('Kata kunci judul, genre, atau sutradara'),
            status: z.enum(['now_showing', 'coming_soon', 'all']).default('now_showing'),
            popular: z.boolean().optional(),
          }),
          execute: async ({ q, status, popular }) => {
            const res = await listMovies({
              q,
              status,
              popular: popular === undefined ? undefined : String(popular) as 'true' | 'false',
              page: 1,
              limit: 8,
            });
            for (const m of res.items.slice(0, 4)) {
              const ratingPart = m.rating ? ` · ★ ${m.rating.toFixed(1)}` : '';
              pushRec({
                type: 'movie',
                id: m.id,
                title: m.title,
                subtitle: `${m.genre} · ${m.ageRating}${ratingPart}`,
                meta: `${m.durationMinutes} menit · Sutradara ${m.director}`,
                href: `/movies/${m.slug}`,
                posterUrl: m.posterUrl,
              });
            }
            return res.items.map((m) => ({
              slug: m.slug,
              title: m.title,
              genre: m.genre,
              ageRating: m.ageRating,
              rating: m.rating ?? null,
              durationMinutes: m.durationMinutes,
              director: m.director,
              status: m.status,
              isPopular: m.isPopular,
              synopsis: m.synopsis,
            }));
          },
        }),

        searchShowtimes: tool({
          description:
            'Cari jadwal tayang aktif MOVIEkita berdasarkan slug/ID film, kota (Jakarta, Bandung, Surabaya), tanggal (YYYY-MM-DD), dan batas harga tiket maksimal (IDR).',
          inputSchema: z.object({
            movieSlugOrId: z.string().optional().describe('Slug atau UUID film'),
            city: z.string().optional().describe('Nama kota: Jakarta, Bandung, atau Surabaya'),
            date: z.string().optional().describe('Tanggal YYYY-MM-DD'),
            maxPriceIdr: z.number().optional().describe('Batas harga maksimal dalam Rupiah'),
          }),
          execute: async ({ movieSlugOrId, city, date, maxPriceIdr }) => {
            const res = await listShowtimes({
              movieId: movieSlugOrId,
              city,
              date,
            });
            let items = res.items;
            if (maxPriceIdr !== undefined) {
              items = items.filter((s) => s.basePrice <= maxPriceIdr);
            }
            const top = items.slice(0, 6);
            for (const s of top.slice(0, 4)) {
              pushRec({
                type: 'showtime',
                id: s.id,
                title: s.movie?.title ?? 'Film Pilihan',
                subtitle: `${s.studio.cinema.name} · ${s.studio.name}`,
                meta: `${formatWibTime(s.startsAt)} WIB · ${s.availableSeats} kursi tersedia`,
                href: `/booking/${s.id}`,
                posterUrl: s.movie?.posterUrl,
                price: s.basePrice,
              });
            }
            return {
              totalFound: items.length,
              availableCities: res.meta.availableCities,
              availableDates: res.meta.availableDates,
              showtimes: top.map((s) => ({
                showtimeId: s.id,
                movieTitle: s.movie?.title,
                cinema: s.studio.cinema.name,
                city: s.studio.cinema.city,
                studio: s.studio.name,
                startsAtWib: formatWibTime(s.startsAt),
                basePriceIdr: s.basePrice,
                availableSeats: s.availableSeats,
              })),
            };
          },
        }),

        listCinemas: tool({
          description: 'Lihat daftar bioskop dan studio MOVIEkita yang aktif, opsional filter berdasarkan kota.',
          inputSchema: z.object({
            city: z.string().optional(),
          }),
          execute: async ({ city }) => {
            const res = await listCinemas({ city, page: 1, limit: 10 });
            return {
              cities: res.meta.cities,
              cinemas: res.items.map((c) => ({
                name: c.name,
                city: c.city,
                address: c.address,
                studios: c.studios.map((s) => `${s.name} (${s.capacity} kursi)`),
              })),
            };
          },
        }),
      },
    });

    const reply = result.text?.trim();
    if (!reply) {
      return runSmartFallback(lastUserMsg);
    }

    return {
      reply,
      recommendations: collectedRecs,
      mode: activeMode,
    };
  } catch (err) {
    console.warn('[AI Concierge] Falling back to Firestore smart concierge:', err instanceof Error ? err.message : err);
    return runSmartFallback(lastUserMsg);
  }
}
