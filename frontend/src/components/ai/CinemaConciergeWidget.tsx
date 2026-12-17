'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Sparkles, X, Send, ArrowUpRight, Film, Ticket, RotateCcw } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

interface ConciergeRecommendation {
  type: 'movie' | 'showtime';
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  href: string;
  posterUrl?: string;
  price?: number;
}

interface ConciergeApiResult {
  reply: string;
  recommendations: ConciergeRecommendation[];
  mode: 'ai-gateway' | 'smart-fallback';
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  recommendations?: ConciergeRecommendation[];
}

const STARTER_PROMPTS = [
  'Film populer yang sedang tayang sekarang?',
  'Jadwal tayang di Jakarta di bawah Rp60.000',
  'Rekomendasi film thriller atau misteri',
  'Bioskop MOVIEkita ada di kota mana saja?',
];

const INITIAL_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Halo! Saya MOVIEkita Cinema Concierge. Tanyakan rekomendasi film berdasarkan genre, kota, jam tayang, atau budget tiket Anda.',
};

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function CinemaConciergeWidget() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open, loading]);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const payloadMessages = nextMessages
        .filter((m) => m.id !== 'welcome')
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await apiFetch<ConciergeApiResult>('/ai/concierge', {
        method: 'POST',
        body: JSON.stringify({ messages: payloadMessages }),
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          recommendations: res.recommendations,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content:
            'Maaf, AI Concierge sedang sibuk. Silakan coba lagi sebentar lagi atau jelajahi katalog di halaman Film.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const resetChat = () => {
    setMessages([INITIAL_MESSAGE]);
    setInput('');
  };

  if (user?.role === 'admin') {
    return null;
  }

  return (
    <>
      {/* Floating Trigger Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Buka AI Cinema Concierge"
          className="fixed bottom-5 right-5 z-[60] inline-flex items-center gap-2.5 bg-[#E64B33] hover:bg-[#F04438] text-white px-4 py-3 border border-white/20 shadow-[0_14px_35px_rgba(0,0,0,0.6)] transition-all cursor-pointer group"
        >
          <Sparkles className="w-4 h-4 shrink-0 transition-transform group-hover:rotate-12" />
          <span className="font-mono text-[11px] uppercase tracking-[0.18em]">
            AI CONCIERGE
          </span>
        </button>
      )}

      {/* Editorial Chat Drawer */}
      {open && (
        <aside
          role="dialog"
          aria-label="MOVIEkita AI Cinema Concierge"
          className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[400px] h-[560px] max-h-[82vh] z-[65] bg-[#0D0D0D] text-[#F5F7FA] border border-white/20 shadow-[0_24px_70px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3.5 border-b border-white/15 bg-[#141414] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 bg-[#E64B33] flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </span>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#E64B33]">
                  MOVIEKITA AI
                </p>
                <h2 className="font-serif text-lg leading-tight text-white">
                  Cinema Concierge
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={resetChat}
                aria-label="Reset percakapan"
                title="Mulai percakapan baru"
                className="p-1.5 border border-white/15 text-[#A7AFBD] hover:text-white hover:border-white/40 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Tutup AI Cinema Concierge"
                className="p-1.5 border border-white/15 text-[#A7AFBD] hover:text-white hover:border-[#E64B33] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-4 py-4 space-y-4 scroll-smooth"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[88%] px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-[#E64B33] text-white'
                      : 'bg-[#17171A] border border-white/15 text-[#F5F7FA]'
                  }`}
                >
                  {msg.content}
                </div>

                {/* Clickable Movie / Showtime Recommendation Cards */}
                {msg.recommendations && msg.recommendations.length > 0 && (
                  <div className="mt-2.5 w-full space-y-2">
                    {msg.recommendations.map((rec) => (
                      <Link
                        key={`${rec.type}-${rec.id}`}
                        href={rec.href}
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-3 p-2.5 bg-[#141414] border border-white/15 hover:border-[#E64B33] transition-colors group"
                      >
                        {rec.posterUrl ? (
                          <img
                            src={rec.posterUrl}
                            alt={rec.title}
                            loading="lazy"
                            decoding="async"
                            className="w-11 h-14 object-cover shrink-0 border border-white/10"
                          />
                        ) : (
                          <div className="w-11 h-14 bg-[#1E1E24] flex items-center justify-center shrink-0">
                            {rec.type === 'showtime' ? (
                              <Ticket className="w-4 h-4 text-[#E64B33]" />
                            ) : (
                              <Film className="w-4 h-4 text-[#E64B33]" />
                            )}
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-serif text-sm text-white truncate group-hover:text-[#E64B33] transition-colors">
                              {rec.title}
                            </p>
                            <ArrowUpRight className="w-3.5 h-3.5 text-[#E64B33] shrink-0" />
                          </div>
                          <p className="text-[11px] text-[#A7AFBD] truncate">
                            {rec.subtitle}
                          </p>
                          <div className="mt-1 flex items-center justify-between gap-2 font-mono text-[10px] text-white/80">
                            <span className="truncate">{rec.meta}</span>
                            {rec.price !== undefined && (
                              <span className="text-[#E64B33] shrink-0">
                                {formatRupiah(rec.price)}
                              </span>
                            )}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-start">
                <div className="px-3.5 py-2.5 bg-[#17171A] border border-white/15 font-mono text-[11px] text-[#A7AFBD] animate-pulse">
                  Mencari film &amp; jadwal terbaik...
                </div>
              </div>
            )}

            {/* Quick Starter Chips on fresh chat */}
            {messages.length === 1 && !loading && (
              <div className="pt-1 space-y-1.5">
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A7AFBD]">
                  COBA TANYAKAN:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="text-left text-[11px] px-2.5 py-1.5 border border-white/15 bg-[#141414] text-[#D4D8E0] hover:border-[#E64B33] hover:text-white transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 border-t border-white/15 bg-[#141414] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tanya film, kota, jadwal, atau budget..."
              disabled={loading}
              maxLength={800}
              className="flex-1 bg-[#0D0D0D] border border-white/20 px-3 py-2 text-xs sm:text-[13px] text-white placeholder:text-white/35 focus:border-[#E64B33] focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading || input.trim().length === 0}
              aria-label="Kirim pesan"
              className="p-2.5 bg-[#E64B33] hover:bg-[#F04438] text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
