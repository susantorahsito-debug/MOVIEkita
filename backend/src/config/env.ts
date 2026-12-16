import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || 'moviekita-dev-jwt-secret-change-in-prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  seatHoldMinutes: Number(process.env.SEAT_HOLD_MINUTES || 7),
  adminFeeIdr: Number(process.env.ADMIN_FEE_IDR || 5000),
  paymentWebhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || 'moviekita-sandbox-webhook-secret',
};
