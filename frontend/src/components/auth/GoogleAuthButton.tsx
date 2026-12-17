'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthUser, useAuth } from '@/context/AuthContext';
import { apiFetch, ApiClientError } from '@/lib/api';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      logo_alignment?: 'left' | 'center';
      width?: number;
      locale?: string;
    }
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

function loadGoogleIdentityScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') {
      reject(new Error('Window is not available'));
      return;
    }
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GSI_SCRIPT_SRC}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Gagal memuat Google SDK')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = GSI_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Gagal memuat Google Identity Services'));
    document.head.appendChild(script);
  });
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

interface GoogleAuthButtonProps {
  mode: 'login' | 'register';
  disabled?: boolean;
  onSuccess?: (result: { user: AuthUser; isNewUser: boolean }) => void;
  onError?: (message: string) => void;
}

export function GoogleAuthButton({
  mode,
  disabled = false,
  onSuccess,
  onError,
}: GoogleAuthButtonProps) {
  const { loginWithGoogle } = useAuth();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const gsiContainerRef = useRef<HTMLDivElement | null>(null);

  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const loginWithGoogleRef = useRef(loginWithGoogle);

  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;
  loginWithGoogleRef.current = loginWithGoogle;

  const [clientId, setClientId] = useState<string>(
    () => process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || ''
  );
  const [configChecked, setConfigChecked] = useState<boolean>(
    Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim())
  );
  const [gsiReady, setGsiReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Fallback: fetch clientId from backend /auth/providers if NEXT_PUBLIC_GOOGLE_CLIENT_ID is unset
  useEffect(() => {
    if (clientId) return;
    let cancelled = false;

    apiFetch<{ google: { enabled: boolean; clientId: string | null } }>('/auth/providers')
      .then((res) => {
        if (!cancelled && res?.google?.enabled && res.google.clientId) {
          setClientId(res.google.clientId);
        }
      })
      .catch(() => {
        // Ignore; fallback button will inform user if clicked
      })
      .finally(() => {
        if (!cancelled) {
          setConfigChecked(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;

    loadGoogleIdentityScript()
      .then(() => {
        if (cancelled) return;
        const gsi = window.google?.accounts?.id;
        const container = gsiContainerRef.current;
        if (!gsi || !container) return;

        gsi.initialize({
          client_id: clientId,
          auto_select: false,
          cancel_on_tap_outside: true,
          callback: async (response: GoogleCredentialResponse) => {
            if (!response.credential) {
              onErrorRef.current?.('Autentikasi Google dibatalkan atau gagal.');
              return;
            }

            setSubmitting(true);
            try {
              const result = await loginWithGoogleRef.current(response.credential);
              onSuccessRef.current?.(result);
            } catch (err) {
              if (err instanceof ApiClientError) {
                onErrorRef.current?.(err.message);
              } else {
                onErrorRef.current?.('Gagal memproses login Google. Silakan coba lagi.');
              }
            } finally {
              setSubmitting(false);
            }
          },
        });

        container.innerHTML = '';
        const measuredWidth = Math.min(
          Math.max(wrapperRef.current?.clientWidth || 360, 240),
          400
        );

        gsi.renderButton(container, {
          theme: 'filled_black',
          size: 'large',
          shape: 'rectangular',
          text: mode === 'register' ? 'signup_with' : 'signin_with',
          logo_alignment: 'center',
          width: measuredWidth,
          locale: 'id',
        });

        setGsiReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setGsiReady(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clientId, mode]);

  const fallbackLabel =
    mode === 'register' ? 'DAFTAR DENGAN GMAIL / GOOGLE' : 'MASUK DENGAN GMAIL / GOOGLE';

  function handleFallbackClick() {
    if (!configChecked) return;
    if (!clientId) {
      onErrorRef.current?.(
        'Login dengan Gmail belum diaktifkan. Tambahkan GOOGLE_CLIENT_ID di backend/.env dan NEXT_PUBLIC_GOOGLE_CLIENT_ID di frontend/.env.local.'
      );
      return;
    }
    onErrorRef.current?.(
      'Layanan Google sedang dimuat atau terblokir browser. Muat ulang halaman lalu coba lagi.'
    );
  }

  return (
    <div ref={wrapperRef} className="relative w-full">
      {clientId && (
        <div
          ref={gsiContainerRef}
          className={`w-full flex justify-center min-h-[44px] ${
            disabled || submitting ? 'pointer-events-none opacity-60' : ''
          } ${gsiReady ? '' : 'hidden'}`}
        />
      )}

      {(!clientId || !gsiReady) && (
        <button
          type="button"
          onClick={handleFallbackClick}
          disabled={disabled || submitting}
          className="w-full flex items-center justify-center gap-3 bg-[#0D0D0D] border border-white/25 hover:border-white/50 hover:bg-white/[0.04] text-[#F5F7FA] px-4 py-3 font-mono text-[11px] uppercase tracking-[0.16em] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <GoogleIcon />
          <span>{fallbackLabel}</span>
        </button>
      )}

      {submitting && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0D0D0D]/80 text-white font-mono text-[11px] uppercase tracking-[0.16em] gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E64B33]" />
          <span>MEMVERIFIKASI GOOGLE...</span>
        </div>
      )}
    </div>
  );
}
