export interface AdminReportSummary {
  totalRevenue: number;
  totalTicketSubtotal: number;
  totalAdminFee: number;
  paidBookingsCount: number;
  totalBookingsCount: number;
  pendingBookingsCount: number;
  cancelledOrExpiredCount: number;
  ticketsSold: number;
  ticketsUsed: number;
  heldSeatsCount: number;
  averageTicketPrice: number;
  totalMovies: number;
  nowShowingMovies: number;
  activeShowtimes: number;
  totalCinemas: number;
}

export interface RevenueByDateItem {
  date: string;
  revenue: number;
  subtotal: number;
  bookings: number;
  ticketsSold: number;
}

export interface RevenueByMovieItem {
  movieId: string;
  title: string;
  genre: string;
  status: string;
  bookings: number;
  ticketsSold: number;
  revenue: number;
}

export interface RevenueByCinemaItem {
  cinemaId: string;
  name: string;
  city: string;
  bookings: number;
  ticketsSold: number;
  revenue: number;
}

export interface ShowtimeOccupancyItem {
  showtimeId: string;
  movieId: string;
  movieTitle: string;
  cinemaName: string;
  city: string;
  studioName: string;
  startsAt: string;
  basePrice: number;
  status: 'active' | 'inactive' | 'cancelled';
  capacity: number;
  confirmedSeatsCount: number;
  heldSeatsCount: number;
  occupancyPercent: number;
  bookedSeatCodes: string[];
  heldSeatCodes: string[];
}

export interface BookedSeatReportItem {
  bookingSeatId: string;
  bookingId: string;
  bookingCode: string;
  bookingStatus: string;
  showtimeId: string;
  seatCode: string;
  rowLabel: string;
  seatNumber: number;
  seatType: 'regular' | 'vip' | string;
  seatStatus: 'confirmed' | 'held' | 'released' | string;
  priceSnapshot: number;
  customerName: string;
  customerEmail: string;
  movieTitle: string;
  cinemaName: string;
  city: string;
  studioName: string;
  startsAt: string;
  ticketCode: string | null;
  ticketStatus: string | null;
  bookedAt: string;
}

export interface AdminReportTransactionItem {
  id: string;
  bookingCode: string;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  movieTitle: string;
  cinemaName: string;
  city: string;
  studioName: string;
  startsAt: string;
  seats: string[];
  seatCount: number;
  subtotal: number;
  adminFee: number;
  total: number;
  status: string;
  paymentMethod: string;
}

export interface AdminFullReport {
  generatedAt: string;
  filters: {
    startDate: string | null;
    endDate: string | null;
    movieId: string | null;
    cinemaId: string | null;
    showtimeId: string | null;
    seatStatus: string;
  };
  summary: AdminReportSummary;
  revenueByDate: RevenueByDateItem[];
  revenueByMovie: RevenueByMovieItem[];
  revenueByCinema: RevenueByCinemaItem[];
  showtimeOccupancy: ShowtimeOccupancyItem[];
  bookedSeats: BookedSeatReportItem[];
  transactions: AdminReportTransactionItem[];
}

export interface SimpleMovieOption {
  id: string;
  title: string;
  status: string;
  genre?: string;
  durationMinutes?: number;
}

export interface SimpleStudioOption {
  id: string;
  name: string;
  capacity?: number;
  cinema: { id: string; name: string; city: string } | null;
}

export interface SimpleCinemaOption {
  id: string;
  name: string;
  city: string;
}
