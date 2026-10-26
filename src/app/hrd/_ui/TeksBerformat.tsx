import { Fragment } from 'react';
import { uraiFormat } from '@/lib/format-pesan';

/**
 * Pratinjau pesan BERFORMAT (26 Oktober 2026): `*tebal*` dan `_miring_`
 * digambar tebal/miring, tanda bintang & garis bawahnya tidak tampil — seperti
 * yang dilihat kandidat di WhatsApp dan di email. Pengurainya `uraiFormat()`,
 * sama dengan HTML surat. Pembungkusnya yang memberi `whitespace-pre-wrap`.
 */
export function TeksBerformat({ teks }: { teks: string }) {
  const baris = uraiFormat(teks);
  return (
    <>
      {baris.map((ruas, i) => (
        <Fragment key={i}>
          {i > 0 && '\n'}
          {ruas.map((r, j) => {
            let isi: React.ReactNode = r.teks;
            if (r.miring) isi = <em>{isi}</em>;
            if (r.tebal) isi = <strong className="font-semibold">{isi}</strong>;
            return <Fragment key={j}>{isi}</Fragment>;
          })}
        </Fragment>
      ))}
    </>
  );
}
