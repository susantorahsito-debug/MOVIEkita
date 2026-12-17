import { Router, Request, Response, NextFunction } from 'express';
import {
  forgotPasswordSchema,
  googleAuthSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from './auth.schema';
import {
  authenticateWithGoogle,
  getCurrentUser,
  loginUser,
  registerUser,
  requestPasswordReset,
  resetUserPassword,
  updateCurrentUser,
} from './auth.service';
import { requireAuth, SESSION_COOKIE_NAME } from '../../middlewares/auth';
import { env } from '../../config/env';

export const authRouter = Router();

function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

authRouter.get('/providers', (_req: Request, res: Response) => {
  res.status(200).json({
    data: {
      google: {
        enabled: Boolean(env.googleClientId),
        clientId: env.googleClientId || null,
      },
    },
  });
});

authRouter.post('/google', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = googleAuthSchema.parse(req.body);
    const { user, token, isNewUser } = await authenticateWithGoogle(parsed.credential);
    setSessionCookie(res, token);
    res.status(isNewUser ? 201 : 200).json({ data: { user, isNewUser } });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/register', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = registerSchema.parse(req.body);
    const { user, token } = await registerUser(parsed);
    setSessionCookie(res, token);
    res.status(201).json({ data: { user } });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const { user, token } = await loginUser(parsed);
    setSessionCookie(res, token);
    res.status(200).json({ data: { user } });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', requireAuth, (_req: Request, res: Response) => {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'lax',
    path: '/',
  });
  res.status(204).send();
});

authRouter.get('/me', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getCurrentUser(req.user!.userId);
    res.status(200).json({ data: { user } });
  } catch (err) {
    next(err);
  }
});

authRouter.patch('/me', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = updateProfileSchema.parse(req.body);
    const user = await updateCurrentUser(req.user!.userId, parsed);
    res.status(200).json({ data: { user } });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = forgotPasswordSchema.parse(req.body);
    await requestPasswordReset(parsed.email);
    res.status(202).json({
      data: {
        message:
          'Jika email terdaftar, instruksi pengaturan ulang password telah dikirimkan.',
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/reset-password', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = resetPasswordSchema.parse(req.body);
    await resetUserPassword(parsed.token, parsed.newPassword);
    res.status(200).json({
      data: {
        message: 'Password berhasil diperbarui. Silakan login menggunakan password baru.',
      },
    });
  } catch (err) {
    next(err);
  }
});
