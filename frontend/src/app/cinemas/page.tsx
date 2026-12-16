'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { MapPin, Building2, Armchair, Info, RefreshCw } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { DEMO_CINEMAS } from '@/lib/demoCatalog';
import { Cinema } from '@/lib/types';
import { MaskedText } from '@/components/motion/MaskedText';
import { EditorialButton } from '@/components/motion/EditorialButton';

export default function CinemasPage() {
  const [cinemas, setCinemas] = useState<Cinema[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [selectedCity, setSelectedCity] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  const loadCinemas = useCallback(async () => {
    setLoading(true);
    setIsPreviewMode(false);
    try {
      const data = await apiFetch<{
        items: Cinema[];
        meta: { cities: string[] };
      }>('/cinemas?limit=50');
      setCinemas(data.items);
      setCities(data.meta.cities);
    } catch {
      setCinemas(DEMO_CINEMAS);
      setCities(Array.from(new Set(DEMO_CINEMAS.map((c) => c.city))).sort());
      setIsPreviewMode(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCinemas();
  }, [loadCinemas]);

  const filteredCinemas = useMemo(() => {
    if (selectedCity === 'all') return cinemas;
    return cinemas.filter(
      (c) => c.city.toLowerCase() === selectedCity.toLowerCase()
    );
  }, [cinemas, selectedCity]);

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#ECECE8] text-[#141414] py-12 sm:py-16 px-4 sm:px-6 lg:px-10">
      <div className="max-w-[1440px] mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#141414]/20 pb-6 mb-10">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#E64B33] mb-2">
              JARINGAN TEATER · INDONESIA
            </p>
            <MaskedText
              as="h1"
              lines={['Daftar Bioskop & Studio']}
              className="font-serif text-4xl sm:text-5xl text-[#141414]"
            />
          </div>
          <p className="text-sm text-[#555550] max-w-md">
            Pilih kota untuk menemukan lokasi bioskop MOVIEkita beserta kapasitas studio
            yang tersedia.
          </p>
        </div>

        {isPreviewMode && (
          <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border border-amber-700/40 bg-amber-100/70 px-4 py-3 text-xs text-[#141414]">
            <div className="flex items-center gap-2.5">
              <Info className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                Mode Pratinjau aktif (menampilkan data bioskop contoh).
              </span>
            </div>
            <button
              type="button"
              onClick={loadCinemas}
              className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] px-3 py-1.5 border border-[#141414]/40 hover:bg-[#141414] hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              MUAT ULANG
            </button>
          </div>
        )}

        {/* City Filter */}
        <div className="flex flex-wrap items-center gap-2 mb-10">
          <button
            type="button"
            onClick={() => setSelectedCity('all')}
            className={`font-mono text-[11px] uppercase tracking-[0.18em] px-4 py-2.5 border transition-colors cursor-pointer ${
              selectedCity === 'all'
                ? 'bg-[#141414] text-white border-[#141414]'
                : 'bg-white text-[#141414] border-[#141414]/25 hover:border-[#141414]'
            }`}
          >
            SEMUA KOTA
          </button>
          {cities.map((city) => (
            <button
              key={city}
              type="button"
              onClick={() => setSelectedCity(city)}
              className={`font-mono text-[11px] uppercase tracking-[0.18em] px-4 py-2.5 border transition-colors cursor-pointer ${
                selectedCity === city
                  ? 'bg-[#E64B33] text-white border-[#E64B33]'
                  : 'bg-white text-[#141414] border-[#141414]/25 hover:border-[#E64B33]'
              }`}
            >
              {city}
            </button>
          ))}
        </div>

        {/* Cinema Cards */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-64 bg-[#141414]/10 animate-pulse border border-[#141414]/10"
              />
            ))}
          </div>
        ) : filteredCinemas.length === 0 ? (
          <div className="bg-white border border-[#141414]/15 p-10 text-center">
            <MapPin className="w-8 h-8 text-[#E64B33] mx-auto mb-3" />
            <p className="font-serif text-2xl">Belum ada bioskop di kota ini</p>
            <p className="mt-1.5 text-sm text-[#555550]">
              Pilih kota lain atau lihat semua bioskop yang tersedia.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCinemas.map((cinema) => (
              <div
                key={cinema.id}
                className="bg-white border border-[#141414]/15 p-6 sm:p-8 flex flex-col justify-between hover:border-[#E64B33] transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 border-b border-[#141414]/10 pb-3 mb-4">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-[#E64B33]">
                      <MapPin className="w-3.5 h-3.5" />
                      {cinema.city}
                    </span>
                    <Building2 className="w-4 h-4 text-[#141414]/40" />
                  </div>

                  <h2 className="font-serif text-2xl sm:text-3xl text-[#141414]">
                    {cinema.name}
                  </h2>
                  <p className="mt-2 text-sm text-[#555550] leading-relaxed">
                    {cinema.address}
                  </p>

                  <div className="mt-6 space-y-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#555550]">
                      STUDIO TERSEDIA
                    </p>
                    {cinema.studios.map((st) => (
                      <div
                        key={st.id}
                        className="flex items-center justify-between border border-[#141414]/10 bg-[#ECECE8]/50 px-3 py-2 text-xs"
                      >
                        <span className="font-medium text-[#141414]">{st.name}</span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#555550]">
                          <Armchair className="w-3.5 h-3.5 text-[#E64B33]" />
                          {st.capacity} kursi
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-8 pt-4 border-t border-[#141414]/10">
                  <EditorialButton href="/movies" variant="light" withArrowCircle className="w-full">
                    LIHAT FILM &amp; JADWAL
                  </EditorialButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
