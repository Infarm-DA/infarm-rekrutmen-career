import type { NextAuthOptions, DefaultSession } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { compare } from 'bcryptjs';
import { UserRole } from '@prisma/client';
import { prisma } from './prisma';
import { env } from './env';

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
      async authorize(credentials) {
        if (!credentials?.email || !credentials.password) return null;

        const user = await prisma.hrdUser.findUnique({
          where: { email: credentials.email.toLowerCase().trim() },
        });
        // Pesan error tidak membedakan "email tidak ada" vs "password salah" —
        // dan WAKTUNYA juga tidak (BUG-007, audit 28 Oktober 2026). Dulu email
        // yang tidak terdaftar langsung dijawab, sedangkan yang terdaftar
        // menjalankan bcrypt 12 rounds dulu: ±340 ms lebih lambat, cukup untuk
        // menebak dari luar email HRD mana yang ada.
        if (!user || !user.isActive) {
          await compare(credentials.password, HASH_TIRUAN);
          return null;
        }

        const valid = await compare(credentials.password, user.passwordHash);
        if (!valid) return null;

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
