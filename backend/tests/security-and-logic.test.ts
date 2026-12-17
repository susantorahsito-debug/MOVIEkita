import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app';
import { signSessionToken } from '../src/middlewares/auth';
import {
  signWebhookPayload,
  verifyWebhookSignature,
} from '../src/modules/payments/payments.service';
import {
  deriveTicketQrToken,
  hashQrToken,
} from '../src/modules/tickets/ticketToken.util';
import { googleAuthSchema, registerSchema } from '../src/modules/auth/auth.schema';
import { createBookingSchema } from '../src/modules/bookings/bookings.schema';

describe('MOVIEkita Unit & Security Contract Tests', () => {
  let server: http.Server;
  let baseUrl = '';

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
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  describe('Cryptographic & Token Utilities', () => {
    it('validates HMAC-SHA256 webhook signatures and rejects tampered or malformed signatures', () => {
      const payload = JSON.stringify({
        providerReference: 'PAY-123456',
        status: 'paid',
        amount: 105000,
        eventId: 'EVT-1',
      });
      const validSig = signWebhookPayload(payload);

      assert.equal(verifyWebhookSignature(payload, validSig), true);
      assert.equal(verifyWebhookSignature(payload + ' ', validSig), false);
      assert.equal(verifyWebhookSignature(payload, 'invalid-short-sig'), false);
      assert.equal(verifyWebhookSignature(payload, ''), false);
    });

    it('derives deterministic QR tokens and hashes them without exposing raw tokens', () => {
      const tokenA = deriveTicketQrToken('ticket-uuid-1', 'TKT-11223344');
      const tokenB = deriveTicketQrToken('ticket-uuid-1', 'TKT-11223344');
      const tokenOther = deriveTicketQrToken('ticket-uuid-2', 'TKT-11223344');

      assert.equal(tokenA, tokenB);
      assert.notEqual(tokenA, tokenOther);

      const hashA = hashQrToken(tokenA);
      const hashTampered = hashQrToken(`${tokenA}x`);
      assert.equal(hashA.length, 64);
      assert.notEqual(hashA, tokenA);
      assert.notEqual(hashA, hashTampered);
    });
  });

  describe('Zod Schema Validation', () => {
    it('rejects weak passwords in registerSchema', () => {
      const weak = registerSchema.safeParse({
        name: 'Raka',
        email: 'raka@example.com',
        password: 'passwordonly',
      });
      assert.equal(weak.success, false);

      const valid = registerSchema.safeParse({
        name: 'Raka',
        email: 'raka@example.com',
        password: 'Password123',
      });
      assert.equal(valid.success, true);
    });

    it('validates googleAuthSchema credential payload', () => {
      assert.equal(googleAuthSchema.safeParse({ credential: '' }).success, false);
      assert.equal(googleAuthSchema.safeParse({ credential: 'short' }).success, false);
      assert.equal(
        googleAuthSchema.safeParse({
          credential: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.valid.token',
        }).success,
        true
      );
    });

    it('enforces seat limits and uniqueness in createBookingSchema', () => {
      const showtimeId = '7f1b0c2e-0000-4000-8000-000000000001';
      const seat1 = '7f1b0c2e-0000-4000-8000-000000000101';

      assert.equal(
        createBookingSchema.safeParse({ showtimeId, seatIds: [] }).success,
        false
      );
      assert.equal(
        createBookingSchema.safeParse({ showtimeId, seatIds: [seat1, seat1] }).success,
        false
      );
      assert.equal(
        createBookingSchema.safeParse({
          showtimeId,
          seatIds: Array.from({ length: 9 }, (_, i) =>
            `7f1b0c2e-0000-4000-8000-00000000010${i}`
          ),
        }).success,
        false
      );
      assert.equal(
        createBookingSchema.safeParse({ showtimeId, seatIds: [seat1] }).success,
        true
      );
    });
  });

  describe('HTTP Security, Auth Guards & Error Contract', () => {
    it('GET /api/health returns 200 with security and correlation headers', async () => {
      const res = await fetch(`${baseUrl}/api/health`);
      assert.equal(res.status, 200);
      assert.ok(res.headers.get('x-request-id'));
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      const body = (await res.json()) as { data: { status: string } };
      assert.equal(body.data.status, 'ok');
    });

    it('rejects unauthenticated access to protected endpoints with 401 (AC-004)', async () => {
      const targets = [
        { method: 'POST', path: '/api/bookings' },
        { method: 'GET', path: '/api/bookings' },
        { method: 'POST', path: '/api/payments' },
        { method: 'GET', path: '/api/tickets' },
        { method: 'POST', path: '/api/tickets/verify' },
        { method: 'GET', path: '/api/admin/dashboard' },
      ];

      for (const target of targets) {
        const res = await fetch(`${baseUrl}${target.path}`, {
          method: target.method,
          headers: { 'Content-Type': 'application/json' },
          body: target.method === 'POST' ? '{}' : undefined,
        });
        assert.equal(res.status, 401, `${target.method} ${target.path} should return 401`);
      }
    });

    it('rejects customer role on admin endpoints with 403 FORBIDDEN (AC-025)', async () => {
      const customerToken = signSessionToken({
        userId: '7f1b0c2e-0000-4000-8000-000000000999',
        role: 'customer',
      });

      const adminEndpoints = [
        { method: 'GET', path: '/api/admin/dashboard' },
        { method: 'POST', path: '/api/admin/movies' },
        { method: 'POST', path: '/api/tickets/verify' },
      ];

      for (const target of adminEndpoints) {
        const res = await fetch(`${baseUrl}${target.path}`, {
          method: target.method,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${customerToken}`,
          },
          body: target.method === 'POST' ? '{}' : undefined,
        });
        assert.equal(res.status, 403, `${target.method} ${target.path} should return 403`);
        const body = (await res.json()) as { error: { code: string } };
        assert.equal(body.error.code, 'FORBIDDEN');
      }
    });

    it('rejects payment webhook with invalid signature with 400 (AC-018)', async () => {
      const res = await fetch(`${baseUrl}/api/payments/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-moviekita-signature': 'tampered-signature',
        },
        body: JSON.stringify({
          providerReference: 'PAY-FAKE',
          status: 'paid',
          amount: 50000,
          eventId: 'EVT-FAKE',
        }),
      });
      assert.equal(res.status, 400);
      const body = (await res.json()) as { error: { code: string } };
      assert.equal(body.error.code, 'INVALID_WEBHOOK_SIGNATURE');
    });

    it('validates booking request body with customer token and returns 400 VALIDATION_ERROR', async () => {
      const customerToken = signSessionToken({
        userId: '7f1b0c2e-0000-4000-8000-000000000999',
        role: 'customer',
      });
      const dupSeat = '7f1b0c2e-0000-4000-8000-000000000101';
      const res = await fetch(`${baseUrl}/api/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${customerToken}`,
        },
        body: JSON.stringify({
          showtimeId: '7f1b0c2e-0000-4000-8000-000000000001',
          seatIds: [dupSeat, dupSeat],
        }),
      });
      assert.equal(res.status, 400);
      const body = (await res.json()) as { error: { code: string } };
      assert.equal(body.error.code, 'VALIDATION_ERROR');
    });

    it('returns auth providers config on GET /api/auth/providers and validates POST /api/auth/google', async () => {
      const providersRes = await fetch(`${baseUrl}/api/auth/providers`);
      assert.equal(providersRes.status, 200);
      const providersBody = (await providersRes.json()) as {
        data: { google: { enabled: boolean; clientId: string | null } };
      };
      assert.equal(typeof providersBody.data.google.enabled, 'boolean');

      const badRes = await fetch(`${baseUrl}/api/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential: 'short' }),
      });
      assert.equal(badRes.status, 400);
      const badBody = (await badRes.json()) as { error: { code: string } };
      assert.equal(badBody.error.code, 'VALIDATION_ERROR');
    });

    it('returns standardized 404 JSON envelope on unknown routes', async () => {
      const res = await fetch(`${baseUrl}/api/does-not-exist`);
      assert.equal(res.status, 404);
      const body = (await res.json()) as {
        error: { code: string; message: string; requestId: string };
      };
      assert.equal(body.error.code, 'NOT_FOUND');
      assert.ok(body.error.message);
      assert.ok(body.error.requestId);
    });
  });
});
