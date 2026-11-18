import './penjaga-lingkungan';
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    // B3 (audit 18 November 2026): bawaan Prisma 5 detik terlalu sempit untuk
    // transaksi kecil saat pooler lambat. Transaksi yang menyebut batasnya
    // sendiri (riwayat 20 dtk, /answer 10 dtk, dll.) tidak terpengaruh.
    transactionOptions: { maxWait: 10_000, timeout: 15_000 },
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
