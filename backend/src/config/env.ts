import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  firebaseServiceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '',
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID || '',
  firebaseClientEmail: process.env.FIREBASE_CLIENT_EMAIL || '',
  firebasePrivateKey: process.env.FIREBASE_PRIVATE_KEY || '',
  jwtSecret: process.env.JWT_SECRET || 'moviekita-dev-jwt-secret-change-in-prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  seatHoldMinutes: Number(process.env.SEAT_HOLD_MINUTES || 7),
  adminFeeIdr: Number(process.env.ADMIN_FEE_IDR || 5000),
  paymentWebhookSecret: process.env.PAYMENT_WEBHOOK_SECRET || 'moviekita-sandbox-webhook-secret',
  aiGatewayModel: process.env.AI_GATEWAY_MODEL || 'google/gemini-2.5-flash',
  geminiApiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  tmdbApiKey: process.env.TMDB_API_KEY || '',
};
