'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Film,
  Building2,
  CalendarClock,
  Receipt,
  QrCode,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { EditorialButton } from '@/components/motion/EditorialButton';

const adminNavItems = [
  { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/admin/movies', label: 'Film', icon: Film },
  { href: '/admin/cinemas', label: 'Bioskop & Studio', icon: Building2 },
  { href: '/admin/showtimes', label: 'Jadwal', icon: CalendarClock },
  { href: '/admin/transactions', label: 'Transaksi', icon: Receipt },
  { href: '/admin/verify', label: 'Verifikasi QR', icon: QrCode },
];

export function AdminShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/auth/login');
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] py-14 px-4 sm:px-6 lg:px-10">
        <div className="max-w-[1440px] mx-auto space-y-6 animate-pulse">
          <div className="h-12 w-64 bg-white/10" />
          <div className="h-72 w-full bg-white/10" />
        </div>
      </div>
    );
  }

  if (user.role !== 'admin') {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] text-[#F5F7FA] flex items-center justify-center px-4 py-16">
        <div className="max-w-md w-full border border-[#E05252]/40 bg-[#161616] p-8 text-center">
          <ShieldAlert className="w-10 h-10 text-[#E05252] mx-auto mb-4" />
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E64B33]">
            403 FORBIDDEN
          </p>
          <h1 className="font-serif text-3xl text-white mt-2">Akses Ditolak</h1>
          <p className="mt-3 text-sm text-[#A7AFBD]">
            Halaman ini khusus untuk Administrator MOVIEkita. Akun Anda ({user.email})
            berperan sebagai customer.
          </p>
          <div className="mt-7 flex justify-center">
            <EditorialButton href="/" variant="dark">
              KEMBALI KE BERANDA
            </EditorialButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] text-[#F5F7FA]">
      <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row">
        {/* Admin Sidebar / Mobile Horizontal Nav */}
        <aside className="lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#121214] p-4 lg:p-6">
          <div className="hidden lg:block border-b border-white/10 pb-4 mb-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#E64B33]">
              ADMIN CONSOLE
            </p>
            <p className="text-xs text-[#A7AFBD] mt-1 truncate">{user.email}</p>
          </div>

          <nav
            aria-label="Navigasi admin"
            className="flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:pb-0"
          >
            {adminNavItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/admin'
                  ? pathname === '/admin'
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`shrink-0 inline-flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.16em] px-3.5 py-2.5 border transition-colors ${
                    active
                      ? 'border-[#E64B33] bg-[#E64B33]/15 text-white'
                      : 'border-white/10 text-[#A7AFBD] hover:border-white/30 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#E64B33]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <div className="flex-1 p-5 sm:p-8 lg:p-10 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-6 mb-8">
            <div>
              {subtitle && (
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#E64B33] mb-1.5">
                  {subtitle}
                </p>
              )}
              <h1 className="font-serif text-3xl sm:text-4xl text-white">{title}</h1>
            </div>
            {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
