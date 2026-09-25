'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { bacaNomor, tautanWa } from '@/lib/whatsapp';
import { dataUndanganInterview, isiTemplate } from '@/lib/template-wa';

/**
 * Kirim undangan interview ke kandidat lewat WhatsApp (22 September 2026).
 *
 * Aplikasi TIDAK mengirim apa pun: yang disiapkan cuma nomor dan pesannya,
 * lalu tombol terakhir membuka WhatsApp milik HRD. Yang menekan kirim manusia.
 *
 * Tiga hal yang jangan diubah tanpa membaca ini:
 *
 * - **Tidak ada template yang terpilih lebih dulu** — keputusan HRD. Tombol
 *   WhatsApp mati sampai satu template dipilih.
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
};

type Template = { id: string; judul: string; isi: string };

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
      setTemplates(b?.ok ? (db?.templates ?? []) : []);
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
  const bisa = Boolean(template && baca?.ok && teks.trim());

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

  if (galat) return <p className="rounded bg-red-50 p-3 text-sm text-red-800">{galat}</p>;
  if (!data || templates === null) return <p className="text-sm text-slate-500">Memuat…</p>;

  return (
    <div className="space-y-3">
      <p className="rounded bg-slate-50 p-2.5 text-xs text-slate-600">
        Aplikasi tidak mengirim WhatsApp. Tombol di bawah membuka WhatsApp Anda dengan pesan yang
        sudah terisi — <strong>Anda sendiri yang menekan kirim</strong>, dan terkirim-tidaknya pesan
        itu tidak tercatat di aplikasi.
      </p>

      <label className="block text-xs font-medium text-slate-700">
        Nomor WhatsApp kandidat
        <input
          value={nomor}
          onChange={(e) => {
            setNomor(e.target.value);
            setDibuka(false);
          }}
          placeholder="08…"
          className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
        />
        {baca === null ? (
          <span className="mt-1 block text-xs text-amber-700">Nomor belum ada — isi dulu.</span>
        ) : baca.ok ? (
          <span className="mt-1 block text-xs text-brand-700">
            Terbaca sebagai <strong>{baca.tampil}</strong>.
          </span>
        ) : (
          <span className="mt-1 block text-xs text-amber-700">{baca.alasan}</span>
        )}
      </label>

      {templates.length === 0 ? (
        <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          Belum ada template WhatsApp undangan interview. Susun dulu di{' '}
          <Link href="/hrd/screening" className="font-semibold underline">
            Dokumen &amp; Form → Template WhatsApp
          </Link>
          .
        </p>
      ) : (
        <>
          <label className="block text-xs font-medium text-slate-700">
            Pilih template
            <select
              value={pilihan}
              onChange={(e) => pilih(e.target.value)}
              className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">— pilih template —</option>
              {templates.map((t, i) => (
                <option key={t.id} value={t.id}>
                  {i + 1}. {t.judul}
                </option>
              ))}
            </select>
          </label>

          {template && (
            <>
              <p className="text-xs font-medium text-slate-700">Pesan yang akan dikirim</p>
              <div className="whitespace-pre-wrap rounded border border-brand-300 bg-brand-50 px-3 py-2 text-sm text-slate-800">
                {teks}
              </div>
              <p className="text-xs text-slate-500">
                Bunyinya mengikuti template. Untuk mengubahnya, sunting templatenya di{' '}
                <Link href="/hrd/screening" className="font-semibold underline">
                  Dokumen &amp; Form → Template WhatsApp
                </Link>{' '}
                — supaya bunyi yang dipakai tercatat dan bisa diganti-ganti untuk semua kandidat.
              </p>
              {kosong.length > 0 && (
                <p className="rounded bg-amber-50 p-2.5 text-xs text-amber-900">
                  Data berikut kosong, jadi bagiannya di pesan ikut kosong:{' '}
                  <strong>{kosong.map((k) => `{{${k}}}`).join(', ')}</strong>. Lengkapi jadwalnya
                  atau pilih template lain.
                </p>
              )}
            </>
          )}
        </>
      )}

      <div className="text-right">
        {bisa && baca?.ok ? (
          <a
            href={tautanWa(baca.e164, teks)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={catat}
            className="inline-block rounded bg-brand-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Buka WhatsApp
          </a>
        ) : (
          <span className="inline-block cursor-not-allowed rounded bg-slate-200 px-4 py-2 text-sm font-semibold text-slate-500">
            Buka WhatsApp
          </span>
        )}
        {dibuka && (
          <p className="mt-2 text-xs text-slate-500">
            WhatsApp dibuka. Pastikan Anda menekan kirim di sana.
          </p>
        )}
      </div>
    </div>
  );
}
