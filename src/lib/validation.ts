import { z } from 'zod';

export const candidateProfileSchema = z.object({
  fullName: z.string().min(3, 'Nama minimal 3 karakter').max(120),
  email: z.string().email('Email tidak valid'),
  phone: z.string().min(8, 'Nomor HP tidak valid').max(25),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal YYYY-MM-DD'),
  gender: z.enum(['MALE', 'FEMALE']),
  address: z.string().max(400).optional().or(z.literal('')),
  lastEducation: z.string().max(100).optional().or(z.literal('')),
  major: z.string().max(120).optional().or(z.literal('')),
  positionApplied: z.string().max(120).optional().or(z.literal('')),
});

export type CandidateProfileInput = z.infer<typeof candidateProfileSchema>;

/** Jawaban DISC per blok. Most/Least wajib berbeda. */
export const discAnswerSchema = z
  .object({
    most: z.string().min(1).max(4).nullable(),
    least: z.string().min(1).max(4).nullable(),
  })
  .refine((v) => !v.most || !v.least || v.most !== v.least, {
    message: 'Most dan Least tidak boleh statement yang sama',
  });

export const answerPayloadSchema = z.object({
  testItemId: z.string().min(1),
  /** Bentuknya tergantung jenis test; divalidasi lagi per jenis di route. */
  answer: z.unknown(),
  timeSpentMs: z.number().int().nonnegative().max(3_600_000).optional(),
});
