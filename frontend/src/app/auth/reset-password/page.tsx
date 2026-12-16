'use client';

import { useState, FormEvent, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { MaskedText } from '@/components/motion/MaskedText';
import { EditorialButton } from '@/components/motion/EditorialButton';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!token.trim()) {
      setErrorMessage('Token reset tidak ditemukan.');
      return;
    }
    if (
      newPassword.length < 8 ||
      !/[A-Za-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      setErrorMessage('Password minimal 8 karakter dengan huruf dan angka.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Konfirmasi password tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: token.trim(), newPassword }),
      });
      setSuccessMessage(res.message);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Gagal memperbarui password.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md border border-white/15 bg-[#161616] p-7 sm:p-10">
      <div className="flex items-center justify-between border-b border-white/15 pb-4 mb-7">
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E64B33]">
          RESET PASSWORD
        </span>
        <Link
          href="/auth/login"
          className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7AFBD] hover:text-white"
        >
          KE LOGIN
        </Link>
      </div>

      <MaskedText
        as="h1"
        lines={['Atur Ulang Password']}
        className="font-serif text-3xl sm:text-4xl text-white"
      />

      {successMessage && (
        <div
          role="status"
          className="mt-6 space-y-3 border border-[#2EAD72]/60 bg-[#2EAD72]/10 px-4 py-3 text-sm text-[#F5F7FA]"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#2EAD72] shrink-0 mt-0.5" />
            <span>{successMessage}</span>
          </div>
          <Link
            href="/auth/login"
            className="inline-block font-mono text-xs uppercase tracking-[0.18em] text-[#2EAD72] hover:underline"
          >
            Masuk sekarang →
          </Link>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-6 flex items-start gap-2.5 border border-[#E05252]/60 bg-[#E05252]/10 px-4 py-3 text-sm text-[#F5F7FA]"
        >
          <AlertCircle className="w-4 h-4 text-[#E05252] shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
        {!initialToken && (
          <div>
            <label
              htmlFor="token"
              className="block font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7AFBD] mb-1.5"
            >
              Token Reset
            </label>
            <input
              id="token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Tempel token reset"
              className="w-full bg-[#0D0D0D] border border-white/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E64B33] focus:outline-none"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="newPassword"
            className="block font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7AFBD] mb-1.5"
          >
            Password Baru
          </label>
          <input
            id="newPassword"
            type="password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Min. 8 karakter (huruf & angka)"
            className="w-full bg-[#0D0D0D] border border-white/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E64B33] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="confirmPassword"
            className="block font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7AFBD] mb-1.5"
          >
            Konfirmasi Password Baru
          </label>
          <input
            id="confirmPassword"
            type="password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Ulangi password baru"
            className="w-full bg-[#0D0D0D] border border-white/20 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E64B33] focus:outline-none"
          />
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
              MENYIMPAN...
            </span>
          ) : (
            'SIMPAN PASSWORD BARU'
          )}
        </EditorialButton>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] text-[#F5F7FA] flex items-center justify-center px-4 py-14">
      <Suspense fallback={<div className="text-sm text-[#A7AFBD]">Memuat...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
