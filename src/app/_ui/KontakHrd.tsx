import { bacaKontakHrd } from '@/lib/kontak-hrd';

/**
 * Baris kontak tim rekrutmen di halaman link mati (T044). Tidak menggambar apa
 * pun selama `prisma/data/kontak-hrd.json` kosong. Nomor WhatsApp bisa diketuk
 * (membuka WhatsApp tanpa naskah). Server component — tidak menambah JavaScript.
 */
export function KontakHrd({ className = '' }: { className?: string }) {
  const k = bacaKontakHrd();
  if (!k.email && !k.whatsapp) return null;
  return (
    <p className={`text-zinc-600 ${className}`}>
      {k.email && (
        <>
          Email:{' '}
          <a href={`mailto:${k.email}`} className="font-medium text-brand-800 underline">
            {k.email}
          </a>
        </>
      )}
      {k.email && k.whatsapp && ' · '}
      {k.whatsapp && (
        <>
          WhatsApp:{' '}
          <a href={k.whatsapp.tautan} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-800 underline">
            {k.whatsapp.tampil}
          </a>
        </>
      )}
    </p>
  );
}
