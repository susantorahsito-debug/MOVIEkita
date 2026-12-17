'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError } from '@/lib/api';
import { MaskedText } from '@/components/motion/MaskedText';
import { EditorialButton } from '@/components/motion/EditorialButton';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage('Email dan password wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login({ email: email.trim(), password });
      if (loggedInUser.role === 'admin') {
        router.push('/profile');
      } else {
        router.push('/profile');
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Gagal masuk. Periksa koneksi Anda dan coba lagi.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] text-[#F5F7FA] flex items-center justify-center px-4 py-14">
      <div className="w-full max-w-md border border-white/15 bg-[#161616] p-7 sm:p-10">
        <div className="flex items-center justify-between border-b border-white/15 pb-4 mb-7">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E64B33]">
            AKSES AKUN
          </span>
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#A7AFBD]">
            MOVIEKITA
          </span>
        </div>

        <MaskedText
          as="h1"
          lines={['Masuk ke MOVIEkita']}
          className="font-serif text-3xl sm:text-4xl text-white"
        />
        <p className="mt-2 text-sm text-[#A7AFBD]">
          Masuk untuk memesan kursi, mengelola e-ticket, dan melihat riwayat transaksi.
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2.5 border border-[#E05252]/60 bg-[#E05252]/10 px-4 py-3 text-sm text-[#F5F7FA]"
          >
            <AlertCircle className="w-4 h-4 text-[#E05252] shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="mt-7">
          <GoogleAuthButton
            mode="login"
            disabled={submitting}
            onSuccess={() => {
              setErrorMessage(null);
              router.push('/profile');
            }}
            onError={(msg) => setErrorMessage(msg)}
          />
        </div>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/15" />
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A7AFBD]">
            ATAU DENGAN EMAIL
          </span>
          <div className="h-px flex-1 bg-white/15" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div>
            <label
              htmlFor="email"
              className="block font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7AFBD] mb-2"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full bg-[#0D0D0D] border border-white/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E64B33] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label
                htmlFor="password"
                className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7AFBD]"
              >
                Password
              </label>
              <Link
                href="/auth/forgot-password"
                className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E64B33] hover:underline"
              >
                Lupa Password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full bg-[#0D0D0D] border border-white/20 px-4 py-3 pr-11 text-sm text-white placeholder:text-white/35 focus:border-[#E64B33] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A7AFBD] hover:text-white p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <EditorialButton
            type="submit"
            variant="vermilion"
            disabled={submitting}
            withArrowCircle
            className="w-full bg-[#E64B33] border-[#E64B33] hover:bg-[#F04438] hover:text-white"
          >
            {submitting ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                MEMPROSES...
              </span>
            ) : (
              'MASUK SEKARANG'
            )}
          </EditorialButton>
        </form>

        <p className="mt-7 pt-5 border-t border-white/10 text-xs text-[#A7AFBD] text-center">
          Belum punya akun MOVIEkita?{' '}
          <Link href="/auth/register" className="text-[#E64B33] hover:underline font-medium">
            Daftar sekarang
          </Link>
        </p>
      </div>
    </div>
  );
}
