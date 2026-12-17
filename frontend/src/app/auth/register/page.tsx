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

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    const errors: Record<string, string> = {};

    if (name.trim().length < 2) {
      errors.name = 'Nama minimal 2 karakter.';
    }
    if (!email.includes('@')) {
      errors.email = 'Format email tidak valid.';
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      errors.password = 'Minimal 8 karakter dengan kombinasi huruf dan angka.';
    }
    if (password !== confirmPassword) {
      errors.confirmPassword = 'Konfirmasi password tidak cocok.';
    }
    if (!acceptedTerms) {
      errors.terms = 'Anda harus menyetujui ketentuan layanan MOVIEkita.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
      });
      router.push('/profile');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
        if (err.details) {
          const serverErrors: Record<string, string> = {};
          for (const d of err.details) {
            serverErrors[d.field] = d.message;
          }
          setFieldErrors(serverErrors);
        }
      } else {
        setErrorMessage('Gagal membuat akun. Silakan coba lagi.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] text-[#F5F7FA] flex items-center justify-center px-4 py-14">
      <div className="w-full max-w-lg border border-white/15 bg-[#161616] p-7 sm:p-10">
        <div className="flex items-center justify-between border-b border-white/15 pb-4 mb-7">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E64B33]">
            REGISTRASI CUSTOMER
          </span>
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#A7AFBD]">
            MOVIEKITA
          </span>
        </div>

        <MaskedText
          as="h1"
          lines={['Buat Akun Baru']}
          className="font-serif text-3xl sm:text-4xl text-white"
        />
        <p className="mt-2 text-sm text-[#A7AFBD]">
          Daftar gratis untuk menikmati pemesanan tiket bioskop cepat dan e-ticket digital.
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
            mode="register"
            disabled={submitting}
            onSuccess={() => {
              setErrorMessage(null);
              router.push('/profile');
            }}
            onError={(msg) => setErrorMessage(msg)}
          />
          <p className="mt-2 text-[11px] text-[#A7AFBD] text-center">
            Daftar otomatis dan langsung masuk menggunakan akun Gmail Anda.
          </p>
        </div>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/15" />
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#A7AFBD]">
            ATAU DAFTAR MANUAL
          </span>
          <div className="h-px flex-1 bg-white/15" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="name"
              className="block font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7AFBD] mb-1.5"
            >
              Nama Lengkap
            </label>
            <input
              id="name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Raka Pratama"
              className="w-full bg-[#0D0D0D] border border-white/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E64B33] focus:outline-none"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-[#E05252]">{fieldErrors.name}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="email"
                className="block font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7AFBD] mb-1.5"
              >
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full bg-[#0D0D0D] border border-white/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E64B33] focus:outline-none"
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-[#E05252]">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="phone"
                className="block font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7AFBD] mb-1.5"
              >
                No. WhatsApp (Opsional)
              </label>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full bg-[#0D0D0D] border border-white/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E64B33] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7AFBD] mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 karakter (huruf & angka)"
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
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-[#E05252]">{fieldErrors.password}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="block font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7AFBD] mb-1.5"
            >
              Konfirmasi Password
            </label>
            <input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ulangi password"
              className="w-full bg-[#0D0D0D] border border-white/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E64B33] focus:outline-none"
            />
            {fieldErrors.confirmPassword && (
              <p className="mt-1 text-xs text-[#E05252]">{fieldErrors.confirmPassword}</p>
            )}
          </div>

          <div className="pt-1">
            <label className="flex items-start gap-2.5 text-xs text-[#A7AFBD] cursor-pointer">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 accent-[#E64B33]"
              />
              <span>
                Saya menyetujui Syarat Layanan &amp; Kebijakan Privasi MOVIEkita.
              </span>
            </label>
            {fieldErrors.terms && (
              <p className="mt-1 text-xs text-[#E05252]">{fieldErrors.terms}</p>
            )}
          </div>

          <EditorialButton
            type="submit"
            variant="vermilion"
            disabled={submitting}
            withArrowCircle
            className="w-full bg-[#E64B33] border-[#E64B33] hover:bg-[#F04438] hover:text-white mt-2"
          >
            {submitting ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                MENDAFTARKAN...
              </span>
            ) : (
              'DAFTAR AKUN'
            )}
          </EditorialButton>
        </form>

        <p className="mt-7 pt-5 border-t border-white/10 text-xs text-[#A7AFBD] text-center">
          Sudah punya akun?{' '}
          <Link href="/auth/login" className="text-[#E64B33] hover:underline font-medium">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
