import { z } from 'zod';

export const conciergeMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(800),
});

export const conciergeRequestSchema = z.object({
  messages: z.array(conciergeMessageSchema).min(1).max(16),
});

export type ConciergeRequestInput = z.infer<typeof conciergeRequestSchema>;
