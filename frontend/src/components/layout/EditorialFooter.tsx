import Link from 'next/link';

export function EditorialFooter() {
  return (
    <footer className="bg-[#0D0D0D] border-t border-white/10 text-[#A7AFBD]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <span className="w-7 h-7 bg-[#E64B33] text-white font-serif font-bold text-sm flex items-center justify-center">
            MK
          </span>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-white">
              © 2026 MOVIEKITA. ALL RIGHTS RESERVED.
            </p>
            <p className="text-xs text-[#A7AFBD] mt-0.5">
              Indonesia · Rupiah (IDR) · Cinema Ticketing MVP
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 font-mono text-[11px] uppercase tracking-[0.18em]">
          <Link href="/movies" className="hover:text-white transition-colors">
            KATALOG FILM
          </Link>
          <Link href="/cinemas" className="hover:text-white transition-colors">
            BIOSKOP
          </Link>
          <Link href="/tickets" className="hover:text-white transition-colors">
            TIKET SAYA
          </Link>
          <Link href="/profile" className="hover:text-white transition-colors">
            PROFIL
          </Link>
        </div>
      </div>
    </footer>
  );
}
