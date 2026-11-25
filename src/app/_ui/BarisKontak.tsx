import { KALIMAT_TANPA_KONTAK, type KontakHrd } from '@/lib/kontak-hrd';

/**
 * Tampilan kontak tim rekrutmen — murni, tanpa database. Dipakai halaman link mati
 * (lewat `KontakHrd`) DAN contoh tampilan di kartu admin, supaya contohnya sama
 * persis dengan yang dibaca kandidat. Kontak kosong → kalimat netral.
 */
export function BarisKontak({ kontak: k, className = '' }: { kontak: KontakHrd; className?: string }) {
  if (!k.email && !k.whatsapp) return <p className={`text-zinc-600 ${className}`}>{KALIMAT_TANPA_KONTAK}</p>;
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
