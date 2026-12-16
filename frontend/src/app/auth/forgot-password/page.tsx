'use client';

import { useState, FormEvent } from 'react';
import Link from 'next/link';
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { MaskedText } from '@/components/motion/MaskedText';
import { EditorialButton } from '@/components/motion/EditorialButton';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setSentMessage(null);

    if (!email.trim()) {
      setErrorMessage('Email wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });
      setSentMessage(res.message);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Gagal memproses permintaan. Silakan coba lagi.');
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
            PEMULIHAN AKUN
          </span>
          <Link
            href="/auth/login"
            className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#A7AFBD] hover:text-white"
          >
            ← KEMBALI
          </Link>
        </div>

        <MaskedText
          as="h1"
          lines={['Lupa Password']}
          className="font-serif text-3xl sm:text-4xl text-white"
        />
        <p className="mt-2 text-sm text-[#A7AFBD]">
          Masukkan email terdaftar untuk menerima tautan pengaturan ulang password.
        </p>

        {sentMessage && (
          <div
            role="status"
            className="mt-6 flex items-start gap-2.5 border border-[#2EAD72]/60 bg-[#2EAD72]/10 px-4 py-3 text-sm text-[#F5F7FA]"
          >
            <CheckCircle2 className="w-4 h-4 text-[#2EAD72] shrink-0 mt-0.5" />
            <span>{sentMessage}</span>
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

        <form onSubmit={handleSubmit} className="mt-7 space-y-5" noValidate>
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
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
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
                MENGIRIM...
              </span>
            ) : (
              'KIRIM TAUTAN RESET'
            )}
          </EditorialButton>
        </form>
      </div>
    </div>
  );
}
