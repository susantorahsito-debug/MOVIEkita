'use client';

import { useEffect, useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { LogOut, CheckCircle2, AlertCircle, Loader2, Shield } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, ApiClientError } from '@/lib/api';
import { MaskedText } from '@/components/motion/MaskedText';
import { EditorialButton } from '@/components/motion/EditorialButton';

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading, logout, refreshUser } = useAuth();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/auth/login');
      return;
    }
    if (user) {
      setName(user.name);
      setPhone(user.phone || '');
    }
  }, [user, loading, router]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);

    if (name.trim().length < 2) {
      setErrorMsg('Nama minimal 2 karakter.');
      return;
    }

    setSaving(true);
    try {
      await apiFetch('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim() || null,
        }),
      });
      await refreshUser();
      setSuccessMsg('Profil berhasil diperbarui.');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Gagal memperbarui profil.');
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
    router.push('/');
  }

  if (loading || !user) {
    return (
      <div className="min-h-[calc(100vh-5rem)] bg-[#0D0D0D] flex items-center justify-center px-4">
        <div className="w-full max-w-2xl border border-white/10 bg-[#161616] p-8 space-y-4 animate-pulse">
          <div className="h-6 w-40 bg-white/10" />
          <div className="h-10 w-64 bg-white/10" />
          <div className="h-24 w-full bg-white/10" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#ECECE8] text-[#141414] py-14 px-4 sm:px-6 lg:px-10">
      <div className="max-w-3xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#141414]/20 pb-5 mb-8">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#E64B33]">
              AKUN PENGGUNA · {user.role.toUpperCase()}
            </span>
            <MaskedText
              as="h1"
              lines={['Profil Saya']}
              className="font-serif text-4xl sm:text-5xl text-[#141414] mt-1"
            />
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] px-4 py-2.5 border border-[#141414]/35 hover:bg-[#141414] hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {loggingOut ? 'KELUAR...' : 'KELUAR'}
          </button>
        </div>

        <div className="bg-white border border-[#141414]/15 p-6 sm:p-10">
          {user.role === 'admin' && (
            <div className="mb-6 flex items-center justify-between gap-4 border border-amber-600/30 bg-amber-50 px-4 py-3">
              <div className="flex items-center gap-2.5 text-sm text-amber-950">
                <Shield className="w-4 h-4 text-amber-700" />
                <span>Anda masuk sebagai Administrator MOVIEkita.</span>
              </div>
              <Link
                href="/admin"
                className="font-mono text-[11px] uppercase tracking-[0.18em] text-amber-900 underline"
              >
                Buka Dashboard
              </Link>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="mb-6 flex items-start gap-2.5 border border-[#2EAD72] bg-[#2EAD72]/10 px-4 py-3 text-sm text-[#141414]"
            >
              <CheckCircle2 className="w-4 h-4 text-[#2EAD72] shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="mb-6 flex items-start gap-2.5 border border-[#E05252] bg-[#E05252]/10 px-4 py-3 text-sm text-[#141414]"
            >
              <AlertCircle className="w-4 h-4 text-[#E05252] shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-5">
            <div>
              <label
                htmlFor="profileEmail"
                className="block font-mono text-[11px] uppercase tracking-[0.18em] text-[#555550] mb-1.5"
              >
                Email Terdaftar
              </label>
              <input
                id="profileEmail"
                type="email"
                value={user.email}
                disabled
                className="w-full bg-[#ECECE8]/70 border border-[#141414]/15 px-4 py-3 text-sm text-[#555550] cursor-not-allowed"
              />
            </div>

            <div>
              <label
                htmlFor="profileName"
                className="block font-mono text-[11px] uppercase tracking-[0.18em] text-[#555550] mb-1.5"
              >
                Nama Lengkap
              </label>
              <input
                id="profileName"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-white border border-[#141414]/25 px-4 py-3 text-sm text-[#141414] focus:border-[#E64B33] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="profilePhone"
                className="block font-mono text-[11px] uppercase tracking-[0.18em] text-[#555550] mb-1.5"
              >
                Nomor Telepon / WhatsApp
              </label>
              <input
                id="profilePhone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812xxxxxxxx"
                className="w-full bg-white border border-[#141414]/25 px-4 py-3 text-sm text-[#141414] focus:border-[#E64B33] focus:outline-none"
              />
            </div>

            <div className="pt-2">
              <EditorialButton
                type="submit"
                variant="light"
                disabled={saving}
                withArrowCircle
                className="w-full sm:w-auto"
              >
                {saving ? (
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    MENYIMPAN...
                  </span>
                ) : (
                  'SIMPAN PERUBAHAN'
                )}
              </EditorialButton>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
