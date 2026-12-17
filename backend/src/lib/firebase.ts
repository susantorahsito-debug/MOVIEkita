import admin from 'firebase-admin';
import { Firestore } from 'firebase-admin/firestore';
import { env } from '../config/env';

let firestoreInstance: Firestore | null = null;

function initFirebaseApp(): admin.app.App {
  if (admin.apps.length > 0) {
    return admin.apps[0]!;
  }

  if (env.firebaseServiceAccountJson) {
    const parsed = JSON.parse(env.firebaseServiceAccountJson) as admin.ServiceAccount & {
      project_id?: string;
      client_email?: string;
      private_key?: string;
    };
    if (parsed.private_key) {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    return admin.initializeApp({
      credential: admin.credential.cert(parsed),
      projectId: parsed.projectId || parsed.project_id || env.firebaseProjectId || undefined,
    });
  }

  if (env.firebaseProjectId && env.firebaseClientEmail && env.firebasePrivateKey) {
    return admin.initializeApp({
      credential: admin.credential.cert({
        projectId: env.firebaseProjectId,
        clientEmail: env.firebaseClientEmail,
        privateKey: env.firebasePrivateKey.replace(/\\n/g, '\n'),
      }),
      projectId: env.firebaseProjectId,
    });
  }

  // Fallback for Firestore emulator or GCP Application Default Credentials
  return admin.initializeApp({
    projectId: env.firebaseProjectId || process.env.GCLOUD_PROJECT || 'moviekita-local',
  });
}

export function getDb(): Firestore {
  if (!firestoreInstance) {
    const app = initFirebaseApp();
    firestoreInstance = app.firestore();
    firestoreInstance.settings({ ignoreUndefinedProperties: true });
  }
  return firestoreInstance;
}

export const COLLECTIONS = {
  users: 'users',
  passwordResetTokens: 'password_reset_tokens',
  movies: 'movies',
  cinemas: 'cinemas',
  studios: 'studios',
  seats: 'seats',
  showtimes: 'showtimes',
  bookings: 'bookings',
  bookingSeats: 'booking_seats',
  seatHolds: 'seat_holds',
  payments: 'payments',
  tickets: 'tickets',
  auditLogs: 'audit_logs',
} as const;
