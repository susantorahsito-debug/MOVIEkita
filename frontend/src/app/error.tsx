'use client';

import { useEffect } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { EditorialButton } from '@/components/motion/EditorialButton';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('MOVIEkita UI error:', error);
  }, [error]);

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] text-[#F5F7FA] flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full border border-[#E05252]/40 bg-[#161616] p-8 sm:p-12 text-center">
        <AlertCircle className="w-10 h-10 text-[#E05252] mx-auto mb-4" />
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#E64B33]">
          TERJADI KESALAHAN
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl text-white mt-2">
          Gagal Memuat Halaman
        </h1>
        <p className="mt-3 text-sm text-[#A7AFBD] leading-relaxed">
          Maaf, terjadi gangguan saat menampilkan halaman ini. Silakan muat ulang atau
          kembali ke beranda.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] px-5 py-3 bg-[#E64B33] text-white hover:bg-[#F04438] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            COBA LAGI
          </button>
          <EditorialButton href="/" variant="dark">
            KE BERANDA
          </EditorialButton>
        </div>
      </div>
    </div>
  );
}
