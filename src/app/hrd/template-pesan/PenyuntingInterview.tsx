'use client';

import { useState } from 'react';
import { SaklarSegmen } from '../_ui/SaklarSegmen';
import TemplateWaManager from '../screening/TemplateWaManager';
import PenyuntingTemplate, { type TersimpanTampil } from './PenyuntingTemplate';
import { KartuUmum } from './KartuUmum';
import type { TemplateWaTampil } from '@/lib/template-wa-store';
import type { DataKiriman } from '@/lib/template-kiriman';

/**
 * Template pesan → Undangan interview (26 Oktober 2026), disamakan dengan
 * Undangan psikotes: saklar Email | WhatsApp di pojok kanan atas kartu
 * penyunting, kolom kiri sesuai salurannya, pratinjau di kanan.
 *
 * | Saluran | Kolom kiri | Penyunting | Tabel |
 * |---|---|---|---|
 * | Email | "Umum · default" (`KartuUmum`) | `PenyuntingTemplate` — perihal + pembuka | `template_kiriman` |
 * | WhatsApp | variasi + "+ Tambah" + satu default | `TemplateWaManager` | `wa_templates` |
 *
 * Penyuntingnya yang SUDAH ADA, bukan salinan: dua tabel itu tetap terpisah
 * (penyatuan ditunda), yang disatukan cuma tampilannya. KEDUANYA tetap
 * terpasang, hanya disembunyikan — berpindah saklar tidak membuang draf yang
 * sedang diketik di sisi lain. (Disembunyikan lewat kelas `hidden`, bukan atribut:
 * atribut `hidden` kalah oleh kelas `grid` Tailwind.)
 */
export default function PenyuntingInterview({
  kanalAwal,
  email,
  wa,
  namaTes,
}: {
  kanalAwal: 'EMAIL' | 'WHATSAPP';
  email: {
    tersimpan: Partial<Record<'EMAIL', TersimpanTampil>>;
    bawaan: { perihal: string; isi: string };
    contoh: DataKiriman;
    contohJadwal: { mulai: string; lokasi: string | null };
  };
  wa: { templates: TemplateWaTampil[]; tersedia: boolean };
  namaTes: string[];
}) {
  const [kanal, setKanal] = useState<'EMAIL' | 'WHATSAPP'>(kanalAwal);
  const saklar = (
    <SaklarSegmen
      label="Saluran"
      nilai={kanal}
      onPilih={setKanal}
      pilihan={[
        { kunci: 'EMAIL', teks: 'Email' },
        { kunci: 'WHATSAPP', teks: 'WhatsApp' },
      ]}
    />
  );

  return (
    <>
      <div className={kanal === 'EMAIL' ? 'grid gap-4 xl:grid-cols-[260px_minmax(0,1fr)]' : 'hidden'}>
        <KartuUmum
          judul="Template undangan interview"
          dipakai="dipakai semua lowongan"
          keterangan="Satu email untuk semua kandidat. Rincian jadwal dan tautan formulir disusun otomatis di bawah pembukanya."
        />
        <PenyuntingTemplate
          jenis="UNDANGAN_INTERVIEW"
          positionId={null}
          sasaran="Umum"
          saluranTersedia={['EMAIL']}
          tersimpan={email.tersimpan}
          bawaan={{ EMAIL: email.bawaan }}
          contoh={email.contoh}
          contohJadwal={email.contohJadwal}
          namaTes={namaTes}
          saklar={saklar}
        />
      </div>
      <div className={kanal === 'WHATSAPP' ? '' : 'hidden'}>
        <TemplateWaManager templates={wa.templates} tersedia={wa.tersedia} namaTes={namaTes} saklar={saklar} />
      </div>
    </>
  );
}
