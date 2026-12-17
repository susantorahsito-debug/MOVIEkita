export const UserRole = {
  customer: 'customer',
  admin: 'admin',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const MovieStatus = {
  now_showing: 'now_showing',
  coming_soon: 'coming_soon',
  archived: 'archived',
} as const;
export type MovieStatus = (typeof MovieStatus)[keyof typeof MovieStatus];

export const EntityStatus = {
  active: 'active',
  inactive: 'inactive',
} as const;
export type EntityStatus = (typeof EntityStatus)[keyof typeof EntityStatus];

export const SeatType = {
  regular: 'regular',
  vip: 'vip',
} as const;
export type SeatType = (typeof SeatType)[keyof typeof SeatType];

export const ShowtimeStatus = {
  active: 'active',
  inactive: 'inactive',
  cancelled: 'cancelled',
} as const;
export type ShowtimeStatus = (typeof ShowtimeStatus)[keyof typeof ShowtimeStatus];

export const BookingStatus = {
  pending_payment: 'pending_payment',
  paid: 'paid',
  payment_failed: 'payment_failed',
  expired: 'expired',
  cancelled: 'cancelled',
  completed: 'completed',
} as const;
export type BookingStatus = (typeof BookingStatus)[keyof typeof BookingStatus];

export const BookingSeatStatus = {
  held: 'held',
  confirmed: 'confirmed',
  released: 'released',
} as const;
export type BookingSeatStatus = (typeof BookingSeatStatus)[keyof typeof BookingSeatStatus];

export const SeatHoldStatus = {
  held: 'held',
  confirmed: 'confirmed',
} as const;
export type SeatHoldStatus = (typeof SeatHoldStatus)[keyof typeof SeatHoldStatus];

export const PaymentStatus = {
  pending: 'pending',
  paid: 'paid',
  failed: 'failed',
  expired: 'expired',
  refunded: 'refunded',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const TicketStatus = {
  valid: 'valid',
  used: 'used',
  void: 'void',
} as const;
export type TicketStatus = (typeof TicketStatus)[keyof typeof TicketStatus];

export interface UserDoc {
  id: string;
  name: string;
  email: string;
  passwordHash: string | null;
  phone: string | null;
  role: UserRole;
  authProvider?: 'local' | 'google';
  googleId?: string | null;
  avatarUrl?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface PasswordResetTokenDoc {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export interface MovieDoc {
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
  releaseDate: Date;
  rating?: number | null;
  status: MovieStatus;
  isPopular: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CinemaDoc {
  id: string;
  name: string;
  city: string;
  address: string;
  status: EntityStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface StudioDoc {
  id: string;
  cinemaId: string;
  name: string;
  capacity: number;
  status: EntityStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface SeatDoc {
  id: string;
  studioId: string;
  rowLabel: string;
  seatNumber: number;
  seatType: SeatType;
  isActive: boolean;
}

export interface ShowtimeDoc {
  id: string;
  movieId: string;
  studioId: string;
  startsAt: Date;
  endsAt: Date;
  basePrice: number;
  status: ShowtimeStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface BookingDoc {
  id: string;
  bookingCode: string;
  userId: string;
  showtimeId: string;
  status: BookingStatus;
  subtotal: number;
  adminFee: number;
  total: number;
  holdExpiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface BookingSeatDoc {
  id: string;
  bookingId: string;
  showtimeId: string;
  seatId: string;
  priceSnapshot: number;
  status: BookingSeatStatus;
  createdAt: Date;
}

export interface SeatHoldDoc {
  id: string;
  showtimeId: string;
  seatId: string;
  bookingId: string;
  status: SeatHoldStatus;
  expiresAt: Date;
  createdAt: Date;
}

export interface PaymentDoc {
  id: string;
  bookingId: string;
  provider: string;
  method: string;
  providerReference: string;
  idempotencyKey: string;
  amount: number;
  status: PaymentStatus;
  paidAt: Date | null;
  rawEventReference: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TicketDoc {
  id: string;
  bookingSeatId: string;
  bookingId: string;
  userId: string;
  ticketCode: string;
  qrTokenHash: string;
  status: TicketStatus;
  usedAt: Date | null;
  createdAt: Date;
}

export interface AuditLogDoc {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown> | null;
  createdAt: Date;
}
