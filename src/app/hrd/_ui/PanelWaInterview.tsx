'use client';

import Link from 'next/link';
import { kelasTombol } from './Tombol';
import { useEffect, useMemo, useState } from 'react';
import { bacaNomor, tautanWa } from '@/lib/whatsapp';
import { dataUndanganInterview, isiTemplate, periksaTemplate } from '@/lib/template-wa';
import { KELAS_ISIAN } from './Isian';
import { Pilihan } from './Pilihan';
import { TeksBerformat } from './TeksBerformat';

/**
 * Kirim undangan interview ke kandidat lewat WhatsApp (22 September 2026).
 *
 * Aplikasi TIDAK mengirim apa pun: yang disiapkan cuma nomor dan pesannya,
 * lalu tombol terakhir membuka WhatsApp milik HRD. Yang menekan kirim manusia.
 *
 * Tiga hal yang jangan diubah tanpa membaca ini:
 *
 * - **Variasi DEFAULT terpilih lebih dulu** (Tahap H3, keputusan HRD
 *   24 Oktober 2026 — membatalkan "tidak ada template yang terpilih lebih
 *   dulu" dari 22 September). Default ditandai di halaman Template pesan →
 *   Undangan interview; HRD tetap bisa memilih variasi lain di sini. Kalau
 *   tidak ada yang ditandai, perilakunya seperti dulu: tombol WhatsApp mati
 *   sampai satu template dipilih.
 * - **Pratinjaunya TIDAK bisa disunting di sini** (23 September 2026, keputusan
 *   HRD). Yang berangkat persis isi template yang dipilih. Bunyi pesan memang
 *   perlu berganti-ganti supaya nomor WhatsApp tidak diblokir, tapi tempat
 *   mengubahnya di **pustaka template** — suntingan sekali pakai di sini tidak
 *   tersimpan di mana pun, jadi besok pesannya kembali seperti semula dan tidak
 *   ada yang bisa membaca bunyi mana yang sudah pernah dipakai.
 * - **Jadwalnya dibaca dari server** (`GET …/wa-interview`), bukan dari isian
 *   layar sebelumnya. Pesan yang menyebut jam berbeda dari yang tersimpan
 *   membuat kandidat datang di jam yang salah.
 * - **Tombolnya tautan sungguhan** (`<a target="_blank">`), bukan
 *   `window.open()` — pemblokir jendela sembulan menghentikan yang kedua tanpa
 *   pemberitahuan. Membukanya dicatat di `review_logs` sebagai "dibuka",
 *   bukan "terkirim".
 */

type DataWa = {
  nama: string | null;
  telepon: string | null;
  posisi: string | null;
  mulai: string;
  menit: number;
  lokasi: string | null;
  pewawancara: string | null;
  namaTes?: string[];
};

type Template = { id: string; judul: string; isi: string; bawaan?: boolean };

export default function PanelWaInterview({ sessionId }: { sessionId: string }) {
  const [data, setData] = useState<DataWa | null>(null);
  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [pilihan, setPilihan] = useState<string>('');
  const [nomor, setNomor] = useState('');
  const [dibuka, setDibuka] = useState(false);

  useEffect(() => {
    let batal = false;
    void (async () => {
      const [a, b] = await Promise.all([
        fetch(`/api/hrd/sessions/${sessionId}/wa-interview`).catch(() => null),
        fetch('/api/hrd/template-wa?jenis=UNDANGAN_INTERVIEW').catch(() => null),
      ]);
      if (batal) return;
      const da = (await a?.json().catch(() => null)) as (DataWa & { message?: string }) | null;
      if (!a?.ok || !da) {
        setGalat(da?.message ?? 'Jadwal interviewnya gagal dibaca.');
        return;
      }
      setData(da);
      setNomor(da.telepon ?? '');
      const db = (await b?.json().catch(() => null)) as { templates?: Template[] } | null;
      const daftar = b?.ok ? (db?.templates ?? []) : [];
      setTemplates(daftar);
      setPilihan(daftar.find((t) => t.bawaan)?.id ?? '');
    })();
    return () => {
      batal = true;
    };
  }, [sessionId]);

  const isian = useMemo(
    () =>
      data
        ? dataUndanganInterview({
            nama: data.nama,
            posisi: data.posisi,
            mulai: new Date(data.mulai),
            lokasi: data.lokasi,
          })
        : null,
    [data],
  );

  const template = templates?.find((t) => t.id === pilihan) ?? null;
  const hasilIsi = template && isian ? isiTemplate(template.isi, isian) : null;
  const teks = hasilIsi?.teks ?? '';
  const kosong = hasilIsi?.kosong ?? [];
  const baca = nomor.trim() ? bacaNomor(nomor) : null;
  // Template lama yang tersimpan sebelum K4 bisa memuat nama asli tes —
  // pemeriksa yang SAMA dengan saat menyimpan menahannya di sini.
  const masalahTemplate = template
    ? periksaTemplate(
        { jenis: 'UNDANGAN_INTERVIEW', judul: template.judul, isi: template.isi },
        { namaTesTambahan: data?.namaTes },
      )
    : [];
  const bisa = Boolean(template && baca?.ok && teks.trim() && masalahTemplate.length === 0);

  function pilih(id: string) {
    setPilihan(id);
    setDibuka(false);
  }

  function catat() {
    if (!template || !baca?.ok) return;
    setDibuka(true);
    // Dicatat tanpa ditunggu: WhatsApp-nya sudah terbuka di tab lain, dan
    // catatan yang gagal tidak boleh menghalangi pesan yang sedang dikirim.
    void fetch(`/api/hrd/sessions/${sessionId}/wa-interview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ templateJudul: template.judul, nomor: baca.tampil }),
    }).catch(() => null);
  }

  if (galat) return <p className="rounded-lg bg-rose-50 p-3 text-isi text-rose-800">{galat}</p>;
  if (!data || templates === null) return <p className="text-isi text-tinta-redup">Memuat…</p>;

  return (
    <div className="space-y-3">
      <p className="rounded-lg bg-zinc-50 p-2.5 text-meta text-zinc-600">
        Aplikasi tidak mengirim WhatsApp. Tombol di bawah membuka WhatsApp Anda dengan pesan yang
        sudah terisi — <strong>Anda sendiri yang menekan kirim</strong>, dan terkirim-tidaknya pesan
        itu tidak tercatat di aplikasi.
      </p>

      <label className="block text-meta font-medium text-zinc-700">
        Nomor WhatsApp kandidat
        <input
          value={nomor}
          onChange={(e) => {
            setNomor(e.target.value);
            setDibuka(false);
          }}
          placeholder="08…"
          className={`${KELAS_ISIAN} mt-1 w-full`}
        />
        {baca === null ? (
          <span className="mt-1 block text-meta text-amber-700">Nomor belum ada — isi dulu.</span>
        ) : baca.ok ? (
          <span className="mt-1 block text-meta text-brand-800">
            Terbaca sebagai <strong>{baca.tampil}</strong>.
          </span>
        ) : (
          <span className="mt-1 block text-meta text-amber-700">{baca.alasan}</span>
        )}
      </label>

      {templates.length === 0 ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
          Belum ada template WhatsApp undangan interview. Susun dulu di{' '}
          <Link href="/hrd/template-pesan?tab=interview" className="font-semibold underline">
            Template pesan → Undangan interview
          </Link>
          .
        </p>
      ) : (
        <>
          <label className="block text-meta font-medium text-zinc-700">
            Pilih template
            <Pilihan
              value={pilihan}
              onChange={(e) => pilih(e.target.value)}
              className={`${KELAS_ISIAN} mt-1 w-full`}
            >
              <option value="">— pilih template —</option>
              {templates.map((t, i) => (
                <option key={t.id} value={t.id}>
                  {i + 1}. {t.judul}
                  {t.bawaan ? ' (default)' : ''}
                </option>
              ))}
            </Pilihan>
          </label>

          {template && (
            <>
              <p className="text-meta font-medium text-zinc-700">Pesan yang akan dikirim</p>
              <div className="whitespace-pre-wrap rounded-lg border border-brand-200 bg-brand-25 px-3 py-2 text-isi text-tinta">
                <TeksBerformat teks={teks} />
              </div>
              <p className="text-meta text-tinta-redup">
                Bunyinya mengikuti template. Untuk mengubahnya, sunting templatenya di{' '}
                <Link href="/hrd/template-pesan?tab=interview" className="font-semibold underline">
                  Template pesan → Undangan interview
                </Link>{' '}
                — supaya bunyi yang dipakai tercatat dan bisa diganti-ganti untuk semua kandidat.
              </p>
              {kosong.length > 0 && (
                <p className="rounded-lg bg-amber-50 p-2.5 text-meta text-amber-900">
                  Data berikut kosong, jadi bagiannya di pesan ikut kosong:{' '}
                  <strong>{kosong.map((k) => `{{${k}}}`).join(', ')}</strong>. Lengkapi jadwalnya
                  atau pilih template lain.
                </p>
              )}
            </>
          )}
        </>
      )}

      {masalahTemplate.length > 0 && (
        <p className="rounded-lg bg-rose-50 p-2.5 text-meta text-rose-800">
          Template ini belum bisa dipakai: {masalahTemplate.join(' ')} Betulkan di{' '}
          <Link href="/hrd/template-pesan?tab=interview" className="font-semibold underline">
            Template pesan
          </Link>
          .
        </p>
      )}

      <div className="text-right">
        {bisa && baca?.ok ? (
          <a
            href={tautanWa(baca.e164, teks)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={catat}
            className={kelasTombol('utama', 'sedang')}
          >
            Buka WhatsApp
          </a>
        ) : (
          <span aria-disabled className={kelasTombol('utama', 'sedang', 'cursor-not-allowed opacity-45')}>
            Buka WhatsApp
          </span>
        )}
        {dibuka && (
          <p className="mt-2 text-meta text-tinta-redup">
            WhatsApp dibuka. Pastikan Anda menekan kirim di sana.
          </p>
        )}
      </div>
    </div>
  );
}
