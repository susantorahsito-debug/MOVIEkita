import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { COLLECTIONS, getDb } from '../../lib/firebase';
import { docToData, snapToList } from '../../lib/firestore-helpers';
import { PasswordResetTokenDoc, UserDoc, UserRole } from '../../lib/types';
import { AppError } from '../../lib/errors';
import { signSessionToken } from '../../middlewares/auth';
import { env } from '../../config/env';

const BCRYPT_ROUNDS = 12;
let googleOAuthClient: OAuth2Client | null = null;

function getGoogleOAuthClient(): OAuth2Client {
  if (!googleOAuthClient) {
    googleOAuthClient = new OAuth2Client(env.googleClientId);
  }
  return googleOAuthClient;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function toPublicUser(user: UserDoc) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    authProvider: user.authProvider ?? 'local',
    avatarUrl: user.avatarUrl ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  phone?: string;
}) {
  const db = getDb();
  const email = normalizeEmail(input.email);

  const existingSnap = await db
    .collection(COLLECTIONS.users)
    .where('email', '==', email)
    .limit(1)
    .get();

  if (!existingSnap.empty) {
    throw new AppError(409, 'EMAIL_EXISTS', 'Email sudah terdaftar. Silakan login atau reset password.');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const id = crypto.randomUUID();
  const now = new Date();

  const userDoc: UserDoc = {
    id,
    name: input.name.trim(),
    email,
    passwordHash,
    phone: input.phone && input.phone.trim().length > 0 ? input.phone.trim() : null,
    role: UserRole.customer,
    authProvider: 'local',
    googleId: null,
    avatarUrl: null,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.users).doc(id).set(userDoc);

  const token = signSessionToken({ userId: userDoc.id, role: userDoc.role });
  return { user: toPublicUser(userDoc), token };
}

export async function loginUser(input: { email: string; password: string }) {
  const db = getDb();
  const email = normalizeEmail(input.email);

  const snap = await db
    .collection(COLLECTIONS.users)
    .where('email', '==', email)
    .limit(1)
    .get();

  const users = snapToList<UserDoc>(snap.docs);
  const user = users[0];

  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau password tidak sesuai.');
  }

  if (!user.passwordHash) {
    throw new AppError(
      401,
      'GOOGLE_ACCOUNT_ONLY',
      'Akun ini terdaftar menggunakan Google. Silakan masuk dengan tombol Google atau atur password melalui Lupa Password.'
    );
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email atau password tidak sesuai.');
  }

  const token = signSessionToken({ userId: user.id, role: user.role });
  return {
    token,
    user: toPublicUser(user),
  };
}

export async function authenticateWithGoogle(credential: string) {
  if (!env.googleClientId) {
    throw new AppError(
      503,
      'GOOGLE_AUTH_NOT_CONFIGURED',
      'Autentikasi Google belum dikonfigurasi di server. Hubungi administrator.'
    );
  }

  let payload: {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  } | undefined;

  try {
    const client = getGoogleOAuthClient();
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: env.googleClientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw new AppError(
      401,
      'INVALID_GOOGLE_TOKEN',
      'Token autentikasi Google tidak valid atau sudah kedaluwarsa. Silakan coba lagi.'
    );
  }

  if (!payload || !payload.sub || !payload.email) {
    throw new AppError(
      401,
      'INVALID_GOOGLE_TOKEN',
      'Data akun Google tidak lengkap. Silakan coba lagi.'
    );
  }

  if (!payload.email_verified) {
    throw new AppError(
      403,
      'GOOGLE_EMAIL_UNVERIFIED',
      'Email Google Anda belum terverifikasi. Gunakan akun Gmail yang terverifikasi.'
    );
  }

  const db = getDb();
  const email = normalizeEmail(payload.email);
  const googleId = payload.sub;
  const displayName = (payload.name || email.split('@')[0] || 'Pengguna MOVIEkita')
    .trim()
    .slice(0, 120);
  const avatarUrl = payload.picture || null;
  const now = new Date();

  const existingSnap = await db
    .collection(COLLECTIONS.users)
    .where('email', '==', email)
    .limit(1)
    .get();

  const existingUser = snapToList<UserDoc>(existingSnap.docs)[0];

  if (existingUser) {
    const updates: Partial<UserDoc> = {
      updatedAt: now,
    };

    if (!existingUser.googleId) {
      updates.googleId = googleId;
    }
    if (avatarUrl && !existingUser.avatarUrl) {
      updates.avatarUrl = avatarUrl;
    }

    await db.collection(COLLECTIONS.users).doc(existingUser.id).update(updates);

    const updatedUser: UserDoc = {
      ...existingUser,
      ...updates,
    };

    const token = signSessionToken({ userId: updatedUser.id, role: updatedUser.role });
    return {
      user: toPublicUser(updatedUser),
      token,
      isNewUser: false,
    };
  }

  const id = crypto.randomUUID();
  const newUserDoc: UserDoc = {
    id,
    name: displayName,
    email,
    passwordHash: null,
    phone: null,
    role: UserRole.customer,
    authProvider: 'google',
    googleId,
    avatarUrl,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTIONS.users).doc(id).set(newUserDoc);

  const token = signSessionToken({ userId: newUserDoc.id, role: newUserDoc.role });
  return {
    user: toPublicUser(newUserDoc),
    token,
    isNewUser: true,
  };
}

export async function getCurrentUser(userId: string) {
  const db = getDb();
  const snap = await db.collection(COLLECTIONS.users).doc(userId).get();
  const user = docToData<UserDoc>(snap);

  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Akun tidak ditemukan.');
  }

  return toPublicUser(user);
}

export async function updateCurrentUser(
  userId: string,
  input: { name: string; phone?: string | null }
) {
  const db = getDb();
  const ref = db.collection(COLLECTIONS.users).doc(userId);
  const snap = await ref.get();
  const existing = docToData<UserDoc>(snap);

  if (!existing) {
    throw new AppError(404, 'NOT_FOUND', 'Akun tidak ditemukan.');
  }

  const now = new Date();
  const updates = {
    name: input.name.trim(),
    phone: input.phone && input.phone.trim().length > 0 ? input.phone.trim() : null,
    updatedAt: now,
  };

  await ref.update(updates);

  return toPublicUser({
    ...existing,
    ...updates,
  });
}

export async function requestPasswordReset(emailInput: string) {
  const db = getDb();
  const email = normalizeEmail(emailInput);

  const snap = await db
    .collection(COLLECTIONS.users)
    .where('email', '==', email)
    .limit(1)
    .get();

  const user = snapToList<UserDoc>(snap.docs)[0];
  if (!user) {
    // Generic response to avoid email enumeration
    return;
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes

  const resetDoc: PasswordResetTokenDoc = {
    id: tokenHash,
    userId: user.id,
    tokenHash,
    expiresAt,
    usedAt: null,
    createdAt: now,
  };

  await db.collection(COLLECTIONS.passwordResetTokens).doc(tokenHash).set(resetDoc);

  if (env.nodeEnv !== 'production') {
    console.info(
      `[DEV PASSWORD RESET] ${user.email} -> ${env.frontendUrl}/auth/reset-password?token=${rawToken}`
    );
  }
}

export async function resetUserPassword(rawToken: string, newPassword: string) {
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  const resetRef = db.collection(COLLECTIONS.passwordResetTokens).doc(tokenHash);
  const resetSnap = await resetRef.get();
  const resetRecord = docToData<PasswordResetTokenDoc>(resetSnap);

  if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt < new Date()) {
    throw new AppError(
      400,
      'INVALID_RESET_TOKEN',
      'Token reset password tidak valid atau sudah kedaluwarsa.'
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  const now = new Date();

  await db.runTransaction(async (tx) => {
    const freshReset = docToData<PasswordResetTokenDoc>(await tx.get(resetRef));
    if (!freshReset || freshReset.usedAt || freshReset.expiresAt < now) {
      throw new AppError(
        400,
        'INVALID_RESET_TOKEN',
        'Token reset password tidak valid atau sudah kedaluwarsa.'
      );
    }

    const userRef = db.collection(COLLECTIONS.users).doc(freshReset.userId);
    tx.update(userRef, { passwordHash, updatedAt: now });
    tx.update(resetRef, { usedAt: now });
  });
}
