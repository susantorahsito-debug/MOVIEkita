import crypto from 'crypto';
import {
  BookingSeatStatus,
  BookingStatus,
  Prisma,
  SeatHoldStatus,
  SeatType,
  ShowtimeStatus,
  UserRole,
} from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { env } from '../../config/env';
import { releaseExpiredSeatHolds } from './seatHold.util';
import { VIP_SURCHARGE_IDR } from '../showtimes/showtimes.service';
import { CreateBookingInput, ListBookingsQuery } from './bookings.schema';

function generateBookingCode(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `MVK-${datePart}-${randomPart}`;
}

export async function createBooking(userId: string, input: CreateBookingInput) {
  const now = new Date();
  const holdMinutes = Math.min(10, Math.max(5, env.seatHoldMinutes));
  const holdExpiresAt = new Date(now.getTime() + holdMinutes * 60_000);

  try {
    const booking = await prisma.$transaction(async (tx) => {
      await releaseExpiredSeatHolds(input.showtimeId, tx);

      const showtime = await tx.showtime.findUnique({
        where: { id: input.showtimeId },
        include: {
          movie: { select: { id: true, title: true, slug: true, posterUrl: true } },
          studio: {
            include: {
              cinema: { select: { id: true, name: true, city: true, address: true } },
            },
          },
        },
      });

      if (!showtime) {
        throw new AppError(404, 'SHOWTIME_NOT_FOUND', 'Jadwal tayang tidak ditemukan.');
      }

      if (showtime.status !== ShowtimeStatus.active || showtime.startsAt <= now) {
        throw new AppError(
          409,
          'SHOWTIME_INACTIVE',
          'Jadwal tayang sudah tidak aktif atau telah dimulai.'
        );
      }

      const seats = await tx.seat.findMany({
        where: {
          id: { in: input.seatIds },
          studioId: showtime.studioId,
        },
      });

      if (seats.length !== input.seatIds.length) {
        throw new AppError(
          422,
          'INVALID_SEAT_SELECTION',
          'Sebagian kursi tidak valid untuk studio ini.'
        );
      }

      const inactiveSeat = seats.find((s) => !s.isActive);
      if (inactiveSeat) {
        throw new AppError(
          422,
          'SEAT_INACTIVE',
          `Kursi ${inactiveSeat.rowLabel}${inactiveSeat.seatNumber} sedang tidak tersedia.`
        );
      }

      const seatPricePairs = seats.map((seat) => ({
        seat,
        price:
          seat.seatType === SeatType.vip
            ? showtime.basePrice + VIP_SURCHARGE_IDR
            : showtime.basePrice,
      }));

      const subtotal = seatPricePairs.reduce((sum, item) => sum + item.price, 0);
      const adminFee = env.adminFeeIdr;
      const total = subtotal + adminFee;

      const createdBooking = await tx.booking.create({
        data: {
          bookingCode: generateBookingCode(),
          userId,
          showtimeId: showtime.id,
          status: BookingStatus.pending_payment,
          subtotal,
          adminFee,
          total,
          holdExpiresAt,
        },
      });

      await tx.bookingSeat.createMany({
        data: seatPricePairs.map(({ seat, price }) => ({
          bookingId: createdBooking.id,
          showtimeId: showtime.id,
          seatId: seat.id,
          priceSnapshot: price,
          status: BookingSeatStatus.held,
        })),
      });

      // Unique constraint @@unique([showtimeId, seatId]) guarantees atomic single-winner hold
      await tx.seatHold.createMany({
        data: seats.map((seat) => ({
          showtimeId: showtime.id,
          seatId: seat.id,
          bookingId: createdBooking.id,
          status: SeatHoldStatus.held,
          expiresAt: holdExpiresAt,
        })),
      });

      return {
        bookingId: createdBooking.id,
        bookingCode: createdBooking.bookingCode,
        status: createdBooking.status,
        holdExpiresAt: createdBooking.holdExpiresAt,
        subtotal: createdBooking.subtotal,
        adminFee: createdBooking.adminFee,
        total: createdBooking.total,
        currency: 'IDR',
      };
    });

    return booking;
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new AppError(
        409,
        'SEAT_UNAVAILABLE',
        'Kursi baru saja dipilih pengguna lain. Silakan pilih kursi yang masih tersedia.'
      );
    }
    throw err;
  }
}

export async function listUserBookings(userId: string, query: ListBookingsQuery) {
  await releaseExpiredSeatHolds();

  const where: Prisma.BookingWhereInput = {
    userId,
    ...(query.status ? { status: query.status as BookingStatus } : {}),
  };

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    prisma.booking.findMany({
      where,
      include: {
        showtime: {
          include: {
            movie: {
              select: {
                id: true,
                slug: true,
                title: true,
                posterUrl: true,
                ageRating: true,
                durationMinutes: true,
              },
            },
            studio: {
              include: {
                cinema: {
                  select: { id: true, name: true, city: true },
                },
              },
            },
          },
        },
        bookingSeats: {
          include: {
            seat: {
              select: { id: true, rowLabel: true, seatNumber: true, seatType: true },
            },
          },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: query.limit,
    }),
    prisma.booking.count({ where }),
  ]);

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getBookingDetail(
  bookingId: string,
  requester: { userId: string; role: UserRole }
) {
  await releaseExpiredSeatHolds();

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      showtime: {
        include: {
          movie: {
            select: {
              id: true,
              slug: true,
              title: true,
              genre: true,
              durationMinutes: true,
              ageRating: true,
              posterUrl: true,
            },
          },
          studio: {
            include: {
              cinema: {
                select: { id: true, name: true, city: true, address: true },
              },
            },
          },
        },
      },
      bookingSeats: {
        include: {
          seat: {
            select: { id: true, rowLabel: true, seatNumber: true, seatType: true },
          },
          ticket: {
            select: { id: true, ticketCode: true, status: true, usedAt: true },
          },
        },
      },
      payments: {
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!booking) {
    throw new AppError(404, 'BOOKING_NOT_FOUND', 'Pesanan tidak ditemukan.');
  }

  if (booking.userId !== requester.userId && requester.role !== UserRole.admin) {
    throw new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke pesanan ini.');
  }

  return booking;
}

export async function cancelBooking(bookingId: string, userId: string) {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({ where: { id: bookingId } });
    if (!booking) {
      throw new AppError(404, 'BOOKING_NOT_FOUND', 'Pesanan tidak ditemukan.');
    }
    if (booking.userId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke pesanan ini.');
    }
    if (booking.status !== BookingStatus.pending_payment) {
      throw new AppError(
        409,
        'BOOKING_CANNOT_CANCEL',
        'Hanya pesanan yang belum dibayar yang dapat dibatalkan.'
      );
    }

    await tx.seatHold.deleteMany({ where: { bookingId: booking.id } });
    await tx.bookingSeat.updateMany({
      where: { bookingId: booking.id },
      data: { status: BookingSeatStatus.released },
    });

    const updated = await tx.booking.update({
      where: { id: booking.id },
      data: { status: BookingStatus.cancelled },
    });

    return updated;
  });
}
