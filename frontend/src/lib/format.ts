export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDuration(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs <= 0) return `${minutes} menit`;
  return `${minutes} menit (${hrs}j ${mins.toString().padStart(2, '0')}m)`;
}

export function formatTimeWIB(isoString: string): string {
  const date = new Date(isoString);
  return (
    new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Jakarta',
    }).format(date) + ' WIB'
  );
}

export function formatDateShort(dateKeyOrIso: string): {
  weekday: string;
  dayNum: string;
  monthShort: string;
} {
  const date =
    dateKeyOrIso.length === 10
      ? new Date(`${dateKeyOrIso}T12:00:00+07:00`)
      : new Date(dateKeyOrIso);

  const weekday = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(date);
  const dayNum = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(date);
  const monthShort = new Intl.DateTimeFormat('id-ID', {
    month: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(date);

  return { weekday, dayNum, monthShort };
}

export function toWibDateKey(isoString: string): string {
  const date = new Date(isoString);
  const wib = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}
