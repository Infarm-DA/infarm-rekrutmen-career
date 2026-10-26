'use client';

import { useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Kartu } from '../_ui/Kartu';
import { Lencana } from '../_ui/Lencana';
import { SaklarSegmen } from '../_ui/SaklarSegmen';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN } from '../_ui/Isian';
import { PenyuntingPesan, type PenyuntingPesanRef } from '../_ui/PenyuntingPesan';
import { TeksBerformat } from '../_ui/TeksBerformat';
import {
  halanganPrescreeningWa,
  PENANDA_KIRIMAN,
  penandaUntuk,
  periksaTemplateKiriman,
  pratinjauTemplate,
  type DataKiriman,
  type SaluranKiriman,
} from '@/lib/template-kiriman';
import { suratUndanganInterview } from '@/lib/surat-interview';

/**
 * Penyunting satu template di halaman Template pesan (Tahap H3, mockup
 * TP-Prescreening / TP-Psikotes): isi → daftar periksa → kaki, lalu pratinjau
 * yang SUDAH TERISI di sebelahnya.
 *
 * Satu komponen untuk prescreening WhatsApp (per lowongan), undangan psikotes,
 * dan tidak lolos (keduanya template umum). Yang berbeda cuma sasaran dan
 * saluran yang tersedia — aturannya seluruhnya dari `template-kiriman.ts`.
 *
 * Empat hal yang jangan diubah tanpa membaca ini:
 *
 *  - **Pemeriksanya `periksaTemplateKiriman()` yang sama dengan server dan
 *    jendela kirim.** Yang ditolak mematikan Simpan; peringatan tidak.
 *  - **Pratinjau memakai `pratinjauTemplate()`** — pengisi yang sama dengan
 *    pengiriman sungguhan. Nama kandidatnya CONTOH dan ditandai begitu;
 *    `{{sow}}` dan `{{pertanyaan}}` diisi data sungguhan lowongannya.
 *  - **Penyimpanan lewat aksi `TEMPLATE` route `/api/hrd/kiriman`** — jalan
 *    tulis yang sama dengan "perbarui template …" di jendela kirim.
 *  - **Prescreening tanpa template DAN tanpa soal dipasang = lowongan tanpa
 *    prescreening** (H7b: yang memasang soal tetap memakainya, tertahan di
 *    Lolos CV sampai templatenya ada). Contoh awal
 *    baru masuk ke kotak setelah "Buat template" ditekan, dan baru berlaku
 *    setelah disimpan.
 */

export type TersimpanTampil = {
  perihal: string | null;
  isi: string;
  diubahPada: string;
  diubahOleh: string | null;
};

type Jenis = 'PRESCREENING_WA' | 'PSIKOTES' | 'PENOLAKAN' | 'UNDANGAN_INTERVIEW';

const JUDUL_JENIS: Record<Jenis, string> = {
  PRESCREENING_WA: 'Prescreening',
  PSIKOTES: 'Undangan psikotes',
  PENOLAKAN: 'Tidak lolos',
  UNDANGAN_INTERVIEW: 'Undangan interview',
};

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

export default function PenyuntingTemplate({
  jenis,
  positionId,
  sasaran,
  saluranTersedia,
  tersimpan,
  bawaan,
  contoh,
  tautanSow,
  namaTes,
  jumlahSoal,
  saklar,
  contohJadwal,
}: {
  /**
   * Pengganti saklar/lencana saluran di pojok kanan atas (26 Oktober 2026) —
   * undangan interview memasang saklar Email | WhatsApp-nya sendiri di sini,
   * karena sisi WhatsApp-nya penyunting lain (`wa_templates`).
   */
  saklar?: ReactNode;
  /**
   * Hanya undangan interview lewat EMAIL: jadwal contoh untuk pratinjau surat
   * UTUH — pembuka ini + tabel rincian + penutup (`suratUndanganInterview()`).
   */
  contohJadwal?: { mulai: string; lokasi: string | null };
  jenis: Jenis;
  /** Lowongan pemilik template — null untuk template umum. */
  positionId: string | null;
  /** "Umum" atau nama lowongannya, untuk judul. */
  sasaran: string;
  saluranTersedia: SaluranKiriman[];
  tersimpan: Partial<Record<SaluranKiriman, TersimpanTampil>>;
  /**
   * Teks yang tampil kalau belum ada baris tersimpan — naskah bawaan aplikasi
   * (psikotes, penolakan) atau contoh awal (prescreening; baru dipakai setelah
   * "Buat template").
   */
  bawaan: Partial<Record<SaluranKiriman, { perihal: string | null; isi: string }>>;
  /** Isi penanda untuk pratinjau: nama contoh, posisi, SoW & soal sungguhan. */
  contoh: DataKiriman;
  /** Hanya prescreening: tautan SoW lowongan (null = belum ada). */
  tautanSow?: string | null;
  namaTes: string[];
  /** Hanya prescreening: jumlah soal pustaka yang terbit, untuk halangan kirim. */
  jumlahSoal?: number;
}) {
  const router = useRouter();
  const [saluran, setSaluran] = useState<SaluranKiriman>(saluranTersedia[0]);
  const awal = (s: SaluranKiriman) => {
    const t = tersimpan[s] ?? bawaan[s];
    return { perihal: t?.perihal ?? '', isi: t?.isi ?? '' };
  };
  const [draf, setDraf] = useState<Partial<Record<SaluranKiriman, { perihal: string; isi: string }>>>({});
  // Prescreening yang belum punya template mulai dari keadaan kosong — contoh
  // awal baru dimuat saat "Buat template" ditekan.
  const [mulai, setMulai] = useState(jenis !== 'PRESCREENING_WA' || Boolean(tersimpan.WHATSAPP));
  const [sibuk, setSibuk] = useState(false);
  const [kabar, setKabar] = useState<{ ok: boolean; teks: string } | null>(null);
  const [tanyaHapus, setTanyaHapus] = useState(false);
  const kotak = useRef<PenyuntingPesanRef>(null);

  const isian = draf[saluran] ?? awal(saluran);
  const berubah =
    draf[saluran] !== undefined &&
    (isian.isi !== awal(saluran).isi || (saluran === 'EMAIL' && isian.perihal !== awal(saluran).perihal));
  const t = tersimpan[saluran];

  const hasil = periksaTemplateKiriman(
    { jenis, saluran, perihal: saluran === 'EMAIL' ? isian.perihal : null, isi: isian.isi },
    { namaTesTambahan: namaTes, ...(jenis === 'PRESCREENING_WA' ? { tautanSow: tautanSow ?? null } : {}) },
  );
  const halangan =
    jenis === 'PRESCREENING_WA' && mulai
      ? halanganPrescreeningWa({ isi: isian.isi, jumlahSoal: jumlahSoal ?? 0 })
      : null;
  const pratinjauPembuka = pratinjauTemplate(
    { perihal: saluran === 'EMAIL' ? isian.perihal : null, isi: isian.isi },
    contoh,
  );
  // Email undangan interview: yang ditulis HRD cuma pembukanya — pratinjau
  // menampilkan surat utuh lewat penyusun yang SAMA dengan pengirimnya.
  const surat =
    jenis === 'UNDANGAN_INTERVIEW' && saluran === 'EMAIL' && contohJadwal
      ? suratUndanganInterview({
          pembuka: { perihal: pratinjauPembuka.perihal ?? '', isi: pratinjauPembuka.teks },
          mulai: new Date(contohJadwal.mulai),
          lokasi: contohJadwal.lokasi,
          catatan: null,
          tautanForm: null,
          formSampai: null,
          perubahan: false,
        })
      : null;
  const pratinjau = surat ? { ...pratinjauPembuka, perihal: surat.perihal, teks: surat.teks } : pratinjauPembuka;

  function ubah(p: { perihal?: string; isi?: string }) {
    setKabar(null);
    setDraf((d) => ({ ...d, [saluran]: { ...isian, ...p } }));
  }

  // Disisipkan di posisi kursor penyunting, sebagai chip (26 Oktober 2026).
  function sisipkan(kunci: string) {
    kotak.current?.sisipkanPenanda(kunci);
  }

  async function simpan() {
    setSibuk(true);
    setKabar(null);
    const res = await fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'TEMPLATE',
        jenis,
        saluran,
        positionId,
        perihal: saluran === 'EMAIL' ? isian.perihal : null,
        isi: isian.isi,
      }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => null)) as { message?: string; peringatan?: string[] } | null;
    setSibuk(false);
    if (!res?.ok) {
      setKabar({ ok: false, teks: json?.message ?? 'Gagal menyimpan template.' });
      return;
    }
    setDraf((d) => {
      const salin = { ...d };
      delete salin[saluran];
      return salin;
    });
    setKabar({
      ok: true,
      teks:
        (json?.peringatan?.length ?? 0) > 0
          ? `Template tersimpan, dengan ${json!.peringatan!.length} peringatan.`
          : 'Template tersimpan. Pengiriman berikutnya memakai teks ini.',
    });
    router.refresh();
  }

  async function hapus() {
    setSibuk(true);
    setKabar(null);
    const res = await fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'HAPUS_TEMPLATE', jenis: 'PRESCREENING_WA', positionId }),
    }).catch(() => null);
    setSibuk(false);
    setTanyaHapus(false);
    if (!res?.ok) {
      setKabar({ ok: false, teks: 'Gagal menghapus template.' });
      return;
    }
    setDraf({});
    setMulai(false);
    router.refresh();
  }

  // Putaran 7: `{{tenggat}}` DITOLAK di undangan psikotes (lama berlaku tidak
  // boleh terbaca lebih panjang) — tombolnya tidak ditawarkan di sana.
  // `penandaUntuk()` tetap apa adanya supaya pesan penolakannya yang khusus
  // tetap muncul kalau penandanya diketik tangan.
  const penanda = penandaUntuk(jenis).filter((k) => !(jenis === 'PSIKOTES' && k === 'tenggat'));
  const keteranganPenanda = new Map<string, string>(PENANDA_KIRIMAN.map((p) => [p.kunci, p.keterangan]));

  return (
    <div className="grid gap-4 2xl:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
      <Kartu className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 font-judul text-judul-modal font-bold text-tinta">
            {JUDUL_JENIS[jenis]} — {sasaran}
          </h2>
          {saklar ?? (saluranTersedia.length > 1 ? (
            <SaklarSegmen
              label="Saluran"
              nilai={saluran}
              onPilih={(s) => {
                setSaluran(s);
                setKabar(null);
              }}
              pilihan={saluranTersedia.map((s) => ({ kunci: s, teks: s === 'EMAIL' ? 'Email' : 'WhatsApp' }))}
            />
          ) : (
            <Lencana nada="hijau">{saluranTersedia[0] === 'EMAIL' ? 'Email' : 'WhatsApp'}</Lencana>
          ))}
        </div>

        {!mulai ? (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-isi text-amber-900">
            <p className="font-semibold">Belum ada template — lowongan ini belum bisa dikirimi prescreening.</p>
            <p className="mt-1 max-w-baca text-meta">
              {(jumlahSoal ?? 0) > 0
                ? 'Lowongan ini memasang soal prescreening, jadi selama tidak ada template kandidat barunya tertahan di Lolos CV.'
                : 'Selama tidak ada template (dan tidak ada soal prescreening dipasang), kandidat lowongan ini melewati tahap prescreening dan langsung masuk Psikotes.'}{' '}
              &quot;Buat template&quot; mengisi kotak dengan contoh awal; template baru berlaku setelah disimpan.
            </p>
            <button
              type="button"
              onClick={() => {
                setMulai(true);
                ubah({ isi: bawaan.WHATSAPP?.isi ?? '' });
              }}
              className={kelasTombol('utama', 'sedang', 'mt-3')}
            >
              Buat template
            </button>
          </div>
        ) : (
          <>
            {!t && (
              <p className="mt-3 text-meta text-tinta-redup">
                {jenis === 'PRESCREENING_WA' ? (
                  <>Belum tersimpan — kotak berisi contoh awal.</>
                ) : jenis === 'UNDANGAN_INTERVIEW' ? (
                  // Tanpa template tersimpan email kandidat TIDAK dikirim (26 Oktober
                  // 2026) — "Atur jadwal & kirim" mematikan pilihan Email-nya.
                  <span className="block rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
                    <strong>Template email interview belum dibuat</strong> — email undangan interview ke kandidat
                    belum bisa dikirim sampai template ini disimpan. Kotak di bawah berisi contoh awal.
                  </span>
                ) : (
                  <>
                    <Lencana nada="netral">bawaan aplikasi</Lencana> Belum ada template tersimpan untuk saluran
                    ini — yang terkirim sekarang naskah bawaan di bawah.
                  </>
                )}
              </p>
            )}

            {saluran === 'EMAIL' && (
              <label className="mt-4 block">
                <span className={labelBagian}>Perihal email</span>
                <input
                  value={isian.perihal}
                  onChange={(e) => ubah({ perihal: e.target.value })}
                  className={`${KELAS_ISIAN} mt-1.5 w-full`}
                />
              </label>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span className="text-meta text-tinta-redup">Sisipkan:</span>
              {penanda.map((k) => (
                <button
                  key={k}
                  type="button"
                  title={keteranganPenanda.get(k)}
                  // Fokus tetap di penyunting, supaya chip masuk di posisi kursor.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => sisipkan(k)}
                  className="rounded-md border border-dashed border-brand-600 bg-brand-50 px-2 py-1 text-meta font-semibold text-brand-800 hover:bg-brand-100"
                >
                  {`{{${k}}}`}
                </button>
              ))}
            </div>

            <PenyuntingPesan
              ref={kotak}
              label="Isi template"
              nilai={isian.isi}
              ubah={(isi) => ubah({ isi })}
              baris={Math.min(22, Math.max(10, isian.isi.split('\n').length + 2))}
              className="mt-2"
            />

            <p className={`${labelBagian} mt-4`}>Pemeriksaan sebelum disimpan</p>
            <ul className="mt-2 space-y-1.5">
              {hasil.tolak.map((m) => (
                <li key={`x${m}`} className="flex gap-2.5 rounded-xl bg-rose-50 px-3 py-2 text-isi text-rose-800">
                  <span aria-hidden="true" className="font-bold">
                    ✗
                  </span>
                  <span>
                    {m} <strong>Tidak bisa disimpan</strong> sampai dibetulkan.
                  </span>
                </li>
              ))}
              {hasil.peringatan.map((m) => (
                <li key={`!${m}`} className="flex gap-2.5 rounded-xl bg-amber-50 px-3 py-2 text-isi text-amber-900">
                  <span aria-hidden="true" className="font-bold">
                    !
                  </span>
                  <span>{m}</span>
                </li>
              ))}
              {hasil.terpenuhi.map((m) => (
                <li key={`v${m}`} className="flex gap-2.5 px-3 py-1 text-isi text-tinta">
                  <span aria-hidden="true" className="font-bold text-brand-600">
                    ✓
                  </span>
                  <span>{m}</span>
                </li>
              ))}
            </ul>
            {halangan && (
              <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-meta text-amber-900">
                Boleh disimpan, tapi belum bisa dikirim: {halangan}
              </p>
            )}

            {kabar && (
              <p
                className={`mt-3 rounded-xl px-3 py-2 text-meta ${
                  kabar.ok ? 'bg-brand-50 text-brand-800' : 'bg-rose-50 text-rose-800'
                }`}
              >
                {kabar.teks}
              </p>
            )}

            {tanyaHapus && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-800">
                Hapus template prescreening lowongan ini? Kalau lowongan ini memasang soal prescreening,
                kandidat barunya <strong>tertahan di Lolos CV</strong> sampai template baru disimpan; kalau
                tidak, mereka <strong>melewati</strong> prescreening dan langsung masuk Psikotes.
                <div className="mt-2 flex gap-2">
                  <button type="button" onClick={() => setTanyaHapus(false)} className={kelasTombol('sekunder')}>
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={sibuk}
                    onClick={() => void hapus()}
                    className={kelasTombol('bahaya')}
                  >
                    Hapus template
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3">
              <div className="text-meta text-tinta-redup">
                <p>
                  {hasil.tolak.length > 0 && `${hasil.tolak.length} hal harus dibetulkan`}
                  {hasil.tolak.length > 0 && hasil.peringatan.length > 0 && ' · '}
                  {hasil.peringatan.length > 0 && `${hasil.peringatan.length} peringatan`}
                  {hasil.tolak.length === 0 && hasil.peringatan.length === 0 && 'Lolos pemeriksaan'}
                </p>
                <p>
                  {t
                    ? `Terakhir diubah ${t.diubahOleh ?? '(akun tidak dikenal)'} · ${fmtWaktu(t.diubahPada)} WIB`
                    : 'Belum pernah disimpan'}
                </p>
              </div>
              <div className="flex gap-2">
                {jenis === 'PRESCREENING_WA' && t && !tanyaHapus && (
                  <button type="button" onClick={() => setTanyaHapus(true)} className={kelasTombol('bahayaGaris')}>
                    Hapus template
                  </button>
                )}
                <button
                  type="button"
                  disabled={sibuk || (!berubah && !(jenis === 'PRESCREENING_WA' && !t))}
                  onClick={() => {
                    setDraf((d) => {
                      const salin = { ...d };
                      delete salin[saluran];
                      return salin;
                    });
                    if (jenis === 'PRESCREENING_WA' && !t) setMulai(false);
                  }}
                  className={kelasTombol('sekunder')}
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={sibuk || hasil.tolak.length > 0 || (!berubah && Boolean(t))}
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
        {mulai ? (
          <>
            {saluran === 'EMAIL' && pratinjau.perihal !== null && (
              <p className="mt-2 text-isi">
                <span className="text-meta text-tinta-redup">Perihal: </span>
                <strong>{pratinjau.perihal}</strong>
              </p>
            )}
            <div
              className={`mt-2 whitespace-pre-wrap px-3.5 py-3 text-isi leading-5 text-tinta ${
                saluran === 'WHATSAPP' ? 'rounded-xl rounded-bl-sm bg-brand-100' : 'rounded-xl border border-zinc-200'
              }`}
            >
              {pratinjau.teks ? <TeksBerformat teks={pratinjau.teks} /> : <span className="text-tinta-redup">—</span>}
            </div>
            {pratinjau.kosong.length > 0 && (
              <p className="mt-2 text-meta text-amber-800">
                Kosong di pratinjau: {pratinjau.kosong.map((k) => `{{${k}}}`).join(', ')}
                {pratinjau.kosong.includes('sow') && ' — lowongan ini belum punya tautan SoW'}
                {pratinjau.kosong.includes('pertanyaan') && ' — belum ada soal prescreening yang terbit'}.
              </p>
            )}
            <p className="mt-2 text-meta text-tinta-redup">
              Nama kandidatnya contoh.{' '}
              {jenis === 'PRESCREENING_WA'
                ? 'Pertanyaan diambil dari prescreening yang dipasang di lowongan; SoW dari tautan di Rincian lowongan — keduanya data sungguhan.'
                : jenis === 'UNDANGAN_INTERVIEW'
                  ? 'Yang ditulis di sini hanya pembukanya. Tabel rincian (hari & waktu, tempat, catatan), tautan formulir, dan penutup disusun otomatis — jadwalnya contoh, saat dikirim dibaca dari jadwal kandidat.'
                  : 'Tautan kandidat baru diterbitkan saat dikirim.'}
            </p>
          </>
        ) : (
          <p className="mt-2 text-meta text-tinta-redup">Belum ada template untuk dipratinjau.</p>
        )}
      </Kartu>
    </div>
  );
}
