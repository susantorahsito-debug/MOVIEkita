import crypto from 'crypto';
import { BookingStatus, Prisma, TicketStatus, UserRole } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { recordAuditLog } from '../admin/audit.util';
import { deriveTicketQrToken, hashQrToken } from './ticketToken.util';

function generateTicketCode(): string {
  return `TKT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export async function issueTicketsForBooking(
  bookingId: string,
  tx: Prisma.TransactionClient
) {
  const bookingSeats = await tx.bookingSeat.findMany({
    where: { bookingId },
    include: { ticket: true },
  });

  const createdTickets = [];
  for (const bs of bookingSeats) {
    if (bs.ticket) {
      createdTickets.push(bs.ticket);
      continue;
    }

    const ticketId = crypto.randomUUID();
    const ticketCode = generateTicketCode();
    const rawToken = deriveTicketQrToken(ticketId, ticketCode);
    const qrTokenHash = hashQrToken(rawToken);

    const ticket = await tx.ticket.create({
      data: {
        id: ticketId,
        bookingSeatId: bs.id,
        ticketCode,
        qrTokenHash,
        status: TicketStatus.valid,
      },
    });
    createdTickets.push(ticket);
  }

  return createdTickets;
}

export async function listUserTickets(userId: string, page = 1, limit = 20) {
  const skip = (page - 1) * limit;

  const where: Prisma.TicketWhereInput = {
    bookingSeat: {
      booking: { userId },
    },
  };

  const [items, total] = await Promise.all([
    prisma.ticket.findMany({
      where,
      include: {
        bookingSeat: {
          include: {
            seat: {
              select: { id: true, rowLabel: true, seatNumber: true, seatType: true },
            },
            booking: {
              select: {
                id: true,
                bookingCode: true,
                status: true,
                total: true,
                createdAt: true,
              },
            },
            showtime: {
              include: {
                movie: {
                  select: {
                    id: true,
                    slug: true,
                    title: true,
                    posterUrl: true,
                    durationMinutes: true,
                    ageRating: true,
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
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.ticket.count({ where }),
  ]);

  const enriched = items.map((t) => ({
    id: t.id,
    ticketCode: t.ticketCode,
    qrToken: deriveTicketQrToken(t.id, t.ticketCode),
    status: t.status,
    usedAt: t.usedAt,
    createdAt: t.createdAt,
    priceSnapshot: t.bookingSeat.priceSnapshot,
    seat: t.bookingSeat.seat,
    booking: t.bookingSeat.booking,
    showtime: t.bookingSeat.showtime,
  }));

  return {
    items: enriched,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getTicketDetail(
  ticketId: string,
  requester: { userId: string; role: UserRole }
) {
  const ticket = await prisma.ticket.findUnique({
    where: { id: ticketId },
    include: {
      bookingSeat: {
        include: {
          seat: {
            select: { id: true, rowLabel: true, seatNumber: true, seatType: true },
          },
          booking: {
            select: {
              id: true,
              userId: true,
              bookingCode: true,
              status: true,
              total: true,
              createdAt: true,
            },
          },
          showtime: {
            include: {
              movie: {
                select: {
                  id: true,
                  slug: true,
                  title: true,
                  genre: true,
                  posterUrl: true,
                  durationMinutes: true,
                  ageRating: true,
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
        },
      },
    },
  });

  if (!ticket) {
    throw new AppError(404, 'TICKET_NOT_FOUND', 'E-Ticket tidak ditemukan.');
  }

  if (
    ticket.bookingSeat.booking.userId !== requester.userId &&
    requester.role !== UserRole.admin
  ) {
    throw new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke tiket ini.');
  }

  return {
    id: ticket.id,
    ticketCode: ticket.ticketCode,
    qrToken: deriveTicketQrToken(ticket.id, ticket.ticketCode),
    status: ticket.status,
    usedAt: ticket.usedAt,
    createdAt: ticket.createdAt,
    priceSnapshot: ticket.bookingSeat.priceSnapshot,
    seat: ticket.bookingSeat.seat,
    booking: {
      id: ticket.bookingSeat.booking.id,
      bookingCode: ticket.bookingSeat.booking.bookingCode,
      status: ticket.bookingSeat.booking.status,
      total: ticket.bookingSeat.booking.total,
      createdAt: ticket.bookingSeat.booking.createdAt,
    },
    showtime: ticket.bookingSeat.showtime,
  };
}

export async function verifyTicket(
  ticketToken: string,
  showtimeId?: string,
  actorId?: string
) {
  const tokenHash = hashQrToken(ticketToken);

  const ticket = await prisma.ticket.findUnique({
    where: { qrTokenHash: tokenHash },
    include: {
      bookingSeat: {
        include: {
          seat: true,
          booking: true,
          showtime: {
            include: {
              movie: { select: { id: true, title: true } },
              studio: {
                include: {
                  cinema: { select: { id: true, name: true, city: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!ticket) {
    throw new AppError(404, 'TICKET_INVALID', 'Tiket tidak valid atau tidak ditemukan.');
  }

  if (ticket.bookingSeat.booking.status !== BookingStatus.paid) {
    throw new AppError(409, 'BOOKING_NOT_PAID', 'Tiket belum lunas.');
  }

  if (showtimeId && ticket.bookingSeat.showtimeId !== showtimeId) {
    throw new AppError(
      409,
      'SHOWTIME_MISMATCH',
      'Tiket tidak sesuai dengan sesi tayang yang dipilih.'
    );
  }

  if (ticket.status === TicketStatus.used) {
    throw new AppError(409, 'TICKET_ALREADY_USED', 'Tiket sudah digunakan sebelumnya.');
  }

  if (ticket.status === TicketStatus.void) {
    throw new AppError(409, 'TICKET_VOID', 'Tiket telah dibatalkan.');
  }

  const now = new Date();
  const updateResult = await prisma.ticket.updateMany({
    where: { id: ticket.id, status: TicketStatus.valid },
    data: { status: TicketStatus.used, usedAt: now },
  });

  if (updateResult.count === 0) {
    throw new AppError(409, 'TICKET_ALREADY_USED', 'Tiket sudah digunakan sebelumnya.');
  }

  await recordAuditLog({
    actorId: actorId ?? null,
    action: 'TICKET_VERIFIED',
    entityType: 'ticket',
    entityId: ticket.id,
    metadata: {
      ticketCode: ticket.ticketCode,
      showtimeId: ticket.bookingSeat.showtimeId,
      seat: `${ticket.bookingSeat.seat.rowLabel}${ticket.bookingSeat.seat.seatNumber}`,
    },
  });

  return {
    verified: true,
    ticketCode: ticket.ticketCode,
    usedAt: now,
    seat: `${ticket.bookingSeat.seat.rowLabel}${ticket.bookingSeat.seat.seatNumber}`,
    movieTitle: ticket.bookingSeat.showtime.movie.title,
    cinemaName: ticket.bookingSeat.showtime.studio.cinema.name,
    studioName: ticket.bookingSeat.showtime.studio.name,
    startsAt: ticket.bookingSeat.showtime.startsAt,
  };
}
