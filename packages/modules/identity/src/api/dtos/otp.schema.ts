import { z } from 'zod';

export const checkEmailSchema = z.object({
  email: z.email('Invalid email format').max(320),
});

export const requestOtpSchema = z.object({
  email: z.email('Invalid email format').max(320),
});

export const verifyOtpSchema = z.object({
  email: z.email('Invalid email format').max(320),
  code: z
    .string()
    .length(6, 'Verification code must be 6 digits')
    .regex(/^\d{6}$/, 'Verification code must contain digits only'),
  signupToken: z.string().optional(),
});

export type CheckEmailDto = z.infer<typeof checkEmailSchema>;
export type RequestOtpDto = z.infer<typeof requestOtpSchema>;
export type VerifyOtpDto = z.infer<typeof verifyOtpSchema>;
