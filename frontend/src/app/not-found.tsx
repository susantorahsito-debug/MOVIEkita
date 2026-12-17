import Link from 'next/link';
import { Film } from 'lucide-react';
import { EditorialButton } from '@/components/motion/EditorialButton';

export default function NotFound() {
  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] text-[#F5F7FA] flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full border border-white/15 bg-[#161616] p-8 sm:p-12 text-center">
        <Film className="w-9 h-9 text-[#E64B33] mx-auto mb-4" />
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#E64B33]">
          404 · HALAMAN TIDAK DITEMUKAN
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl text-white mt-2">
          Reel Tidak Tersedia
        </h1>
        <p className="mt-4 text-sm text-[#A7AFBD] leading-relaxed">
          Halaman yang Anda tuju tidak ditemukan atau telah dipindahkan dari arsip
          MOVIEkita.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <EditorialButton href="/" variant="dark" withArrowCircle>
            KE BERANDA
          </EditorialButton>
          <Link
            href="/movies"
            className="font-mono text-xs uppercase tracking-[0.18em] px-5 py-3 border border-white/25 text-white hover:border-[#E64B33] transition-colors"
          >
            KATALOG FILM
          </Link>
        </div>
      </div>
    </div>
  );
}
