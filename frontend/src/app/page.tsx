'use client';

import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Lock, QrCode, ArrowDown } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { DEMO_MOVIES } from '@/lib/demoCatalog';
import { Movie } from '@/lib/types';
import { MaskedText } from '@/components/motion/MaskedText';
import { InkReveal } from '@/components/motion/InkReveal';
import { EditorialButton } from '@/components/motion/EditorialButton';
import { FilmSpineShelf } from '@/components/movies/FilmSpineShelf';

export default function HomePage() {
  const prefersReducedMotion = useReducedMotion();
  const [movies, setMovies] = useState<Movie[]>(DEMO_MOVIES);
  const [loadingMovies, setLoadingMovies] = useState(true);

  useEffect(() => {
    let mounted = true;
    apiFetch<{ items: Movie[] }>('/movies?limit=12')
      .then((res) => {
        if (mounted && res?.items?.length > 0) {
          setMovies(res.items);
        }
      })
      .catch(() => {
        // Keep DEMO_MOVIES fallback gracefully when DB is offline
      })
      .finally(() => {
        if (mounted) setLoadingMovies(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="w-full overflow-x-clip">
      {/* BAND 1: DARK CINEMA HERO (00:05 - 00:08 in reference video) */}
      <section className="bg-[#0D0D0D] text-[#F5F7FA] pt-14 sm:pt-20 pb-0 border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex items-center justify-between border-b border-white/15 pb-4 mb-10 font-mono text-[11px] uppercase tracking-[0.2em] text-[#A7AFBD]">
            <span>INDONESIA · BIOSKOP DIGITAL</span>
            <span className="text-[#E64B33]">MVP EDITION 2026</span>
          </div>

          <div className="text-center max-w-5xl mx-auto">
            <MaskedText
              as="h1"
              lines={['MOVIE KITA']}
              className="font-serif font-normal tracking-[0.04em] text-[clamp(3.2rem,10vw,8.75rem)] leading-[0.95] text-white uppercase"
            />

            <motion.p
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.25 }}
              className="mt-4 font-mono text-xs sm:text-sm uppercase tracking-[0.28em] text-[#E64B33]"
            >
              PENGALAMAN BIOSKOP DIGITAL INDONESIA
            </motion.p>

            <motion.p
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.38 }}
              className="mt-7 max-w-xl mx-auto text-sm sm:text-base text-[#A7AFBD] leading-relaxed"
            >
              Temukan film pilihan, bandingkan jadwal bioskop di kotamu, kunci kursi
              secara atomik dalam 7 menit, dan nikmati e-ticket QR tanpa antre.
            </motion.p>

            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.5 }}
              className="mt-8 flex flex-wrap items-center justify-center gap-4"
            >
              <EditorialButton href="/movies" variant="dark" withArrowCircle>
                JELAJAHI FILM &amp; JADWAL
              </EditorialButton>
              <EditorialButton href="/cinemas" variant="dark">
                LIHAT BIOSKOP
              </EditorialButton>
            </motion.div>

            <div className="mt-10 flex justify-center">
              <a
                href="#manifesto"
                aria-label="Gulir ke bagian berikutnya"
                className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#A7AFBD] hover:text-white transition-colors"
              >
                <ArrowDown className="w-3.5 h-3.5 text-[#E64B33]" />
                SCROLL UNTUK MENJELAJAH
              </a>
            </div>
          </div>

          {/* Widescreen monochrome cinema still rising from bottom */}
          <motion.div
            initial={prefersReducedMotion ? false : { y: 48, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.95, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="mt-12 relative h-[260px] sm:h-[380px] lg:h-[460px] w-full overflow-hidden border-t border-x border-white/15"
          >
            <img
              src="https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=1600&q=80"
              alt="Suasana layar lebar bioskop MOVIEkita"
              fetchPriority="high"
              decoding="async"
              className="w-full h-full object-cover grayscale contrast-125 hover:grayscale-0 transition-all duration-1000"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0D0D0D] via-transparent to-black/30" />
            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] uppercase tracking-[0.2em] text-white/90">
              <span>01 / KURASI ARSIP FILM TERBARU</span>
              <span className="text-[#E64B33]">JAKARTA · BANDUNG · SURABAYA</span>
            </div>
          </motion.div>
        </div>
      </section>

      {/* BAND 2: EDITORIAL PAPER QUOTE (00:08 - 00:11 in reference video) */}
      <section
        id="manifesto"
        className="bg-[#ECECE8] text-[#141414] py-20 sm:py-28 px-4 sm:px-6 lg:px-10"
      >
        <div className="max-w-4xl mx-auto text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-[#E64B33] mb-6">
            VISI PRODUK · MOVIEKITA
          </p>

          <MaskedText
            as="h2"
            lines={[
              '“Making Every Movie Experience',
              'Easier, Faster, and More',
              'Enjoyable.”',
            ]}
            className="font-serif text-[clamp(2rem,4.5vw,3.75rem)] leading-[1.15] text-[#141414]"
          />

          <p className="mt-8 max-w-2xl mx-auto text-sm sm:text-base text-[#4A4A46] leading-relaxed">
            Tidak ada lagi pencarian jadwal yang tersebar atau kekhawatiran kursi terbeli
            orang lain bersamaan. Harga tiket dan biaya administrasi ditampilkan transparan
            sebelum pembayaran.
          </p>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="mt-12 relative aspect-[16/9] max-w-3xl mx-auto overflow-hidden border border-[#141414]/15"
          >
            <img
              src="https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=1400&q=80"
              alt="Penonton menikmati pemutaran film di teater"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover grayscale contrast-115"
            />
          </motion.div>
        </div>
      </section>

      {/* BAND 3: VERMILION INK-REVEAL CORE FLOW (00:11 - 00:13 in reference video) */}
      <section className="bg-[#E64B33] text-white py-20 sm:py-28 px-4 sm:px-6 lg:px-10">
        <div className="max-w-[1440px] mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-white/25 pb-8 mb-14">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-white/85 mb-3">
                ALUR TRANSAKSI INTI · MVP
              </p>
              <MaskedText
                as="h2"
                lines={['SATU ALUR RINGKAS,', 'DARI PILIH FILM KE E-TIKET']}
                className="font-serif text-3xl sm:text-5xl leading-[1.08]"
              />
            </div>
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-white/90 max-w-sm">
              DISCOVER → JADWAL → KUNCI KURSI → BAYAR → E-TIKET QR
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-start">
            <div className="space-y-6">
              <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.2em] border-b border-white/25 pb-2">
                <span>01 / ATOMIC SEAT HOLD</span>
                <span>7 MENIT RESERVASI</span>
              </div>
              <InkReveal
                src="https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=1200&q=80"
                alt="Pemilihan kursi atomik bebas double booking"
                caption="ZERO DOUBLE-BOOKING · SERVER-SIDE LOCK"
                className="aspect-[4/3] border border-white/20"
              />
              <div className="flex items-start gap-4 pt-2">
                <Lock className="w-5 h-5 shrink-0 mt-1" />
                <p className="text-sm sm:text-base text-white/95 leading-relaxed">
                  Setiap kursi yang Anda pilih dikunci secara atomik di database Cloud Firestore
                  selama 7 menit dengan penghitung waktu mundur yang sinkron dengan server.
                </p>
              </div>
            </div>

            <div className="space-y-6 lg:mt-16">
              <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.2em] border-b border-white/25 pb-2">
                <span>02 / TRANSPARAN & E-TIKET QR</span>
                <span>QRIS & VIRTUAL ACCOUNT</span>
              </div>
              <InkReveal
                src="https://images.unsplash.com/photo-1440404653325-ab127d49abc1?w=1200&q=80"
                alt="Tiket digital QR terverifikasi"
                caption="VERIFIKASI PEMBAYARAN IDEMPOTENT"
                className="aspect-[4/3] border border-white/20"
              />
              <div className="flex items-start gap-4 pt-2">
                <QrCode className="w-5 h-5 shrink-0 mt-1" />
                <p className="text-sm sm:text-base text-white/95 leading-relaxed">
                  Rincian harga tiket dan biaya admin tampil jelas sebelum checkout. Setelah
                  pembayaran terverifikasi, e-ticket QR unik langsung diterbitkan untuk
                  setiap kursi.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BAND 4: INTERACTIVE 3D FILM SPINE SHELF (00:00 - 00:01 & 00:24 - 00:25 in reference video) */}
      <section className="bg-[#0D0D0D] text-[#F5F7FA] py-20 px-4 sm:px-6 lg:px-10 border-b border-white/10">
        <div className="max-w-[1440px] mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#E64B33] mb-2">
                ARSIP FILM · INTERAKTIF 3D SPINE SHELF
              </p>
              <h2 className="font-serif text-3xl sm:text-4xl text-white">
                Pilih Film dari Rak Koleksi
              </h2>
            </div>
            <EditorialButton href="/movies" variant="dark">
              BUKA KATALOG LENGKAP
            </EditorialButton>
          </div>

          <FilmSpineShelf movies={movies} loading={loadingMovies} compact />
        </div>
      </section>

      {/* BAND 5: SPLIT-SCREEN VERMILION CTA (00:21 - 00:23 in reference video) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 min-h-[460px]">
        <div className="relative min-h-[300px] lg:min-h-[460px] bg-[#141414] overflow-hidden">
          <InkReveal
            src="https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1400&q=80"
            alt="Layar bioskop klasik MOVIEkita"
            className="w-full h-full min-h-[300px] lg:min-h-[460px]"
          />
        </div>
        <div className="bg-[#E64B33] text-white p-8 sm:p-14 lg:p-16 flex flex-col justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-white/80 mb-4">
              NOW SHOWING · 2026
            </p>
            <MaskedText
              as="h2"
              lines={['SIAP MENONTON', 'MALAM INI?']}
              className="font-serif text-4xl sm:text-6xl leading-[1.02]"
            />
            <p className="mt-6 max-w-md text-sm sm:text-base text-white/90 leading-relaxed">
              Jelajahi seluruh jadwal tayang di Jakarta, Bandung, dan Surabaya serta amankan
              kursi terbaik Anda sekarang.
            </p>
          </div>

          <div className="mt-10 max-w-sm">
            <EditorialButton href="/movies" variant="vermilion" withArrowCircle>
              LIHAT FILM &amp; JADWAL
            </EditorialButton>
          </div>
        </div>
      </section>
    </div>
  );
}
