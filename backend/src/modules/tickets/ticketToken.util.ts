import crypto from 'crypto';
import { env } from '../../config/env';

export function deriveTicketQrToken(ticketId: string, ticketCode: string): string {
  const sig = crypto
    .createHmac('sha256', env.jwtSecret)
    .update(`${ticketId}:${ticketCode}`)
    .digest('hex')
    .slice(0, 24);
  return `${ticketCode}.${sig}`;
}

export function hashQrToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}
