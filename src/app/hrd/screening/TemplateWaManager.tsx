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
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN } from '../_ui/Isian';
import { Kartu } from '../_ui/Kartu';
import { Lencana } from '../_ui/Lencana';

/**
 * Pustaka template WhatsApp undangan interview (22 September 2026), dipindah
 * ke halaman Template pesan (Tahap H1) dan disusun ulang mengikuti tata letak
 * halaman itu (Tahap H3): daftar variasi → penyunting → pratinjau.
 *
 * Pratinjau memakai `isiTemplate()` yang sama dengan panel kirim, jadi yang
 * terbaca di sini persis yang nanti terkirim — hanya datanya yang contoh.
 * Pemeriksanya `periksaTemplate()` (`template-wa.ts`), yang sejak 22 Oktober
 * 2026 (K4) memeriksa isinya lewat `periksaTemplateKiriman()` — pemeriksa yang
 * sama dengan tiga jenis kiriman lain, termasuk penolakan nama asli tes.
 * Tabelnya tetap `wa_templates` (penyatuan ditunda).
 *
 * Yang ditambahkan H3: **satu variasi boleh ditandai default** (keputusan HRD
 * 24 Oktober 2026), lalu terpilih lebih dulu di panel kirim WA; dan catatan
 * siapa/kapan terakhir mengubah.
 *
 * Berangkat KOSONG: isi template ditulis HRD sendiri.
 */

// Data contoh untuk pratinjau — bukan data siapa pun. Jamnya 09.00 WIB.
const CONTOH = dataUndanganInterview({
  nama: 'Kandidat Contoh',
  posisi: 'Posisi yang dilamar',
  mulai: new Date('2026-09-28T02:00:00Z'),
  lokasi: 'Kantor Infarm',
});

const fmtWaktu = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso));

const labelBagian = 'text-label font-semibold uppercase tracking-label text-soil';

type Draf = { id: string | null; judul: string; isi: string };

export default function TemplateWaManager({
  templates,
  tersedia,
  namaTes,
}: {
  templates: TemplateWaTampil[];
  /** `TestDefinition.name` dari database — ditolak di isi template (K4). */
  namaTes: string[];
  /** false kalau tabel/kolomnya belum ada (migrasi belum dijalankan). */
  tersedia: boolean;
}) {
  const router = useRouter();
  const [draf, setDraf] = useState<Draf | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState<{ jenis: 'ok' | 'gagal'; teks: string } | null>(null);
  const [tanyaHapus, setTanyaHapus] = useState<string | null>(null);
  const kotak = useRef<HTMLTextAreaElement>(null);

  const masalah = useMemo(
    () =>
      draf
        ? periksaTemplate({ jenis: 'UNDANGAN_INTERVIEW', judul: draf.judul, isi: draf.isi }, { namaTesTambahan: namaTes })
        : [],
    [draf, namaTes],
  );
  const pratinjau = draf ? isiTemplate(draf.isi, CONTOH).teks : '';
  const sedangDisunting = draf?.id ? (templates.find((t) => t.id === draf.id) ?? null) : null;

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

  async function jadikanDefault(id: string | null) {
    setSibuk(true);
    setPesan(null);
    const res = await fetch('/api/hrd/template-wa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'BAWAAN', jenis: 'UNDANGAN_INTERVIEW', id }),
    }).catch(() => null);
    setSibuk(false);
    if (!res?.ok) {
      setPesan({ jenis: 'gagal', teks: 'Gagal mengubah template default.' });
      return;
    }
    setPesan({
      jenis: 'ok',
      teks: id
        ? 'Template default diganti — panel kirim WA interview langsung memilihnya.'
        : 'Default dilepas — panel kirim kembali meminta HRD memilih template dulu.',
    });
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
      <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-isi text-amber-900">
        Tempat penyimpanan template belum dipasang di database. Hubungi pengelola aplikasi untuk menjalankan
        pembaruan database (<code>npm run db:deploy</code> — migrasi <code>20261024120000_template_pesan</code>).
      </p>
    );
  }

  const penuh = templates.length >= BATAS_JUMLAH_TEMPLATE;

  return (
    <div className="grid gap-4 xl:grid-cols-[260px_minmax(0,1fr)]">
      <Kartu className="h-fit p-3">
        <div className="flex items-center justify-between gap-2 px-1 pb-2">
          <p className={labelBagian}>Variasi WhatsApp</p>
          <button
            type="button"
            disabled={penuh || sibuk}
            onClick={() => {
              setPesan(null);
              setDraf({ id: null, judul: '', isi: '' });
            }}
            className={kelasTombol('utama')}
          >
            + Tambah
          </button>
        </div>

        {templates.length === 0 ? (
          <p className="px-1 text-meta text-tinta-redup">Belum ada template.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {templates.map((t, i) => (
              <li
                key={t.id}
                className={`rounded-[10px] border px-3 py-2.5 ${
                  draf?.id === t.id ? 'border-brand-600 bg-brand-50' : 'border-zinc-200 bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setPesan(null);
                    setTanyaHapus(null);
                    setDraf({ id: t.id, judul: t.judul, isi: t.isi });
                  }}
                  className="block w-full text-left"
                >
                  <span className="flex items-center justify-between gap-2">
                    <strong className="text-isi text-tinta">
                      {i + 1}. {t.judul}
                    </strong>
                    {t.bawaan && <Lencana nada="hijau">default</Lencana>}
                  </span>
                  <span className="mt-0.5 line-clamp-2 whitespace-pre-line text-meta text-tinta-redup">{t.isi}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 px-1 text-meta text-tinta-redup">
          Beberapa variasi yang bunyinya berbeda-beda bisa diganti-ganti saat mengirim — pesan yang persis sama ke
          banyak nomor lebih mudah ditandai WhatsApp sebagai pesan massal. Variasi default terpilih lebih dulu di
          panel kirim.
        </p>
        {penuh && (
          <p className="mt-2 px-1 text-meta text-tinta-redup">
            Sudah {BATAS_JUMLAH_TEMPLATE} template — batas paling banyak.
          </p>
        )}
      </Kartu>

      <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
        <Kartu className="p-5">
          {!draf ? (
            <>
              <p className="text-isi text-tinta-redup">
                Pilih salah satu variasi di kiri, atau &quot;+ Tambah&quot; untuk membuat yang baru.
              </p>
              {pesan && <KabarSimpan pesan={pesan} />}
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="m-0 font-judul text-judul-modal font-bold text-tinta">
                  Undangan interview — {draf.id ? draf.judul || 'tanpa judul' : 'variasi baru'}
                </h2>
                <Lencana nada="hijau">WhatsApp</Lencana>
              </div>
              <label className="mt-4 block">
                <span className={labelBagian}>Judul (hanya dibaca HRD)</span>
                <input
                  value={draf.judul}
                  onChange={(e) => setDraf({ ...draf, judul: e.target.value })}
                  placeholder="mis. Formal, Singkat, Ramah"
                  className={`${KELAS_ISIAN} mt-1.5 w-full`}
                />
              </label>

              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                <span className="text-meta text-tinta-redup">Sisipkan:</span>
                {PENANDA_TEMPLATE.map((p) => (
                  <button
                    key={p.kunci}
                    type="button"
                    title={p.keterangan}
                    onClick={() => sisipkan(p.kunci)}
                    className="rounded-md border border-dashed border-brand-600 bg-brand-50 px-2 py-1 text-meta font-semibold text-brand-800 hover:bg-brand-100"
                  >
                    {`{{${p.kunci}}}`}
                  </button>
                ))}
              </div>

              <textarea
                ref={kotak}
                aria-label="Isi template"
                value={draf.isi}
                onChange={(e) => setDraf({ ...draf, isi: e.target.value })}
                rows={12}
                spellCheck={false}
                className={`${KELAS_ISIAN} mt-2 w-full font-mono`}
                placeholder={'Halo {{nama}}, …\n\nWajib memuat {{tanggal}} dan {{jam}}.'}
              />

              {masalah.length > 0 && (
                <ul className="mt-2 space-y-1.5">
                  {masalah.map((m) => (
                    <li key={m} className="flex gap-2.5 rounded-xl bg-rose-50 px-3 py-2 text-isi text-rose-800">
                      <span aria-hidden="true" className="font-bold">
                        ✗
                      </span>
                      <span>{m}</span>
                    </li>
                  ))}
                </ul>
              )}

              {pesan && <KabarSimpan pesan={pesan} />}

              {draf.id && tanyaHapus === draf.id && (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-800">
                  Hapus template &quot;{draf.judul}&quot;? Tidak bisa dibatalkan.
                  <div className="mt-2 flex gap-2">
                    <button type="button" onClick={() => setTanyaHapus(null)} className={kelasTombol('sekunder')}>
                      Batal
                    </button>
                    <button
                      type="button"
                      disabled={sibuk}
                      onClick={() => void hapus(draf.id!)}
                      className={kelasTombol('bahaya')}
                    >
                      Hapus sekarang
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3">
                <p className="text-meta text-tinta-redup">
                  {sedangDisunting
                    ? `Terakhir diubah ${sedangDisunting.diubahOleh ?? '(akun tidak dikenal)'} · ${fmtWaktu(sedangDisunting.updatedAt)} WIB`
                    : 'Belum pernah disimpan'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {sedangDisunting && (
                    <>
                      <button
                        type="button"
                        disabled={sibuk}
                        onClick={() => void jadikanDefault(sedangDisunting.bawaan ? null : sedangDisunting.id)}
                        className={kelasTombol('sekunder')}
                      >
                        {sedangDisunting.bawaan ? 'Lepas default' : 'Jadikan default'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTanyaHapus(sedangDisunting.id)}
                        className={kelasTombol('bahayaGaris')}
                      >
                        Hapus
                      </button>
                    </>
                  )}
                  <button type="button" onClick={() => setDraf(null)} className={kelasTombol('sekunder')}>
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={sibuk || masalah.length > 0}
                    onClick={() => void simpan()}
                    className={kelasTombol('utama')}
                  >
                    {sibuk ? 'Menyimpan…' : 'Simpan template'}
                  </button>
                </div>
              </div>
            </>
          )}
        </Kartu>

        <Kartu className="h-fit p-5 2xl:sticky 2xl:top-20">
          <p className={labelBagian}>Pratinjau · kandidat contoh</p>
          <div className="mt-2 whitespace-pre-wrap rounded-xl rounded-bl-sm bg-brand-100 px-3.5 py-3 text-isi leading-5 text-tinta">
            {pratinjau || <span className="text-tinta-redup">—</span>}
          </div>
          <p className="mt-2 text-meta text-tinta-redup">
            Nama, posisi, dan jadwalnya contoh. Saat dikirim, jadwal dibaca dari sesi kandidat.
          </p>
        </Kartu>
      </div>
    </div>
  );
}

function KabarSimpan({ pesan }: { pesan: { jenis: 'ok' | 'gagal'; teks: string } }) {
  return (
    <p
      className={`mt-3 rounded-xl px-3 py-2 text-meta ${
        pesan.jenis === 'ok' ? 'bg-brand-50 text-brand-800' : 'bg-rose-50 text-rose-800'
      }`}
    >
      {pesan.teks}
    </p>
  );
}
