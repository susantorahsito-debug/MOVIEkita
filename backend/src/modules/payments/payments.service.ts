import crypto from 'crypto';
import { COLLECTIONS, getDb } from '../../lib/firebase';
import { docToData, snapToList } from '../../lib/firestore-helpers';
import {
  BookingDoc,
  BookingSeatDoc,
  BookingSeatStatus,
  BookingStatus,
  PaymentDoc,
  PaymentStatus,
  SeatHoldStatus,
  TicketDoc,
  TicketStatus,
} from '../../lib/types';
import { AppError } from '../../lib/errors';
import { env } from '../../config/env';
import { releaseExpiredSeatHolds } from '../bookings/seatHold.util';
import { deriveTicketQrToken, hashQrToken } from '../tickets/ticketToken.util';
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

function generateTicketCode(): string {
  return `TKT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

export async function createPayment(
  userId: string,
  input: CreatePaymentInput,
  idempotencyKeyHeader?: string
) {
  await releaseExpiredSeatHolds();

  const db = getDb();
  const idempotencyKey =
    idempotencyKeyHeader && idempotencyKeyHeader.trim().length > 0
      ? idempotencyKeyHeader.trim()
      : `${input.bookingId}:${input.method}`;

  const existingSnap = await db
    .collection(COLLECTIONS.payments)
    .where('idempotencyKey', '==', idempotencyKey)
    .limit(1)
    .get();

  const existingByIdempotency = snapToList<PaymentDoc>(existingSnap.docs)[0];

  if (existingByIdempotency) {
    const bookingSnap = await db
      .collection(COLLECTIONS.bookings)
      .doc(existingByIdempotency.bookingId)
      .get();
    const booking = docToData<BookingDoc>(bookingSnap);

    if (!booking || booking.userId !== userId) {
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
      expiresAt: booking.holdExpiresAt,
    };
  }

  const bookingSnap = await db.collection(COLLECTIONS.bookings).doc(input.bookingId).get();
  const booking = docToData<BookingDoc>(bookingSnap);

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
  const paymentId = crypto.randomUUID();
  const now = new Date();

  const paymentDoc: PaymentDoc = {
    id: paymentId,
    bookingId: booking.id,
    provider: 'moviekita_sandbox',
    method: input.method,
    providerReference,
    idempotencyKey,
    amount: booking.total,
    status: PaymentStatus.pending,
    paidAt: null,
    rawEventReference: null,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.payments).doc(paymentId).set(paymentDoc);

  return {
    paymentId: paymentDoc.id,
    bookingId: booking.id,
    status: paymentDoc.status,
    method: paymentDoc.method,
    amount: paymentDoc.amount,
    providerReference: paymentDoc.providerReference,
    paymentInstructions: buildPaymentInstructions(
      paymentDoc.method,
      paymentDoc.providerReference,
      paymentDoc.amount
    ),
    expiresAt: booking.holdExpiresAt,
  };
}

export async function processPaymentWebhook(payload: WebhookPayloadInput) {
  const db = getDb();

  const paymentSnap = await db
    .collection(COLLECTIONS.payments)
    .where('providerReference', '==', payload.providerReference)
    .limit(1)
    .get();

  const payment = snapToList<PaymentDoc>(paymentSnap.docs)[0];
  if (!payment) {
    throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Referensi pembayaran tidak ditemukan.');
  }

  const bookingSnap = await db.collection(COLLECTIONS.bookings).doc(payment.bookingId).get();
  const initialBooking = docToData<BookingDoc>(bookingSnap);

  // Idempotent: ignore duplicate callbacks once payment reaches a terminal status
  if (payment.status !== PaymentStatus.pending) {
    return {
      processed: false,
      idempotent: true,
      status: payment.status,
      bookingStatus: initialBooking?.status ?? BookingStatus.paid,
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
    const result = await db.runTransaction(async (tx) => {
      const paymentRef = db.collection(COLLECTIONS.payments).doc(payment.id);
      const bookingRef = db.collection(COLLECTIONS.bookings).doc(payment.bookingId);
      const bsQuery = db
        .collection(COLLECTIONS.bookingSeats)
        .where('bookingId', '==', payment.bookingId);
      const holdsQuery = db
        .collection(COLLECTIONS.seatHolds)
        .where('bookingId', '==', payment.bookingId);
      const existingTicketsQuery = db
        .collection(COLLECTIONS.tickets)
        .where('bookingId', '==', payment.bookingId);

      // 1. ALL READS FIRST
      const [freshPaymentSnap, freshBookingSnap, bsSnap, holdsSnap, ticketsSnap] =
        await Promise.all([
          tx.get(paymentRef),
          tx.get(bookingRef),
          tx.get(bsQuery),
          tx.get(holdsQuery),
          tx.get(existingTicketsQuery),
        ]);

      const freshPayment = docToData<PaymentDoc>(freshPaymentSnap);
      const freshBooking = docToData<BookingDoc>(freshBookingSnap);

      if (!freshPayment || !freshBooking) {
        throw new AppError(404, 'BOOKING_NOT_FOUND', 'Pesanan tidak ditemukan.');
      }

      if (freshPayment.status !== PaymentStatus.pending) {
        return {
          reconciliationRequired: false,
          response: {
            processed: false,
            idempotent: true,
            status: freshPayment.status,
            bookingStatus: freshBooking.status,
          },
        };
      }

      const now = new Date();
      const bookingSeats = snapToList<BookingSeatDoc>(bsSnap.docs);

      // Ensure seats were not released and reassigned to someone else after hold expiry
      if (
        freshBooking.status !== BookingStatus.pending_payment ||
        holdsSnap.size !== bookingSeats.length
      ) {
        tx.update(paymentRef, {
          status: PaymentStatus.paid,
          paidAt: now,
          rawEventReference: `${payload.eventId}:MANUAL_RECONCILIATION_REQUIRED`,
          updatedAt: now,
        });
        return { reconciliationRequired: true as const };
      }

      const existingTicketByBs = new Set(
        snapToList<TicketDoc>(ticketsSnap.docs).map((t) => t.bookingSeatId)
      );

      // 2. ALL WRITES AFTER READS
      tx.update(paymentRef, {
        status: PaymentStatus.paid,
        paidAt: now,
        rawEventReference: payload.eventId,
        updatedAt: now,
      });

      tx.update(bookingRef, {
        status: BookingStatus.paid,
        updatedAt: now,
      });

      for (const holdDoc of holdsSnap.docs) {
        tx.update(holdDoc.ref, { status: SeatHoldStatus.confirmed });
      }

      for (const bsDoc of bsSnap.docs) {
        tx.update(bsDoc.ref, { status: BookingSeatStatus.confirmed });
      }

      let ticketsIssued = existingTicketByBs.size;
      for (const bs of bookingSeats) {
        if (existingTicketByBs.has(bs.id)) continue;

        const ticketId = crypto.randomUUID();
        const ticketCode = generateTicketCode();
        const rawToken = deriveTicketQrToken(ticketId, ticketCode);
        const qrTokenHash = hashQrToken(rawToken);

        const ticketDoc: TicketDoc = {
          id: ticketId,
          bookingSeatId: bs.id,
          bookingId: freshBooking.id,
          userId: freshBooking.userId,
          ticketCode,
          qrTokenHash,
          status: TicketStatus.valid,
          usedAt: null,
          createdAt: now,
        };
        tx.set(db.collection(COLLECTIONS.tickets).doc(ticketId), ticketDoc);
        ticketsIssued += 1;
      }

      return {
        reconciliationRequired: false as const,
        response: {
          processed: true,
          idempotent: false,
          status: PaymentStatus.paid,
          bookingStatus: BookingStatus.paid,
          ticketsIssued,
        },
      };
    });

    if (result.reconciliationRequired) {
      throw new AppError(
        409,
        'HOLD_EXPIRED_RECONCILIATION',
        'Pembayaran diterima setelah batas waktu hold kursi berakhir. Diperlukan rekonsiliasi manual.'
      );
    }

    return result.response;
  }

  const targetPaymentStatus =
    payload.status === 'failed' ? PaymentStatus.failed : PaymentStatus.expired;
  const targetBookingStatus =
    payload.status === 'failed' ? BookingStatus.payment_failed : BookingStatus.expired;

  await db.runTransaction(async (tx) => {
    const paymentRef = db.collection(COLLECTIONS.payments).doc(payment.id);
    const bookingRef = db.collection(COLLECTIONS.bookings).doc(payment.bookingId);
    const holdsQuery = db
      .collection(COLLECTIONS.seatHolds)
      .where('bookingId', '==', payment.bookingId);
    const bsQuery = db
      .collection(COLLECTIONS.bookingSeats)
      .where('bookingId', '==', payment.bookingId);

    const [bookingDocSnap, holdsSnap, bsSnap] = await Promise.all([
      tx.get(bookingRef),
      tx.get(holdsQuery),
      tx.get(bsQuery),
    ]);

    const now = new Date();
    const b = docToData<BookingDoc>(bookingDocSnap);

    tx.update(paymentRef, {
      status: targetPaymentStatus,
      rawEventReference: payload.eventId,
      updatedAt: now,
    });

    if (b && b.status === BookingStatus.pending_payment) {
      tx.update(bookingRef, {
        status: targetBookingStatus,
        updatedAt: now,
      });
    }

    for (const holdDoc of holdsSnap.docs) {
      tx.delete(holdDoc.ref);
    }

    for (const bsDoc of bsSnap.docs) {
      const bsData = bsDoc.data();
      if (bsData.status === BookingSeatStatus.held) {
        tx.update(bsDoc.ref, { status: BookingSeatStatus.released });
      }
    }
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
  if (env.nodeEnv === 'production' && process.env.ALLOW_PAYMENT_SANDBOX !== 'true') {
    throw new AppError(403, 'FORBIDDEN', 'Simulator tidak tersedia di mode produksi.');
  }

  const db = getDb();
  const paymentSnap = await db.collection(COLLECTIONS.payments).doc(paymentId).get();
  const payment = docToData<PaymentDoc>(paymentSnap);

  if (!payment) {
    throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Pembayaran tidak ditemukan.');
  }

  const bookingSnap = await db.collection(COLLECTIONS.bookings).doc(payment.bookingId).get();
  const booking = docToData<BookingDoc>(bookingSnap);

  if (!booking || booking.userId !== userId) {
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
