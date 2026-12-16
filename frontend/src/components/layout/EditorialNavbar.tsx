'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Menu, X, User as UserIcon, Shield } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const navLinks = [
  { href: '/', label: 'BERANDA' },
  { href: '/movies', label: 'FILM' },
  { href: '/cinemas', label: 'BIOSKOP' },
  { href: '/tickets', label: 'TIKET SAYA' },
];

export function EditorialNavbar() {
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="fixed top-0 inset-x-0 z-50 h-20 bg-[#0D0D0D]/92 backdrop-blur-md border-b border-white/10">
      <div className="max-w-[1440px] mx-auto h-full px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4">
        {/* Left Navigation Pills */}
        <nav aria-label="Navigasi utama" className="hidden lg:flex items-center gap-2">
          {navLinks.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`font-mono text-[11px] tracking-[0.18em] px-3.5 py-2 border transition-colors ${
                  active
                    ? 'border-[#E64B33] text-white bg-[#E64B33]/15'
                    : 'border-white/20 text-[#A7AFBD] hover:border-white/60 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Mobile Menu Trigger */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={mobileOpen}
          className="lg:hidden p-2 border border-white/25 text-white hover:border-[#E64B33]"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>

        {/* Center Vermilion Stamp Logo */}
        <Link
          href="/"
          className="flex items-center gap-2.5 group"
          aria-label="MOVIEkita Beranda"
        >
          <span className="w-8 h-8 bg-[#E64B33] text-white font-serif font-bold text-lg flex items-center justify-center tracking-tighter group-hover:bg-[#F04438] transition-colors">
            MK
          </span>
          <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-white leading-tight hidden sm:block">
            MOVIE
            <br />
            KITA
          </span>
        </Link>

        {/* Right Actions */}
        <div className="flex items-center gap-2.5">
          <Link
            href="/movies"
            className="hidden sm:inline-flex items-center font-mono text-[11px] uppercase tracking-[0.18em] px-3.5 py-2 border border-[#E64B33] text-[#F5F7FA] hover:bg-[#E64B33] hover:text-white transition-colors"
          >
            PESAN TIKET
          </Link>

          {loading ? (
            <span className="w-20 h-9 border border-white/15 bg-white/5 animate-pulse" />
          ) : user ? (
            <div className="flex items-center gap-2">
              {user.role === 'admin' && (
                <Link
                  href="/admin"
                  className="hidden md:inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.14em] px-3 py-2 border border-amber-400/50 text-amber-300 hover:bg-amber-400/15 transition-colors"
                >
                  <Shield className="w-3.5 h-3.5" />
                  ADMIN
                </Link>
              )}
              <Link
                href="/profile"
                className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] px-3.5 py-2 border border-white/25 text-white hover:border-white transition-colors"
              >
                <UserIcon className="w-3.5 h-3.5 text-[#E64B33]" />
                <span className="max-w-[110px] truncate uppercase">
                  {user.name.split(' ')[0]}
                </span>
              </Link>
            </div>
          ) : (
            <Link
              href="/auth/login"
              className="font-mono text-[11px] uppercase tracking-[0.18em] px-3.5 py-2 border border-white/25 text-white hover:border-[#E64B33] hover:text-[#E64B33] transition-colors"
            >
              MASUK
            </Link>
          )}
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#0D0D0D] border-b border-white/15 px-4 py-5 space-y-2">
          {navLinks.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`block font-mono text-xs tracking-[0.2em] px-4 py-3 border ${
                  active
                    ? 'border-[#E64B33] text-white bg-[#E64B33]/15'
                    : 'border-white/15 text-[#A7AFBD]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          {user?.role === 'admin' && (
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className="block font-mono text-xs tracking-[0.2em] px-4 py-3 border border-amber-400/40 text-amber-300"
            >
              ADMIN DASHBOARD
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
