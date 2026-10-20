import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-8">
      <h1 className="text-judul font-semibold">Test Rekrutmen Infarm</h1>
      <p className="text-zinc-600">
        Kandidat mengakses test melalui link undangan yang dikirim terpisah. Halaman ini bukan
        pintu masuk test.
      </p>
      <Link href="/hrd/login" className="text-brand-600 underline">
        Login HRD
      </Link>
    </main>
  );
}
