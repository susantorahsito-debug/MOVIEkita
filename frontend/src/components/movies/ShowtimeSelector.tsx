'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, MapPin, Armchair, Clock, AlertCircle } from 'lucide-react';
import { Showtime } from '@/lib/types';
import {
  formatDateShort,
  formatIDR,
  formatTimeWIB,
  toWibDateKey,
} from '@/lib/format';

interface ShowtimeSelectorProps {
  showtimes: Showtime[];
  availableDates: string[];
  availableCities: string[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export function ShowtimeSelector({
  showtimes,
  availableDates,
  availableCities,
  loading = false,
  error = null,
  onRetry,
}: ShowtimeSelectorProps) {
  const [selectedCity, setSelectedCity] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<string>(
    availableDates[0] || ''
  );

  const effectiveDate =
    selectedDate && availableDates.includes(selectedDate)
      ? selectedDate
      : availableDates[0] || '';

  const filteredShowtimes = useMemo(() => {
    return showtimes.filter((st) => {
      if (
        selectedCity !== 'all' &&
        st.studio.cinema.city.toLowerCase() !== selectedCity.toLowerCase()
      ) {
        return false;
      }
      if (effectiveDate && toWibDateKey(st.startsAt) !== effectiveDate) {
        return false;
      }
      return true;
    });
  }, [showtimes, selectedCity, effectiveDate]);

  // Group by Cinema -> Studio
  const cinemaGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        cinema: Showtime['studio']['cinema'];
        studios: Map<string, { studioName: string; sessions: Showtime[] }>;
      }
    >();

    for (const st of filteredShowtimes) {
      const cId = st.studio.cinema.id;
      if (!map.has(cId)) {
        map.set(cId, {
          cinema: st.studio.cinema,
          studios: new Map(),
        });
      }
      const group = map.get(cId)!;
      if (!group.studios.has(st.studio.id)) {
        group.studios.set(st.studio.id, {
          studioName: st.studio.name,
          sessions: [],
        });
      }
      group.studios.get(st.studio.id)!.sessions.push(st);
    }

    return Array.from(map.values()).map((g) => ({
      cinema: g.cinema,
      studios: Array.from(g.studios.values()),
    }));
  }, [filteredShowtimes]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 bg-[#141414]/10 animate-pulse" />
        <div className="h-32 w-full bg-[#141414]/10 animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="border border-[#E05252] bg-[#E05252]/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 text-sm text-[#141414]">
          <AlertCircle className="w-5 h-5 text-[#E05252] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="font-mono text-xs uppercase tracking-[0.18em] px-4 py-2 border border-[#141414] hover:bg-[#141414] hover:text-white transition-colors cursor-pointer"
          >
            COBA LAGI
          </button>
        )}
      </div>
    );
  }

  if (showtimes.length === 0) {
    return (
      <div className="border border-[#141414]/20 bg-white p-8 text-center">
        <Calendar className="w-7 h-7 text-[#E64B33] mx-auto mb-3" />
        <p className="font-serif text-2xl text-[#141414]">
          Jadwal Tayang Belum Tersedia
        </p>
        <p className="mt-1.5 text-sm text-[#555550]">
          Film ini belum memiliki sesi aktif yang tersedia untuk dipesan saat ini.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* City & Date Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-[#141414]/15 pb-6">
        {/* City Pills */}
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#555550] mb-2.5 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#E64B33]" />
            PILIH KOTA
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCity('all')}
              className={`font-mono text-[11px] uppercase tracking-[0.16em] px-3.5 py-2 border transition-colors cursor-pointer ${
                selectedCity === 'all'
                  ? 'bg-[#141414] text-white border-[#141414]'
                  : 'bg-white text-[#141414] border-[#141414]/25 hover:border-[#141414]'
              }`}
            >
              SEMUA KOTA
            </button>
            {availableCities.map((city) => (
              <button
                key={city}
                type="button"
                onClick={() => setSelectedCity(city)}
                className={`font-mono text-[11px] uppercase tracking-[0.16em] px-3.5 py-2 border transition-colors cursor-pointer ${
                  selectedCity === city
                    ? 'bg-[#E64B33] text-white border-[#E64B33]'
                    : 'bg-white text-[#141414] border-[#141414]/25 hover:border-[#E64B33]'
                }`}
              >
                {city}
              </button>
            ))}
          </div>
        </div>

        {/* Date Selector */}
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#555550] mb-2.5 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#E64B33]" />
            TANGGAL TAYANG
          </p>
          <div className="flex flex-wrap gap-2">
            {availableDates.map((dateKey) => {
              const { weekday, dayNum, monthShort } = formatDateShort(dateKey);
              const active = effectiveDate === dateKey;
              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => setSelectedDate(dateKey)}
                  className={`px-4 py-2 border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#141414] text-white border-[#141414]'
                      : 'bg-white text-[#141414] border-[#141414]/25 hover:border-[#141414]'
                  }`}
                >
                  <span className="block font-mono text-[10px] uppercase tracking-[0.14em] opacity-75">
                    {weekday}
                  </span>
                  <span className="font-serif text-lg font-semibold leading-tight">
                    {dayNum} {monthShort}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Cinema & Studio Showtimes */}
      {cinemaGroups.length === 0 ? (
        <div className="border border-[#141414]/15 bg-white p-8 text-center text-sm text-[#555550]">
          Tidak ada sesi tayang untuk kombinasi kota dan tanggal yang dipilih.
        </div>
      ) : (
        <div className="space-y-6">
          {cinemaGroups.map(({ cinema, studios }) => (
            <div
              key={cinema.id}
              className="bg-white border border-[#141414]/15 p-6 sm:p-8"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#141414]/10 pb-4 mb-5">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#E64B33]">
                    {cinema.city}
                  </span>
                  <h3 className="font-serif text-2xl text-[#141414]">{cinema.name}</h3>
                </div>
                <p className="text-xs text-[#555550]">{cinema.address}</p>
              </div>

              <div className="space-y-5">
                {studios.map((studio) => (
                  <div key={studio.studioName}>
                    <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#555550] mb-3">
                      {studio.studioName}
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {studio.sessions.map((session) => {
                        const soldOut = session.availableSeats <= 0;
                        if (soldOut) {
                          return (
                            <div
                              key={session.id}
                              aria-disabled="true"
                              className="px-4 py-3 border border-[#141414]/15 bg-[#ECECE8] text-[#555550] opacity-60 cursor-not-allowed min-w-[140px]"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-sm font-bold">
                                  {formatTimeWIB(session.startsAt)}
                                </span>
                                <span className="font-mono text-[10px] uppercase">
                                  PENUH
                                </span>
                              </div>
                              <p className="mt-1 font-mono text-[11px]">
                                {formatIDR(session.basePrice)}
                              </p>
                            </div>
                          );
                        }

                        return (
                          <Link
                            key={session.id}
                            href={`/booking/${session.id}`}
                            className="group px-4 py-3 border border-[#141414]/25 bg-white hover:border-[#E64B33] hover:bg-[#0D0D0D] hover:text-white transition-colors min-w-[152px]"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold">
                                <Clock className="w-3.5 h-3.5 text-[#E64B33]" />
                                {formatTimeWIB(session.startsAt)}
                              </span>
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-3 text-xs">
                              <span className="font-mono font-semibold text-[#E64B33]">
                                {formatIDR(session.basePrice)}
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] opacity-75">
                                <Armchair className="w-3 h-3" />
                                {session.availableSeats}
                              </span>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
