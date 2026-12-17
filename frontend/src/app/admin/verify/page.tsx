'use client';

import { FormEvent, useState } from 'react';
import { QrCode, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { apiFetch, ApiClientError } from '@/lib/api';
import { formatTimeWIB } from '@/lib/format';
import { AdminShell } from '@/components/layout/AdminShell';

interface VerifyResult {
  verified: boolean;
  ticketCode: string;
  usedAt: string;
  seat: string;
  movieTitle: string;
  cinemaName: string;
  studioName: string;
  startsAt: string;
}

export default function AdminVerifyPage() {
  const [ticketToken, setTicketToken] = useState('');
  const [showtimeId, setShowtimeId] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<VerifyResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (!ticketToken.trim()) return;

    setVerifying(true);
    setResult(null);
    setErrorMsg(null);

    try {
      const res = await apiFetch<VerifyResult>('/tickets/verify', {
        method: 'POST',
        body: JSON.stringify({
          ticketToken: ticketToken.trim(),
          ...(showtimeId.trim() ? { showtimeId: showtimeId.trim() } : {}),
        }),
      });
      setResult(res);
      setTicketToken('');
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError
          ? err.message
          : 'Gagal memverifikasi tiket.'
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <AdminShell
      title="Verifikasi E-Ticket QR"
      subtitle="CHECK-IN PINTU MASUK STUDIO"
    >
      <div className="max-w-xl space-y-6">
        <form
          onSubmit={handleVerify}
          className="border border-white/15 bg-[#161616] p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center gap-3 border-b border-white/10 pb-4">
            <QrCode className="w-6 h-6 text-[#E64B33]" />
            <div>
              <h2 className="font-serif text-2xl text-white">Pindai / Input Token QR</h2>
              <p className="text-xs text-[#A7AFBD]">
                Verifikasi bersifat atomik satu kali pakai (`valid` → `used`).
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="ticketToken"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#A7AFBD] mb-1.5"
            >
              Token QR Tiket
            </label>
            <input
              id="ticketToken"
              type="text"
              required
              value={ticketToken}
              onChange={(e) => setTicketToken(e.target.value)}
              placeholder="Contoh: TKT-A1B2C3D4.9f8e7d..."
              className="w-full bg-[#0D0D0D] border border-white/20 px-4 py-3 font-mono text-sm text-white placeholder:text-white/30 focus:border-[#E64B33] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="showtimeId"
              className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#A7AFBD] mb-1.5"
            >
              ID Sesi Tayang (Opsional — Validasi Studio)
            </label>
            <input
              id="showtimeId"
              type="text"
              value={showtimeId}
              onChange={(e) => setShowtimeId(e.target.value)}
              placeholder="UUID Showtime (kosongkan jika umum)"
              className="w-full bg-[#0D0D0D] border border-white/20 px-4 py-3 font-mono text-sm text-white placeholder:text-white/30 focus:border-[#E64B33] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={verifying}
            className="w-full inline-flex items-center justify-center gap-2 font-mono text-xs uppercase tracking-[0.18em] py-3.5 bg-[#E64B33] text-white hover:bg-[#F04438] cursor-pointer disabled:opacity-50"
          >
            {verifying && <Loader2 className="w-4 h-4 animate-spin" />}
            VERIFIKASI &amp; TANDAI USED
          </button>
        </form>

        {result && (
          <div
            role="status"
            className="border border-[#2EAD72] bg-[#2EAD72]/10 p-6 space-y-3"
          >
            <div className="flex items-center gap-2.5 text-[#2EAD72]">
              <CheckCircle2 className="w-6 h-6" />
              <h3 className="font-serif text-2xl text-white">Tiket Valid — Silakan Masuk</h3>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-white/10">
              <div>
                <span className="text-[#A7AFBD] block">Kode Tiket</span>
                <strong className="font-mono text-white">{result.ticketCode}</strong>
              </div>
              <div>
                <span className="text-[#A7AFBD] block">Kursi</span>
                <strong className="font-mono text-lg text-[#2EAD72]">
                  {result.seat}
                </strong>
              </div>
              <div>
                <span className="text-[#A7AFBD] block">Film</span>
                <strong className="text-white">{result.movieTitle}</strong>
              </div>
              <div>
                <span className="text-[#A7AFBD] block">Studio &amp; Waktu</span>
                <strong className="text-white">
                  {result.cinemaName} · {result.studioName} (
                  {formatTimeWIB(result.startsAt)})
                </strong>
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="border border-[#E05252] bg-[#E05252]/10 p-6 flex items-start gap-3"
          >
            <AlertCircle className="w-6 h-6 text-[#E05252] shrink-0" />
            <div>
              <h3 className="font-serif text-xl text-white">Verifikasi Ditolak</h3>
              <p className="text-sm text-[#F5F7FA] mt-1">{errorMsg}</p>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
