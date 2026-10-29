import type { NextAuthOptions, DefaultSession } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { compare } from 'bcryptjs';
import { UserRole } from '@prisma/client';
import { prisma } from './prisma';
import { env } from './env';
import {
  ipKlien,
  JENDELA_LOGIN_MENIT,
  loginDitahan,
  PESAN_LOGIN_DITAHAN,
  SIMPAN_PERCOBAAN_JAM,
} from './batas-login';

/**
 * Hash bcrypt (12 rounds — biaya yang sama dengan password sungguhan) dari
 * nilai acak yang langsung dibuang saat dibuat. Bukan rahasia: gunanya hanya
 * supaya login atas email yang tidak ada memakan waktu yang sama.
 */
const HASH_TIRUAN = '$2a$12$GwZxkNB8wn4uVpxQNWauw.IbhU9pz9H/kkGOqCjU6kQVzOoNa0C5.';

declare module 'next-auth' {
  interface Session {
    user: { id: string; role: UserRole } & DefaultSession['user'];
  }
  interface User {
    id: string;
    role: UserRole;
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string;
    role: UserRole;
  }
}

export const authOptions: NextAuthOptions = {
  secret: env.NEXTAUTH_SECRET,
  session: { strategy: 'jwt', maxAge: 60 * 60 * 8 },
  // signOut: kartu penegasan Infarm, bukan halaman bawaan NextAuth (21 Okt 2026).
  pages: { signIn: '/hrd/login', signOut: '/keluar' },
  providers: [
    CredentialsProvider({
      name: 'Email & Password',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials.password) return null;
        const email = credentials.email.toLowerCase().trim().slice(0, 254);
        const kepala = (req?.headers ?? {}) as Record<string, string | string[] | undefined>;
        const ip = ipKlien((n) => {
          const v = kepala[n];
          return Array.isArray(v) ? v[0] : v;
        }, process.env.VERCEL === '1');

        // Batas percobaan (BUG-007, keputusan pemilik 29 Oktober 2026) — lihat
        // batas-login.ts. Dihitung dari email APA ADANYA, terdaftar atau tidak,
        // dan jalur "ditahan" tidak membaca tabel akun: pesan & waktunya sama.
        const kini = Date.now();
        await prisma.percobaanLogin.deleteMany({
          where: { waktu: { lt: new Date(kini - SIMPAN_PERCOBAAN_JAM * 3_600_000) } },
        });
        const sejak = new Date(kini - JENDELA_LOGIN_MENIT * 60_000);
        const [gagalEmail, gagalIp] = await Promise.all([
          prisma.percobaanLogin.count({ where: { email, waktu: { gt: sejak } } }),
          prisma.percobaanLogin.count({ where: { ip, waktu: { gt: sejak } } }),
        ]);
        if (loginDitahan(gagalEmail, gagalIp)) {
          await compare(credentials.password, HASH_TIRUAN);
          throw new Error(PESAN_LOGIN_DITAHAN);
        }

        const user = await prisma.hrdUser.findUnique({ where: { email } });
        // Pesan error tidak membedakan "email tidak ada" vs "password salah" —
        // dan WAKTUNYA juga tidak (BUG-007, audit 28 Oktober 2026). Dulu email
        // yang tidak terdaftar langsung dijawab, sedangkan yang terdaftar
        // menjalankan bcrypt 12 rounds dulu: ±340 ms lebih lambat, cukup untuk
        // menebak dari luar email HRD mana yang ada.
        let valid = false;
        if (user && user.isActive) valid = await compare(credentials.password, user.passwordHash);
        else await compare(credentials.password, HASH_TIRUAN);
        if (!user || !valid) {
          await prisma.percobaanLogin.create({ data: { email, ip } });
          return null;
        }

        // Login berhasil mereset hitungan email ini (keputusan pemilik).
        await prisma.percobaanLogin.deleteMany({ where: { email } });
        await prisma.hrdUser.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }
      return token;
    },
    async session({ session, token }) {
      session.user.id = token.id;
      session.user.role = token.role;
      return session;
    },
  },
};
