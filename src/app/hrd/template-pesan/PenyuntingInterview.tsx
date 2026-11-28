'use client';

import { useState } from 'react';
import { PESAN_KONEKSI_PUTUS } from '@/lib/galat-klien';
import { SaklarSegmen } from '../_ui/SaklarSegmen';
import PenyuntingTemplate, { type PenyimpanVersi, type TersimpanTampil, type VersiTampil } from './PenyuntingTemplate';
import { KartuUmum } from './KartuUmum';
import type { TemplateWaTampil } from '@/lib/template-wa-store';
import { BATAS_JUMLAH_TEMPLATE } from '@/lib/template-wa';
import type { DataKiriman } from '@/lib/template-kiriman';

/**
 * Template pesan → Undangan interview, disamakan dengan Undangan psikotes:
 * saklar Email | WhatsApp di pojok kanan atas kartu penyunting, kartu "Umum ·
 * dipakai semua lowongan" di kiri, pratinjau di kanan.
 *
 * | Saluran | Penyunting | Tabel |
 * |---|---|---|
 * | Email | `PenyuntingTemplate` — perihal + pembuka | `template_kiriman` |
 * | WhatsApp | `PenyuntingTemplate` berversi (27 Oktober 2026) | `wa_templates` |
 *
 * Sisi WhatsApp DULU penyunting sendiri (`TemplateWaManager`, daftar variasi di
 * kiri). Sejak 27 Oktober 2026 (permintaan user: "seperti psikotes, lebih mudah
 * dipahami") ia memakai penyunting berversi yang sama dengan psikotes — deret
 * versi A, B, C di atas kotak isi. Tabelnya TETAP `wa_templates` (penyatuan
 * ditunda); yang disatukan cuma tampilannya, lewat `PenyimpanVersi` yang
 * memanggil `/api/hrd/template-wa`.
 *
 * `wa_templates.judul` wajib di sana, sedangkan judul versi di sini opsional:
 * versi tanpa judul disimpan berjudul "Versi B", dan judul semacam itu dibaca
 * kembali sebagai "tanpa judul". Hurufnya mengikuti URUTAN variasi (bukan nomor
 * tersimpan), jadi bisa bergeser kalau variasi di depannya dihapus — riwayat
 * kiriman menyalin judulnya, bukan hurufnya.
 *
 * KEDUA saluran tetap terpasang, hanya disembunyikan — berpindah saklar tidak
 * membuang draf yang sedang diketik di sisi lain. (Disembunyikan lewat kelas
 * `hidden`, bukan atribut: atribut `hidden` kalah oleh kelas `grid` Tailwind.)
 */

const JUDUL_OTOMATIS = /^Versi [A-Z]$/;

async function minta(url: string, init: RequestInit) {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init }).catch(() => null);
  const json = (await res?.json().catch(() => null)) as { message?: string; id?: string } | null;
  return { ok: Boolean(res?.ok), message: json?.message ?? (res ? undefined : PESAN_KONEKSI_PUTUS), id: json?.id };
}

const PENYIMPAN_WA: PenyimpanVersi = {
  batas: BATAS_JUMLAH_TEMPLATE,
  simpan: ({ templateId, isi, judul, huruf }) => {
    const body = JSON.stringify({ jenis: 'UNDANGAN_INTERVIEW', judul: judul ?? `Versi ${huruf}`, isi });
    return templateId
      ? minta(`/api/hrd/template-wa/${templateId}`, { method: 'PATCH', body })
      : minta('/api/hrd/template-wa', { method: 'POST', body });
  },
  aturAktif: (id, aktif) => minta('/api/hrd/template-wa', { method: 'POST', body: JSON.stringify({ action: 'AKTIF', id, aktif }) }),
  hapus: (id) => minta(`/api/hrd/template-wa/${id}`, { method: 'DELETE' }),
};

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
  const versiWa: VersiTampil[] = wa.templates.map((t, i) => ({
    id: t.id,
    varian: i + 1,
    judul: JUDUL_OTOMATIS.test(t.judul.trim()) ? null : t.judul,
    aktif: t.aktif,
    perihal: null,
    isi: t.isi,
    diubahPada: t.updatedAt,
    diubahOleh: t.diubahOleh,
  }));

  return (
    <>
      <div className={kanal === 'EMAIL' ? 'grid items-start gap-4 xl:grid-cols-[250px_minmax(0,1fr)]' : 'hidden'}>
        <KartuUmum
          judul="Template undangan interview"
          dipakai="dipakai semua lowongan"
          keterangan="Satu email untuk semua kandidat. Rincian jadwal dan link formulir disisipkan otomatis di tempat {{rincian}}."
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
      <div className={kanal === 'WHATSAPP' ? 'grid items-start gap-4 xl:grid-cols-[250px_minmax(0,1fr)]' : 'hidden'}>
        <KartuUmum
          judul="Template undangan interview"
          dipakai="dipakai semua lowongan"
          keterangan="Nama, posisi, dan jadwal sudah berbeda per kandidat lewat penanda. Beberapa versi WhatsApp dirotasi otomatis saat mengirim."
        />
        {wa.tersedia ? (
          <PenyuntingTemplate
            jenis="UNDANGAN_INTERVIEW"
            positionId={null}
            sasaran="Umum"
            saluranTersedia={['WHATSAPP']}
            tersimpan={{}}
            versiWa={versiWa}
            penyimpan={PENYIMPAN_WA}
            bawaan={{ WHATSAPP: { perihal: null, isi: '' } }}
            contoh={email.contoh}
            namaTes={namaTes}
            saklar={saklar}
          />
        ) : (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-isi text-amber-900">
            Tempat penyimpanan template WhatsApp belum dipasang di database. Hubungi pengelola aplikasi untuk
            menjalankan pembaruan database (<code>npm run db:deploy</code>).
          </p>
        )}
      </div>
    </>
  );
}
