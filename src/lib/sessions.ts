import { prisma } from './prisma';
import { buildCandidateLink, issueCandidateToken } from './candidate-token';

export type CreateSessionInput = {
  /** Kode test URUT sesuai urutan pengerjaan, mis. ["DISC", "HOLLAND", "PAPI"]. */
  testCodes: string[];
  invitedEmail?: string;
  /** Berapa hari link berlaku. */
  validForDays?: number;
  createdById?: string;
  /** Override durasi per test (detik), key = kode test. */
  durationOverrides?: Record<string, number>;
};

/**
 * Membuat sesi + attempt sesuai urutan yang diminta, lalu mengembalikan link
 * kandidat. Link (bagian signature-nya) HANYA dikembalikan di sini dan tidak
 * bisa diambil lagi setelahnya — kalau hilang, buat sesi baru.
 */
export async function createTestSession(input: CreateSessionInput) {
  if (input.testCodes.length === 0) throw new Error('Minimal satu test harus dipilih.');

  const definitions = await prisma.testDefinition.findMany({
    where: { code: { in: input.testCodes }, isActive: true },
  });

  const byCode = new Map(definitions.map((d) => [d.code, d]));
  const missing = input.testCodes.filter((c) => !byCode.has(c));
  if (missing.length > 0) {
    throw new Error(`Test tidak ditemukan atau tidak aktif: ${missing.join(', ')}`);
  }

  const token = issueCandidateToken();
  const validForDays = input.validForDays ?? 7;
  const expiresAt = new Date(Date.now() + validForDays * 24 * 60 * 60 * 1000);

  const session = await prisma.testSession.create({
    data: {
      tokenId: token.tokenId,
      tokenHash: token.tokenHash,
      tokenVersion: token.tokenVersion,
      invitedEmail: input.invitedEmail?.toLowerCase().trim() ?? null,
      invitedAt: input.invitedEmail ? new Date() : null,
      expiresAt,
      createdById: input.createdById ?? null,
      attempts: {
        create: input.testCodes.map((code, i) => {
          const def = byCode.get(code)!;
          return {
            testDefinitionId: def.id,
            sequence: i + 1,
            // Durasi disalin sekarang supaya perubahan di TestDefinition nanti
            // tidak mengubah attempt yang sudah dibuat.
            durationSeconds: input.durationOverrides?.[code] ?? def.durationSeconds,
          };
        }),
      },
    },
  });

  return { session, link: buildCandidateLink(token.publicToken), expiresAt };
}
