export type MovieStatus = 'now_showing' | 'coming_soon' | 'archived';

export interface Movie {
  id: string;
  slug: string;
  title: string;
  synopsis: string;
  genre: string;
  durationMinutes: number;
  ageRating: string;
  director: string;
  cast: string;
  posterUrl: string;
  bannerUrl: string;
  spineColor: string | null;
  trailerUrl: string;
  releaseDate: string;
  rating?: number | null;
  status: MovieStatus;
  isPopular: boolean;
  upcomingShowtimeCount?: number;
  availableCities?: string[];
}

export interface Studio {
  id: string;
  name: string;
  capacity: number;
  status?: string;
}

export interface Cinema {
  id: string;
  name: string;
  city: string;
  address: string;
  status?: string;
  studios: Studio[];
}

export interface Showtime {
  id: string;
  movieId: string;
  studioId: string;
  startsAt: string;
  endsAt: string;
  basePrice: number;
  status: string;
  totalSeats: number;
  availableSeats: number;
  movie?: {
    id: string;
    slug: string;
    title: string;
    genre: string;
    durationMinutes: number;
    ageRating: string;
    posterUrl: string;
  };
  studio: {
    id: string;
    name: string;
    capacity: number;
    cinema: {
      id: string;
      name: string;
      city: string;
      address: string;
    };
  };
}

export type SeatStatus = 'available' | 'booked' | 'held' | 'unavailable';
export type SeatType = 'regular' | 'vip';

export interface SeatItem {
  id: string;
  rowLabel: string;
  seatNumber: number;
  seatType: SeatType;
  price: number;
  status: SeatStatus;
}

export interface ShowtimeSeatsResponse {
  showtime: {
    id: string;
    startsAt: string;
    endsAt: string;
    basePrice: number;
    vipSurcharge: number;
    movie: {
      id: string;
      slug: string;
      title: string;
      genre: string;
      durationMinutes: number;
      ageRating: string;
      posterUrl: string;
    };
    studio: {
      id: string;
      name: string;
      capacity: number;
      cinema: {
        id: string;
        name: string;
        city: string;
        address: string;
      };
    };
  };
  seats: SeatItem[];
}

export type BookingStatus =
  | 'pending_payment'
  | 'paid'
  | 'payment_failed'
  | 'expired'
  | 'cancelled'
  | 'completed';

export type PaymentMethod = 'QRIS' | 'VA_BCA' | 'VA_MANDIRI' | 'VA_BRI';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'expired' | 'refunded';

export interface PaymentInstructions {
  type: 'qris' | 'virtual_account';
  label: string;
  value: string;
}

export interface Payment {
  id: string;
  bookingId: string;
  provider: string;
  method: PaymentMethod;
  providerReference: string;
  amount: number;
  status: PaymentStatus;
  paidAt: string | null;
  createdAt: string;
}

export interface Booking {
  id: string;
  bookingCode: string;
  userId: string;
  showtimeId: string;
  status: BookingStatus;
  subtotal: number;
  adminFee: number;
  total: number;
  holdExpiresAt: string;
  createdAt: string;
  showtime: {
    id: string;
    startsAt: string;
    endsAt: string;
    basePrice: number;
    movie: {
      id: string;
      slug: string;
      title: string;
      genre?: string;
      durationMinutes: number;
      ageRating: string;
      posterUrl: string;
    };
    studio: {
      id: string;
      name: string;
      cinema: {
        id: string;
        name: string;
        city: string;
        address?: string;
      };
    };
  };
  bookingSeats: Array<{
    id: string;
    priceSnapshot: number;
    status: string;
    seat: {
      id: string;
      rowLabel: string;
      seatNumber: number;
      seatType: SeatType;
    };
    ticket?: {
      id: string;
      ticketCode: string;
      status: 'valid' | 'used' | 'void';
      usedAt: string | null;
    } | null;
  }>;
  payments?: Payment[];
}

export interface Ticket {
  id: string;
  ticketCode: string;
  qrToken: string;
  status: 'valid' | 'used' | 'void';
  usedAt: string | null;
  createdAt: string;
  priceSnapshot: number;
  seat: {
    id: string;
    rowLabel: string;
    seatNumber: number;
    seatType: SeatType;
  };
  booking: {
    id: string;
    bookingCode: string;
    status: BookingStatus;
    total: number;
    createdAt: string;
  };
  showtime: {
    id: string;
    startsAt: string;
    endsAt: string;
    movie: {
      id: string;
      slug: string;
      title: string;
      genre?: string;
      posterUrl: string;
      durationMinutes: number;
      ageRating: string;
    };
    studio: {
      id: string;
      name: string;
      cinema: {
        id: string;
        name: string;
        city: string;
        address: string;
      };
    };
  };
}
