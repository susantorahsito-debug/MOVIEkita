import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(8, 'Password minimal 8 karakter.')
  .max(100, 'Password maksimal 100 karakter.')
  .regex(/[A-Za-z]/, 'Password harus mengandung minimal 1 huruf.')
  .regex(/[0-9]/, 'Password harus mengandung minimal 1 angka.');

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama minimal 2 karakter.')
    .max(120, 'Nama maksimal 120 karakter.'),
  email: z.string().trim().email('Format email tidak valid.').max(255),
  password: passwordSchema,
  phone: z
    .string()
    .trim()
    .min(8, 'Nomor telepon minimal 8 digit.')
    .max(20, 'Nomor telepon maksimal 20 digit.')
    .optional()
    .or(z.literal('')),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.'),
  password: z.string().min(1, 'Password wajib diisi.'),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama minimal 2 karakter.')
    .max(120, 'Nama maksimal 120 karakter.'),
  phone: z
    .string()
    .trim()
    .max(20, 'Nomor telepon maksimal 20 digit.')
    .optional()
    .nullable(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Format email tidak valid.'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Token reset tidak valid.'),
  newPassword: passwordSchema,
});

export const googleAuthSchema = z.object({
  credential: z.string().trim().min(20, 'Token kredensial Google tidak valid.'),
});
