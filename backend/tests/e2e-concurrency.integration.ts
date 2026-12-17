import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app';
import { signWebhookPayload } from '../src/modules/payments/payments.service';

/**
 * Full E2E + 20-Request Seat Concurrency Integration Suite (PRD Section 20.1 & 20.2).
 * Requires a migrated and seeded PostgreSQL instance (`npx prisma db push && npm run db:seed`).
 * If PostgreSQL is offline and REQUIRE_DB !== 'true', the suite skips cleanly.
 */
describe('MOVIEkita E2E & Concurrency Integration Tests', () => {
  let server: http.Server;
  let baseUrl = '';
  let dbReady = false;

  before(async () => {
    const app = createApp();
    server = app.listen(0);
    await new Promise<void>((resolve) => {
      server.once('listening', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind ephemeral port');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;

    const readyRes = await fetch(`${baseUrl}/api/health/ready`);
    dbReady = readyRes.status === 200;
    if (!dbReady && process.env.REQUIRE_DB === 'true') {
      throw new Error('REQUIRE_DB=true but PostgreSQL is not reachable.');
    }
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  function extractCookie(res: Response): string {
    const raw = res.headers.get('set-cookie');
    assert.ok(raw, 'Expected Set-Cookie header');
    return raw.split(';')[0];
  }

  it('runs 20-user seat concurrency, atomic rollback, IDOR, webhook idempotency & QR one-time check', async (t) => {
    if (!dbReady) {
      t.skip('PostgreSQL tidak aktif di localhost:5432; lewati integration test DB.');
      return;
    }

    const suffix = Date.now().toString(36);
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Customer Alpha',
        email: `alpha-${suffix}@example.com`,
        password: 'Password123',
      }),
    });
    assert.equal(regA.status, 201);
    const cookieA = extractCookie(regA);

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Customer Beta',
        email: `beta-${suffix}@example.com`,
        password: 'Password123',
      }),
    });
    assert.equal(regB.status, 201);
    const cookieB = extractCookie(regB);

    const loginAdmin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@moviekita.id',
        password: 'Admin123!',
      }),
    });
    assert.equal(loginAdmin.status, 200);
    const cookieAdmin = extractCookie(loginAdmin);

    const showtimesRes = await fetch(`${baseUrl}/api/showtimes`);
    assert.equal(showtimesRes.status, 200);
    const showtimesBody = (await showtimesRes.json()) as {
      data: { items: Array<{ id: string }> };
    };
    assert.ok(showtimesBody.data.items.length > 0, 'Seeded showtimes required');
    const showtimeId = showtimesBody.data.items[0].id;

    const seatsRes = await fetch(`${baseUrl}/api/showtimes/${showtimeId}/seats`);
    assert.equal(seatsRes.status, 200);
    const seatsBody = (await seatsRes.json()) as {
      data: { seats: Array<{ id: string; status: string }> };
    };
    const availableSeats = seatsBody.data.seats.filter((s) => s.status === 'available');
    assert.ok(availableSeats.length >= 2, 'Need at least 2 available seats');
    const targetSeatId = availableSeats[0].id;
    const freeSeatId = availableSeats[1].id;

    // 1. Concurrency Test: 20 parallel hold requests on targetSeatId
    const parallelResponses = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        fetch(`${baseUrl}/api/bookings`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Cookie: i % 2 === 0 ? cookieA : cookieB,
          },
          body: JSON.stringify({ showtimeId, seatIds: [targetSeatId] }),
        })
      )
    );
    const winners = parallelResponses.filter((r) => r.status === 201);
    const conflicts = parallelResponses.filter((r) => r.status === 409);
    assert.equal(winners.length, 1, 'Exactly 1 concurrent booking must win');
    assert.equal(conflicts.length, 19, 'Remaining 19 concurrent bookings must get 409');

    const winnerBody = (await winners[0].json()) as {
      data: { bookingId: string; total: number };
    };
    const winnerBookingId = winnerBody.data.bookingId;

    // Determine who won (try fetching as A, else B)
    let winnerCookie = cookieA;
    let otherCookie = cookieB;
    const checkOwnerA = await fetch(`${baseUrl}/api/bookings/${winnerBookingId}`, {
      headers: { Cookie: cookieA },
    });
    if (checkOwnerA.status === 403) {
      winnerCookie = cookieB;
      otherCookie = cookieA;
    }

    // 2. IDOR Test: other user must get 403
    const idorRes = await fetch(`${baseUrl}/api/bookings/${winnerBookingId}`, {
      headers: { Cookie: otherCookie },
    });
    assert.equal(idorRes.status, 403);

    // 3. Atomic Multi-Seat Rollback: [freeSeatId, targetSeatId] must fail 409 and leave freeSeatId available
    const multiFail = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: otherCookie },
      body: JSON.stringify({ showtimeId, seatIds: [freeSeatId, targetSeatId] }),
    });
    assert.equal(multiFail.status, 409);

    const seatsAfterFailRes = await fetch(`${baseUrl}/api/showtimes/${showtimeId}/seats`);
    const seatsAfterFailBody = (await seatsAfterFailRes.json()) as {
      data: { seats: Array<{ id: string; status: string }> };
    };
    const checkedFreeSeat = seatsAfterFailBody.data.seats.find((s) => s.id === freeSeatId);
    assert.equal(checkedFreeSeat?.status, 'available');

    // 4. Create Payment + HMAC Webhook + Idempotent Replay
    const payRes = await fetch(`${baseUrl}/api/payments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: winnerCookie,
        'idempotency-key': `${winnerBookingId}:QRIS`,
      },
      body: JSON.stringify({ bookingId: winnerBookingId, method: 'QRIS' }),
    });
    assert.equal(payRes.status, 201);
    const payBody = (await payRes.json()) as {
      data: { providerReference: string; amount: number };
    };

    const webhookPayload = JSON.stringify({
      providerReference: payBody.data.providerReference,
      status: 'paid',
      amount: payBody.data.amount,
      eventId: `EVT-E2E-${suffix}`,
    });
    const sig = signWebhookPayload(webhookPayload);

    const wh1 = await fetch(`${baseUrl}/api/payments/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-moviekita-signature': sig,
      },
      body: webhookPayload,
    });
    assert.equal(wh1.status, 200);
    const wh1Body = (await wh1.json()) as {
      data: { processed: boolean; ticketsIssued: number };
    };
    assert.equal(wh1Body.data.processed, true);
    assert.equal(wh1Body.data.ticketsIssued, 1);

    // Replay duplicate webhook
    const wh2 = await fetch(`${baseUrl}/api/payments/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-moviekita-signature': sig,
      },
      body: webhookPayload,
    });
    assert.equal(wh2.status, 200);
    const wh2Body = (await wh2.json()) as {
      data: { processed: boolean; idempotent: boolean };
    };
    assert.equal(wh2Body.data.processed, false);
    assert.equal(wh2Body.data.idempotent, true);

    // 5. Fetch issued ticket & test one-time QR verification
    const ticketsRes = await fetch(`${baseUrl}/api/tickets`, {
      headers: { Cookie: winnerCookie },
    });
    assert.equal(ticketsRes.status, 200);
    const ticketsBody = (await ticketsRes.json()) as {
      data: { items: Array<{ qrToken: string; booking: { id: string } }> };
    };
    const issuedTicket = ticketsBody.data.items.find(
      (tk) => tk.booking.id === winnerBookingId
    );
    assert.ok(issuedTicket, 'Ticket should be issued for paid booking');

    const verify1 = await fetch(`${baseUrl}/api/tickets/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieAdmin },
      body: JSON.stringify({ ticketToken: issuedTicket.qrToken, showtimeId }),
    });
    assert.equal(verify1.status, 200);

    const verify2 = await fetch(`${baseUrl}/api/tickets/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieAdmin },
      body: JSON.stringify({ ticketToken: issuedTicket.qrToken, showtimeId }),
    });
    assert.equal(verify2.status, 409);
  });
});
