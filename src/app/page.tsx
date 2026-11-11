import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-8">
      <h1 className="text-judul font-semibold">Tes Rekrutmen Infarm</h1>
      <p className="text-zinc-600">Kandidat membuka tes lewat link di undangannya.</p>
      <Link href="/hrd/login" className="text-brand-600 underline">
        Login HRD
      </Link>
    </main>
  );
}
