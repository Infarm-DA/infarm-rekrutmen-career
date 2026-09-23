'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  BATAS_JUMLAH_TEMPLATE,
  PENANDA_TEMPLATE,
  dataUndanganInterview,
  isiTemplate,
  periksaTemplate,
} from '@/lib/template-wa';
import type { TemplateWaTampil } from '@/lib/template-wa-store';

/**
 * Pustaka template WhatsApp undangan interview (22 September 2026).
 *
 * Kiri: daftar template. Kanan: penyunting + pratinjau berisi data CONTOH.
 * Pratinjau memakai `isiTemplate()` yang sama dengan panel kirim, jadi yang
 * terbaca di sini persis yang nanti terkirim — hanya datanya yang contoh.
 *
 * Berangkat KOSONG: isi template ditulis HRD sendiri.
 */

// Data contoh untuk pratinjau — bukan data siapa pun. Jamnya 09.00 WIB.
const CONTOH = dataUndanganInterview({
  nama: 'Nama Kandidat',
  posisi: 'Internship Data Analyst',
  mulai: new Date('2026-09-28T02:00:00Z'),
  menit: 60,
  lokasi: 'Kantor Infarm',
  pewawancara: 'Nama Pewawancara',
});

type Draf = { id: string | null; judul: string; isi: string };

export default function TemplateWaManager({
  templates,
  tersedia,
}: {
  templates: TemplateWaTampil[];
  /** false kalau tabelnya belum ada (migrasi belum dijalankan). */
  tersedia: boolean;
}) {
  const router = useRouter();
  const [draf, setDraf] = useState<Draf | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<{ jenis: 'ok' | 'gagal'; teks: string } | null>(null);
  const [tanyaHapus, setTanyaHapus] = useState<string | null>(null);
  const kotak = useRef<HTMLTextAreaElement>(null);

  const masalah = useMemo(
    () => (draf ? periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: draf.judul, isi: draf.isi }) : []),
    [draf],
  );
  const pratinjau = draf ? isiTemplate(draf.isi, CONTOH).teks : '';

  function sisipkan(kunci: string) {
    if (!draf) return;
    const el = kotak.current;
    const tanda = `{{${kunci}}}`;
    const awal = el?.selectionStart ?? draf.isi.length;
    const akhir = el?.selectionEnd ?? draf.isi.length;
    const isi = draf.isi.slice(0, awal) + tanda + draf.isi.slice(akhir);
    setDraf({ ...draf, isi });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(awal + tanda.length, awal + tanda.length);
    });
  }

  async function simpan() {
    if (!draf || masalah.length > 0) return;
    setSibuk(true);
    setPesan(null);
    const res = await fetch(draf.id ? `/api/hrd/template-wa/${draf.id}` : '/api/hrd/template-wa', {
      method: draf.id ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jenis: 'UNDANGAN_INTERVIEW', judul: draf.judul, isi: draf.isi }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => null)) as { message?: string } | null;
    setSibuk(false);
    if (!res?.ok) {
      setPesan({ jenis: 'gagal', teks: data?.message ?? 'Gagal menyimpan template.' });
      return;
    }
    setPesan({ jenis: 'ok', teks: `Template "${draf.judul.trim()}" tersimpan.` });
    setDraf(null);
    router.refresh();
  }

  async function hapus(id: string) {
    setSibuk(true);
    setPesan(null);
    const res = await fetch(`/api/hrd/template-wa/${id}`, { method: 'DELETE' }).catch(() => null);
    setSibuk(false);
    setTanyaHapus(null);
    if (!res?.ok) {
      setPesan({ jenis: 'gagal', teks: 'Gagal menghapus template.' });
      return;
    }
    if (draf?.id === id) setDraf(null);
    setPesan({ jenis: 'ok', teks: 'Template dihapus.' });
    router.refresh();
  }

  if (!tersedia) {
    return (
      <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        Tempat penyimpanan template belum dipasang di database. Hubungi pengelola aplikasi untuk
        menjalankan pembaruan database (migrasi <code>20260922120000_template_wa</code>).
      </p>
    );
  }

  const penuh = templates.length >= BATAS_JUMLAH_TEMPLATE;

  return (
    <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Undangan interview</h2>
            <p className="text-xs text-slate-500">
              Dipilih HRD setiap kali mengirim WhatsApp ke kandidat.
            </p>
          </div>
          <button
            type="button"
            disabled={penuh || sibuk}
            onClick={() => {
              setPesan(null);
              setDraf({ id: null, judul: '', isi: '' });
            }}
            className="rounded bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            + Tambah template
          </button>
        </div>

        <p className="mt-3 rounded bg-slate-50 p-2.5 text-xs text-slate-600">
          Buat beberapa template yang bunyinya berbeda-beda (HRD merencanakan lima) dan ganti-ganti
          saat mengirim. Pesan yang bunyinya persis sama ke banyak nomor lebih mudah ditandai
          WhatsApp sebagai pesan massal.
        </p>

        {templates.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">Belum ada template.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {templates.map((t, i) => (
              <li
                key={t.id}
                className={`rounded-lg border p-3 ${
                  draf?.id === t.id ? 'border-brand-500 bg-brand-50' : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">
                      {i + 1}. {t.judul}
                    </p>
                    <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-xs text-slate-500">
                      {t.isi}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPesan(null);
                        setDraf({ id: t.id, judul: t.judul, isi: t.isi });
                      }}
                      className="rounded border border-slate-300 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() => setTanyaHapus(t.id)}
                      className="rounded border border-red-200 px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
                {tanyaHapus === t.id && (
                  <div className="mt-2 rounded bg-red-50 p-2 text-xs text-red-800">
                    Hapus template &quot;{t.judul}&quot;? Tidak bisa dibatalkan.
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setTanyaHapus(null)}
                        className="underline"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={sibuk}
                        onClick={() => void hapus(t.id)}
                        className="rounded bg-red-600 px-2 py-1 font-semibold text-white disabled:opacity-50"
                      >
                        Hapus sekarang
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {penuh && (
          <p className="mt-3 text-xs text-slate-500">
            Sudah {BATAS_JUMLAH_TEMPLATE} template — batas paling banyak.
          </p>
        )}
        {pesan && (
          <p
            className={`mt-3 rounded p-2.5 text-xs ${
              pesan.jenis === 'ok' ? 'bg-brand-50 text-brand-800' : 'bg-red-50 text-red-800'
            }`}
          >
            {pesan.teks}
          </p>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4">
        {!draf ? (
          <p className="text-sm text-slate-500">
            Pilih &quot;Ubah&quot; pada salah satu template, atau &quot;+ Tambah template&quot;.
          </p>
        ) : (
          <>
            <h2 className="text-sm font-semibold text-slate-900">
              {draf.id ? 'Ubah template' : 'Template baru'}
            </h2>
            <label className="mt-3 block text-xs font-medium text-slate-700">
              Judul (hanya dibaca HRD)
              <input
                value={draf.judul}
                onChange={(e) => setDraf({ ...draf, judul: e.target.value })}
                placeholder="mis. Formal, Singkat, Ramah"
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <p className="mt-3 text-xs font-medium text-slate-700">
              Sisipkan data otomatis (klik untuk menaruhnya di posisi kursor):
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              {PENANDA_TEMPLATE.map((p) => (
                <button
                  key={p.kunci}
                  type="button"
                  title={p.keterangan}
                  onClick={() => sisipkan(p.kunci)}
                  className="rounded bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-700 hover:bg-slate-200"
                >
                  {`{{${p.kunci}}}`}
                </button>
              ))}
            </div>

            <label className="mt-3 block text-xs font-medium text-slate-700">
              Isi pesan
              <textarea
                ref={kotak}
                value={draf.isi}
                onChange={(e) => setDraf({ ...draf, isi: e.target.value })}
                rows={10}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
                placeholder={'Halo {{nama}}, …\n\nWajib memuat {{tanggal}} dan {{jam}}.'}
              />
            </label>

            {masalah.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 rounded bg-amber-50 p-2.5 pl-6 text-xs text-amber-900">
                {masalah.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}

            <p className="mt-4 text-xs font-medium text-slate-700">
              Pratinjau (dengan data contoh)
            </p>
            <div className="mt-1 whitespace-pre-wrap rounded-lg bg-brand-50 p-3 ring-1 ring-brand-300 text-sm text-slate-800">
              {pratinjau || <span className="text-slate-400">—</span>}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDraf(null)}
                className="rounded px-3 py-2 text-sm text-slate-600 underline"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={sibuk || masalah.length > 0}
                onClick={() => void simpan()}
                className="rounded bg-brand-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {sibuk ? 'Menyimpan…' : 'Simpan template'}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
