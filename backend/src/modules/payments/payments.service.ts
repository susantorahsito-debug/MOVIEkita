import crypto from 'crypto';
import {
  BookingSeatStatus,
  BookingStatus,
  PaymentStatus,
  SeatHoldStatus,
} from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { env } from '../../config/env';
import { releaseExpiredSeatHolds } from '../bookings/seatHold.util';
import { issueTicketsForBooking } from '../tickets/tickets.service';
import { CreatePaymentInput, WebhookPayloadInput } from './payments.schema';

export function signWebhookPayload(rawPayload: string): string {
  return crypto
    .createHmac('sha256', env.paymentWebhookSecret)
    .update(rawPayload)
    .digest('hex');
}

export function verifyWebhookSignature(rawPayload: string, signature: string): boolean {
  if (!signature) return false;
  const expected = signWebhookPayload(rawPayload);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(signature.trim(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

function buildPaymentInstructions(
  method: string,
  providerReference: string,
  amount: number
) {
  if (method === 'QRIS') {
    const qrString = `00020101021226610014ID.MOVIEKITA.WWW0118936009990000000010215${providerReference}5303360540${amount}5802ID5909MOVIEKITA6007JAKARTA6304ABCD`;
    return {
      type: 'qris' as const,
      label: 'Scan QRIS (Sandbox)',
      value: qrString,
    };
  }

  const prefixMap: Record<string, string> = {
    VA_BCA: '3901',
    VA_MANDIRI: '88908',
    VA_BRI: '26215',
  };
  const prefix = prefixMap[method] || '9900';
  const digits = providerReference.replace(/\D/g, '').padStart(10, '7').slice(0, 10);

  return {
    type: 'virtual_account' as const,
    label: `Virtual Account ${method.replace('VA_', '')} (Sandbox)`,
    value: `${prefix}${digits}`,
  };
}

export async function createPayment(
  userId: string,
  input: CreatePaymentInput,
  idempotencyKeyHeader?: string
) {
  await releaseExpiredSeatHolds();

  const idempotencyKey =
    idempotencyKeyHeader && idempotencyKeyHeader.trim().length > 0
      ? idempotencyKeyHeader.trim()
      : `${input.bookingId}:${input.method}`;

  const existingByIdempotency = await prisma.payment.findUnique({
    where: { idempotencyKey },
    include: { booking: true },
  });

  if (existingByIdempotency) {
    if (existingByIdempotency.booking.userId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'Akses pembayaran ditolak.');
    }
    return {
      paymentId: existingByIdempotency.id,
      bookingId: existingByIdempotency.bookingId,
      status: existingByIdempotency.status,
      method: existingByIdempotency.method,
      amount: existingByIdempotency.amount,
      providerReference: existingByIdempotency.providerReference,
      paymentInstructions: buildPaymentInstructions(
        existingByIdempotency.method,
        existingByIdempotency.providerReference,
        existingByIdempotency.amount
      ),
      expiresAt: existingByIdempotency.booking.holdExpiresAt,
    };
  }

  const booking = await prisma.booking.findUnique({
    where: { id: input.bookingId },
  });

  if (!booking) {
    throw new AppError(404, 'BOOKING_NOT_FOUND', 'Pesanan tidak ditemukan.');
  }

  if (booking.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke pesanan ini.');
  }

  if (booking.status !== BookingStatus.pending_payment) {
    throw new AppError(
      409,
      'BOOKING_NOT_ELIGIBLE',
      `Status pesanan saat ini (${booking.status}) tidak dapat dibayar.`
    );
  }

  if (booking.holdExpiresAt <= new Date()) {
    await releaseExpiredSeatHolds(booking.showtimeId);
    throw new AppError(
      409,
      'BOOKING_EXPIRED',
      'Waktu pemesanan telah habis. Silakan buat booking baru.'
    );
  }

  const providerReference = `PAY-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;

  const payment = await prisma.payment.create({
    data: {
      bookingId: booking.id,
      provider: 'moviekita_sandbox',
      method: input.method,
      providerReference,
      idempotencyKey,
      amount: booking.total,
      status: PaymentStatus.pending,
    },
  });

  return {
    paymentId: payment.id,
    bookingId: booking.id,
    status: payment.status,
    method: payment.method,
    amount: payment.amount,
    providerReference: payment.providerReference,
    paymentInstructions: buildPaymentInstructions(
      payment.method,
      payment.providerReference,
      payment.amount
    ),
    expiresAt: booking.holdExpiresAt,
  };
}

export async function processPaymentWebhook(payload: WebhookPayloadInput) {
  const payment = await prisma.payment.findUnique({
    where: { providerReference: payload.providerReference },
    include: { booking: { include: { bookingSeats: true } } },
  });

  if (!payment) {
    throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Referensi pembayaran tidak ditemukan.');
  }

  // Idempotent: ignore duplicate callbacks once payment reaches a terminal status
  if (payment.status !== PaymentStatus.pending) {
    return {
      processed: false,
      idempotent: true,
      status: payment.status,
      bookingStatus: payment.booking.status,
    };
  }

  if (payload.amount !== payment.amount) {
    throw new AppError(
      409,
      'AMOUNT_MISMATCH',
      'Nominal callback tidak sesuai dengan tagihan pembayaran.'
    );
  }

  if (payload.status === 'paid') {
    return prisma.$transaction(async (tx) => {
      const freshBooking = await tx.booking.findUnique({
        where: { id: payment.bookingId },
        include: { bookingSeats: true, seatHolds: true },
      });

      if (!freshBooking) {
        throw new AppError(404, 'BOOKING_NOT_FOUND', 'Pesanan tidak ditemukan.');
      }

      // Ensure seats were not released and reassigned to someone else after hold expiry
      if (
        freshBooking.status !== BookingStatus.pending_payment ||
        freshBooking.seatHolds.length !== freshBooking.bookingSeats.length
      ) {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: PaymentStatus.paid,
            paidAt: new Date(),
            rawEventReference: `${payload.eventId}:MANUAL_RECONCILIATION_REQUIRED`,
          },
        });
        throw new AppError(
          409,
          'HOLD_EXPIRED_RECONCILIATION',
          'Pembayaran diterima setelah batas waktu hold kursi berakhir. Diperlukan rekonsiliasi manual.'
        );
      }

      const now = new Date();
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.paid,
          paidAt: now,
          rawEventReference: payload.eventId,
        },
      });

      await tx.booking.update({
        where: { id: freshBooking.id },
        data: { status: BookingStatus.paid },
      });

      await tx.seatHold.updateMany({
        where: { bookingId: freshBooking.id },
        data: { status: SeatHoldStatus.confirmed },
      });

      await tx.bookingSeat.updateMany({
        where: { bookingId: freshBooking.id },
        data: { status: BookingSeatStatus.confirmed },
      });

      const tickets = await issueTicketsForBooking(freshBooking.id, tx);

      return {
        processed: true,
        idempotent: false,
        status: PaymentStatus.paid,
        bookingStatus: BookingStatus.paid,
        ticketsIssued: tickets.length,
      };
    });
  }

  const targetPaymentStatus =
    payload.status === 'failed' ? PaymentStatus.failed : PaymentStatus.expired;
  const targetBookingStatus =
    payload.status === 'failed' ? BookingStatus.payment_failed : BookingStatus.expired;

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        status: targetPaymentStatus,
        rawEventReference: payload.eventId,
      },
    });

    await tx.booking.updateMany({
      where: {
        id: payment.bookingId,
        status: BookingStatus.pending_payment,
      },
      data: { status: targetBookingStatus },
    });

    await tx.seatHold.deleteMany({
      where: { bookingId: payment.bookingId },
    });

    await tx.bookingSeat.updateMany({
      where: {
        bookingId: payment.bookingId,
        status: BookingSeatStatus.held,
      },
      data: { status: BookingSeatStatus.released },
    });
  });

  return {
    processed: true,
    idempotent: false,
    status: targetPaymentStatus,
    bookingStatus: targetBookingStatus,
  };
}

export async function simulateSandboxPayment(
  userId: string,
  paymentId: string,
  outcome: 'paid' | 'failed'
) {
  if (env.nodeEnv === 'production') {
    throw new AppError(403, 'FORBIDDEN', 'Simulator tidak tersedia di mode produksi.');
  }

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { booking: true },
  });

  if (!payment) {
    throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Pembayaran tidak ditemukan.');
  }

  if (payment.booking.userId !== userId) {
    throw new AppError(403, 'FORBIDDEN', 'Anda tidak memiliki akses ke pembayaran ini.');
  }

  const webhookPayload: WebhookPayloadInput = {
    providerReference: payment.providerReference,
    status: outcome,
    amount: payment.amount,
    eventId: `SIM-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
  };

  const raw = JSON.stringify(webhookPayload);
  const sig = signWebhookPayload(raw);
  if (!verifyWebhookSignature(raw, sig)) {
    throw new AppError(500, 'SIGNATURE_ERROR', 'Gagal menandatangani event sandbox.');
  }

  return processPaymentWebhook(webhookPayload);
}
