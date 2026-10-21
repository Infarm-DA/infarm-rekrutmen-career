'use client';

import { useEffect, useMemo, useState } from 'react';
import Modal from './Modal';
import KonfirmasiKirim from './KonfirmasiKirim';
import { SaklarSegmen } from './SaklarSegmen';
import { Lencana } from './Lencana';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';
import { KotakPeringatan } from './KotakPeringatan';
import { IconGembok } from './Icons';
import { useTahanKeluar } from './useTahanKeluar';
import { tautanWa } from '@/lib/whatsapp';
import {
  barisTerkunci,
  BATAS_EMAIL_SEKALI,
  cakupanTemplate,
  halanganPrescreeningWa,
  memakaiPertanyaan,
  pesanBatasEmail,
  periksaTemplateKiriman,
  pratinjauTemplate,
  type JenisKiriman,
  type SaluranKiriman,
} from '@/lib/template-kiriman';

/**
 * Jendela kirim — satu untuk 1 atau banyak kandidat (20 Oktober 2026,
 * keputusan HRD bagian 6). Tombol di baris membukanya untuk satu orang;
 * centang + tombol di bilah tindakan membukanya untuk banyak orang. Isinya sama.
 *
 * Dipakai untuk prescreening (tab Lolos CV) dan link psikotes (tab Psikotes).
 * Kabar penolakan memakai potongan yang sama (`PesanPerLowongan`,
 * `AntreanWa`) dari `JendelaKeluar.tsx`.
 *
 * Empat hal yang jangan diubah tanpa membaca ini:
 *
 *  - **WhatsApp tidak pernah terkirim otomatis.** Antreannya satu tombol
 *    "Buka WhatsApp" per orang, statusnya "Dibuka jam" — bukan "terkirim".
 *  - **Antrean TIDAK hilang saat jendela ditutup** — disimpan pemanggilnya
 *    (`onAntrean`), dan bisa dibuka kembali dari bilah di atas tabel.
 *    Tautannya sudah terbit saat antrean disiapkan; antrean yang hilang berarti
 *    tautan hidup yang tidak pernah sampai ke siapa pun. Setelah halaman dimuat
 *    ulang, antrean disusun lagi dari `kiriman_kandidat` (status DISIAPKAN_WA)
 *    — TANPA tautan; tautannya disusun ulang per butir saat tombolnya ditekan.
 *  - **Email paling banyak `BATAS_EMAIL_SEKALI` sekaligus** (sementara, sampai
 *    antrean per jam ada). Tombolnya tetap tampil; penolakannya dibaca di
 *    jendela. Server menjaga jatah per jamnya sendiri.
 *  - **Pesan per lowongan dalam tab**, bukan satu pesan untuk semua: template
 *    dan isi tautannya berbeda per lowongan.
 *  - **Template diperiksa di layar DAN di server** dengan fungsi yang sama
 *    (`periksaTemplateKiriman()`). Yang DITOLAK mematikan tombol kirim; yang
 *    cuma PERINGATAN tampil amber dan tidak menahan (Tahap H3). Baris
 *    `{{link}}` tampil abu bergembok.
 *  - **Undangan psikotes & penolakan punya SATU template umum** (Tahap H3):
 *    suntingannya satu untuk semua tab lowongan, dan "perbarui" menyimpan
 *    template umum. Prescreening tetap per lowongan.
 */

export type KandidatKirim = {
  id: string;
  nama: string;
  email: string;
  nomor: { e164: string; tampil: string } | null;
  nomorAlasan: string | null;
  nomorMentah: string | null;
  posisi: string | null;
  positionId: string | null;
  halangan: string | null;
};

export type TemplateKirim = { perihal: string | null; isi: string; sumber: 'LOWONGAN' | 'UMUM' | 'BAWAAN' };

export type LowonganKirim = {
  positionId: string | null;
  nama: string;
  isiTautan: { sow: string | null; prescreening: string[]; dilewati: string[] } | null;
  paketTes: { kode: string; nama: string; samaran: string; aktif: boolean }[] | null;
  template: Record<SaluranKiriman, TemplateKirim>;
  /**
   * Prescreening lewat WhatsApp saja (20 Oktober 2026, siang): isi
   * `{{pertanyaan}}` untuk lowongan ini — soal pustaka yang berlaku, sudah
   * jadi teks WA — dan berapa soalnya.
   */
  prescreeningWa?: {
    pertanyaan: string;
    jumlahSoal: number;
    /** Tautan SoW lowongan ini — isi `{{sow}}`; null = lowongan tanpa SoW. */
    sow: string | null;
  };
};

export type ButirAntrean = {
  lamaranId: string;
  nama: string;
  posisi: string | null;
  tampil: string | null;
  e164: string | null;
  /** Teks lengkap bertautan — hanya di browser, tidak pernah disimpan. */
  teks: string | null;
  /** Teks dengan {{link}} belum diganti — yang dicatat saat "Dibuka". */
  teksBerpenanda: string | null;
  dibukaPada: string | null;
  /** Nomor tidak terbaca: tidak bisa lewat WA. */
  alasan: string | null;
  /**
   * Butir yang disusun ulang setelah halaman dimuat ulang: `teks` masih kosong
   * sampai HRD menekan "Siapkan pesan", yang menyusun ulang tautannya (dan,
   * untuk link tes, mencatatnya). Kosong pada antrean yang baru disiapkan.
   */
  kirimanId?: string;
  /** Jenis & tahap per butir — antrean tersimpan bisa mencampur jenis. */
  jenis?: JenisKiriman;
  tahap?: string | null;
  /**
   * Prescreening WhatsApp: judul template yang dicatat saat "Buka WhatsApp"
   * ditekan. Teks pesannya sendiri TIDAK pernah dikirim ke server untuk
   * disimpan.
   */
  judul?: string;
};

export type Antrean = {
  jenis: JenisKiriman;
  tahap: string | null;
  judul: string;
  butir: ButirAntrean[];
};

const JUDUL: Record<'PRESCREENING' | 'PSIKOTES' | 'PRESCREENING_WA', string> = {
  PRESCREENING: 'Kirim prescreening',
  PSIKOTES: 'Kirim link psikotes',
  PRESCREENING_WA: 'Kirim prescreening — WhatsApp',
};

const labelBagian = 'text-label font-semibold uppercase tracking-label text-soil';

async function panggil(body: unknown): Promise<{ ok: boolean; json: Record<string, unknown> }> {
  const res = await fetch('/api/hrd/kiriman', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!res) return { ok: false, json: { message: 'Jaringan terputus.' } };
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, json };
}

export default function JendelaKirim({
  jenis,
  lamaranIds,
  tutup,
  selesai,
  onAntrean,
  ulang = false,
}: {
  /**
   * `PRESCREENING` = lewat aplikasi (tautan /s/), `PRESCREENING_WA` = lewat
   * WhatsApp (teks bebas, WhatsApp saja, tanpa tautan apa pun).
   */
  jenis: 'PRESCREENING' | 'PSIKOTES' | 'PRESCREENING_WA';
  lamaranIds: string[];
  tutup: () => void;
  /** Dipanggil sesudah pengiriman email; pemanggil menyegarkan halaman. */
  selesai: (kabar: string, gagal: string[]) => void;
  /** Antrean WhatsApp yang sudah disiapkan — disimpan pemanggilnya. */
  onAntrean: (a: Antrean) => void;
  /**
   * Link psikotes BARU untuk sesi yang sudah ada — sesudah "Sesuaikan tes"
   * (keputusan HRD 21 Oktober 2026). Tidak ada yang diterbitkan di sini; masa
   * berlakunya tidak ditanyakan karena linknya memakai masa berlaku sesinya.
   */
  ulang?: boolean;
}) {
  const judul = ulang ? 'Kirim link psikotes BARU' : JUDUL[jenis];
  const [data, setData] = useState<{ kandidat: KandidatKirim[]; lowongan: LowonganKirim[]; namaTes?: string[] } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  // Prescreening WhatsApp tidak punya jalur email (keputusan HRD 4.3).
  const lewatWa = jenis === 'PRESCREENING_WA';
  const [saluran, setSaluran] = useState<SaluranKiriman>(lewatWa ? 'WHATSAPP' : 'EMAIL');
  const [hari, setHari] = useState(7);
  const [sibuk, setSibuk] = useState<string | null>(null);
  const [tanya, setTanya] = useState(false);
  const [pesan, setPesan] = useState<Record<string, { perihal: string; isi: string; disunting: boolean }>>({});
  const [simpanDefault, setSimpanDefault] = useState(false);
  /** Kemajuan pengiriman berurutan — layar yang diam membuat orang menekan dua kali. */
  const [maju, setMaju] = useState<{ selesai: number; total: number } | null>(null);
  useTahanKeluar(
    maju !== null,
    'Pengiriman masih berjalan. Kalau halaman ini ditinggalkan sekarang, sisa kandidat yang ' +
      'belum diproses tidak ikut dikirimi. Tetap tinggalkan?',
  );

  useEffect(() => {
    let batal = false;
    void panggil({ action: 'SIAPKAN', jenis, lamaranIds, ulang }).then(({ ok, json }) => {
      if (batal) return;
      if (!ok) {
        setError(String(json.message ?? 'Gagal memuat.'));
        return;
      }
      setData(json as unknown as { kandidat: KandidatKirim[]; lowongan: LowonganKirim[]; namaTes?: string[] });
    });
    return () => {
      batal = true;
    };
  }, [jenis, lamaranIds]);

  const kunciLow = (pid: string | null) => pid ?? '__tanpa__';
  const siap = data ? data.kandidat.filter((k) => !k.halangan) : [];
  const terhalang = data ? data.kandidat.filter((k) => k.halangan) : [];

  /**
   * Kunci suntingan. Template UMUM (psikotes) = satu suntingan untuk semua tab
   * lowongan — kalau per lowongan, "perbarui template umum" tidak tahu
   * suntingan mana yang disimpan.
   */
  const kunciPesan = (l: LowonganKirim) =>
    `${cakupanTemplate(jenis) === 'UMUM' ? '__umum__' : kunciLow(l.positionId)}|${saluran}`;

  /** Pesan yang berlaku untuk satu lowongan × saluran — suntingan atau template. */
  function pesanUntuk(l: LowonganKirim) {
    const sunting = pesan[kunciPesan(l)];
    const t = l.template[saluran];
    return sunting ?? { perihal: t.perihal ?? '', isi: t.isi, disunting: false };
  }

  const lowonganDipakai = useMemo(
    () =>
      data
        ? data.lowongan.filter((l) => siap.some((k) => kunciLow(k.positionId) === kunciLow(l.positionId)))
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data],
  );

  /** Pemeriksa yang sama dengan server — tolak menahan, peringatan tidak. */
  function periksa(l: LowonganKirim) {
    const p = pesanUntuk(l);
    return periksaTemplateKiriman(
      { jenis, saluran, perihal: saluran === 'EMAIL' ? p.perihal : null, isi: p.isi },
      {
        namaTesTambahan: data?.namaTes,
        // Hanya prescreening WhatsApp yang membawa tautan SoW lowongan.
        ...(lewatWa ? { tautanSow: l.prescreeningWa?.sow ?? null } : {}),
      },
    );
  }

  // Peringatan per lowongan, beserta NAMA kandidatnya — yang membaca perlu
  // tahu siapa yang menerima pesan itu, bukan cuma berapa. Tidak menahan.
  const peringatanPesan = lowonganDipakai.flatMap((l) =>
    periksa(l).peringatan.map((m) => ({
      lowongan: l.nama,
      pesan: m,
      nama: siap.filter((k) => kunciLow(k.positionId) === kunciLow(l.positionId)).map((k) => k.nama),
    })),
  );

  const masalahPesan = lowonganDipakai.flatMap((l) => {
    const p = pesanUntuk(l);
    const masalah = periksa(l).tolak;
    if (lewatWa) {
      // Lowongan tanpa template sendiri hanya bisa dikirimi dengan suntingan
      // sekali pakai — contoh awal bukan template, dan aturan yang sama dipakai
      // server (`halanganPrescreeningWa()`).
      const isi = p.disunting || l.template.WHATSAPP.sumber === 'LOWONGAN' ? p.isi : null;
      const h = halanganPrescreeningWa({ isi, jumlahSoal: l.prescreeningWa?.jumlahSoal ?? 0 });
      if (h) masalah.push(h);
    }
    return masalah.map((m) => `${l.nama}: ${m}`);
  });

  async function simpanTemplateKalauDiminta(): Promise<boolean> {
    if (!simpanDefault) return true;
    const umum = cakupanTemplate(jenis) === 'UMUM';
    // Template umum: satu suntingan, disimpan sekali.
    const sasaran = umum ? lowonganDipakai.slice(0, 1) : lowonganDipakai;
    for (const l of sasaran) {
      const p = pesanUntuk(l);
      if (!p.disunting || (!umum && !l.positionId)) continue;
      const { ok, json } = await panggil({
        action: 'TEMPLATE',
        jenis,
        saluran,
        positionId: umum ? null : l.positionId,
        perihal: saluran === 'EMAIL' ? p.perihal : null,
        isi: p.isi,
      });
      if (!ok) {
        setError(`Template ${umum ? 'umum' : l.nama} tidak tersimpan: ${String(json.message ?? 'gagal')}`);
        return false;
      }
    }
    return true;
  }

  function lowonganOf(k: KandidatKirim) {
    return data?.lowongan.find((l) => kunciLow(l.positionId) === kunciLow(k.positionId)) ?? null;
  }

  async function kirimEmail() {
    if (!data) return;
    setTanya(false);
    setSibuk('kirim');
    setError(null);
    if (!(await simpanTemplateKalauDiminta())) {
      setSibuk(null);
      return;
    }
    const gagal: string[] = [];
    let n = 0;
    setMaju({ selesai: 0, total: siap.length });
    for (const [i, k] of siap.entries()) {
      setMaju({ selesai: i, total: siap.length });
      const l = lowonganOf(k);
      if (!l) continue;
      const p = pesanUntuk(l);
      const { ok, json } = await panggil({
        action: 'KIRIM',
        jenis,
        lamaranId: k.id,
        saluran: 'EMAIL',
        validForDays: hari,
        perihal: p.perihal,
        isi: p.isi,
        ulang,
      });
      const email = json.email as { terkirim: boolean; alasan?: string } | null | undefined;
      if (!ok) gagal.push(`${k.nama}: ${String(json.message ?? 'gagal')}`);
      else if (email && !email.terkirim) gagal.push(`${k.nama}: tautan terbit, email tidak terkirim — ${email.alasan ?? ''}`);
      else n += 1;
    }
    setMaju(null);
    setSibuk(null);
    selesai(
      n > 0
        ? `${n} ${jenis === 'PRESCREENING' ? 'prescreening' : 'link psikotes'} terkirim lewat email.`
        : 'Tidak ada yang terkirim.',
      gagal,
    );
  }

  async function siapkanAntrean() {
    if (!data) return;
    setSibuk('antrean');
    setError(null);
    if (!(await simpanTemplateKalauDiminta())) {
      setSibuk(null);
      return;
    }
    const butir: ButirAntrean[] = [];
    for (const [i, k] of siap.entries()) {
      setMaju({ selesai: i, total: siap.length });
      if (!k.nomor) {
        butir.push({
          lamaranId: k.id,
          nama: k.nama,
          posisi: k.posisi,
          tampil: k.nomorMentah,
          e164: null,
          teks: null,
          teksBerpenanda: null,
          dibukaPada: null,
          alasan: lewatWa
            ? `${k.nomorAlasan ?? 'Nomor tidak terbaca.'} Betulkan lewat menu ⋯ → “Ubah data & posisi”.`
            : (k.nomorAlasan ?? 'Nomor tidak terbaca.'),
        });
        continue;
      }
      const l = lowonganOf(k);
      if (!l) continue;
      const p = pesanUntuk(l);
      const { ok, json } = await panggil({
        action: 'KIRIM',
        jenis,
        lamaranId: k.id,
        saluran: 'WHATSAPP',
        validForDays: hari,
        perihal: null,
        isi: p.isi,
        ulang,
      });
      const wa = json.wa as
        | { e164: string; tampil: string; teks: string; teksBerpenanda: string; judul?: string }
        | undefined;
      butir.push({
        lamaranId: k.id,
        nama: k.nama,
        posisi: k.posisi,
        tampil: wa?.tampil ?? k.nomor.tampil,
        e164: wa?.e164 ?? null,
        teks: wa?.teks ?? null,
        teksBerpenanda: wa?.teksBerpenanda ?? null,
        dibukaPada: null,
        alasan: ok ? null : String(json.message ?? 'gagal disiapkan'),
        ...(wa?.judul ? { judul: wa.judul } : {}),
      });
    }
    setMaju(null);
    setSibuk(null);
    onAntrean({ jenis, tahap: null, judul, butir });
  }

  const tanpaEmail = siap.filter((k) => !k.email);
  /** Tombolnya tetap tampil walau ditolak — penolakannya sendiri yang perlu dibaca. */
  const lewatBatasEmail = saluran === 'EMAIL' && siap.length > BATAS_EMAIL_SEKALI;
  const teksMaju = maju ? ` ${maju.selesai}/${maju.total}…` : '…';

  return (
    <Modal
      tutup={tutup}
      label={judul}
      tinggiTetap
      lebar
      judul={judul}
      keterangan={
        data
          ? `${data.kandidat.length} kandidat · ${lowonganDipakai.length} lowongan · ${
              lamaranIds.length === 1 ? 'dibuka dari tombol di baris' : 'dibuka dari centang'
            }`
          : 'Memuat…'
      }
      keteranganKaki={
        lewatWa
          ? 'Yang dicatat hanya jam WA dibuka & judul template. Tidak ada yang terkirim otomatis.'
          : saluran === 'EMAIL'
            ? 'Sebelum berangkat, aplikasi menegaskan: surat apa, ke siapa, ke alamat mana.'
            : 'Tautan diterbitkan saat antrean disiapkan. Tidak ada yang terkirim otomatis.'
      }
      kaki={
        <>
          <button onClick={tutup} className={kelasTombol('sekunder', 'sedang')}>
            Batal
          </button>
          {saluran === 'EMAIL' ? (
            <button
              onClick={() => setTanya(true)}
              disabled={!data || siap.length === 0 || masalahPesan.length > 0 || lewatBatasEmail || sibuk !== null}
              className={kelasTombol('utama', 'sedang')}
            >
              {sibuk === 'kirim' ? `Mengirim${teksMaju}` : `Kirim ${siap.length} email`}
            </button>
          ) : (
            <button
              onClick={() => void siapkanAntrean()}
              disabled={!data || siap.length === 0 || masalahPesan.length > 0 || sibuk !== null}
              className={kelasTombol('utama', 'sedang')}
            >
              {sibuk === 'antrean' ? `Menyiapkan${teksMaju}` : `Siapkan antrean ${siap.length} WhatsApp`}
            </button>
          )}
        </>
      }
    >
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">{error}</p>
        )}
        {!data && !error && <p className="text-isi text-tinta-redup">Memuat kandidat dan template…</p>}

        {data && (
          <>
            {ulang && (
              <KotakPeringatan>
                <p>
                  <strong>Link lama kandidat ini sudah MATI.</strong> Paket tesnya baru saja disesuaikan,
                  dan yang berlaku sekarang hanya link baru. Kandidat <strong>harus diberi tahu</strong> —
                  kirim lewat email atau WhatsApp di bawah. Tes yang sudah selesai dikerjakan tidak hilang.
                </p>
              </KotakPeringatan>
            )}
            {/* Penerima */}
            <section>
              <p className={labelBagian}>Penerima</p>
              <ul className="mt-2 divide-y divide-zinc-100 rounded-xl border border-zinc-200">
                {data.kandidat.map((k) => (
                  <li key={k.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5 text-isi">
                    <span className="font-semibold text-tinta">{k.nama}</span>
                    <span className="text-meta text-tinta-redup">
                      {saluran === 'EMAIL' ? k.email : (k.nomor?.tampil ?? 'nomor tidak terbaca')} ·{' '}
                      {k.posisi ?? 'belum dipetakan'}
                    </span>
                    {k.halangan && <Lencana nada="amber">dilewati — {k.halangan}</Lencana>}
                  </li>
                ))}
              </ul>
              {terhalang.length > 0 && (
                <p className="mt-1.5 text-meta text-tinta-redup">
                  {terhalang.length} kandidat dilewati dan tidak dikirimi apa pun.
                </p>
              )}
            </section>

            {/* Isi tautan / paket tes per lowongan — baca saja. Prescreening
                WhatsApp tidak punya tautan; yang ditampilkan isi {{pertanyaan}}. */}
            {lewatWa ? (
              <IsiPertanyaanWa lowongan={lowonganDipakai} pesanUntuk={pesanUntuk} />
            ) : (
            <section>
              <p className={labelBagian}>
                {jenis === 'PRESCREENING' ? 'Isi tautan (dari pemetaan lowongan)' : 'Paket tes per lowongan'}
              </p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {lowonganDipakai.map((l) => (
                  <div key={kunciLow(l.positionId)} className="rounded-xl border border-zinc-200 p-3 text-isi">
                    <p className="font-semibold text-tinta">{l.nama}</p>
                    {jenis === 'PRESCREENING' && l.isiTautan && (
                      <div className="mt-1 space-y-0.5 text-meta text-tinta-redup">
                        <p>
                          SoW: {l.isiTautan.sow ? <em>{l.isiTautan.sow}</em> : 'tidak ada'}
                        </p>
                        <p>
                          Prescreening:{' '}
                          {l.isiTautan.prescreening.length > 0
                            ? l.isiTautan.prescreening.join(' · ')
                            : 'tidak ada'}
                        </p>
                        {l.isiTautan.dilewati.length > 0 && (
                          <p className="text-amber-800">Dilewati (belum terbit): {l.isiTautan.dilewati.join(', ')}</p>
                        )}
                      </div>
                    )}
                    {jenis === 'PSIKOTES' && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {(l.paketTes ?? []).map((t) => (
                          <span
                            key={t.kode}
                            className="rounded-full border border-brand-200 px-2 py-0.5 text-label font-semibold text-brand-800"
                          >
                            {t.nama.replace(/\s*\(.*\)$/, '')}{' '}
                            <span className="font-normal text-tinta-redup">{t.samaran}</span>
                            {!t.aktif && <span className="text-amber-700"> · dimatikan</span>}
                          </span>
                        ))}
                        {(l.paketTes ?? []).length === 0 && (
                          <span className="text-meta text-amber-800">Belum ada paket tes.</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {jenis === 'PSIKOTES' && (
                <p className="mt-1.5 text-meta text-tinta-redup">
                  Kandidat hanya melihat nama samaran (Tes A, Tes Kerja B, …). Ubah paketnya di
                  Rincian lowongan.
                </p>
              )}
            </section>
            )}

            {/* Saluran & masa berlaku */}
            <section className="flex flex-wrap items-end gap-x-6 gap-y-3">
              <div>
                <p className={labelBagian}>Saluran</p>
                <div className="mt-1.5">
                  <SaklarSegmen
                    label="Saluran"
                    nilai={saluran}
                    onPilih={setSaluran}
                    pilihan={[
                      {
                        kunci: 'EMAIL',
                        teks: 'Email',
                        mati: lewatWa,
                        title: lewatWa ? 'Prescreening lewat WhatsApp tidak punya jalur email' : undefined,
                      },
                      { kunci: 'WHATSAPP', teks: siap.length > 1 ? 'WhatsApp · antrean' : 'WhatsApp' },
                    ]}
                  />
                </div>
              </div>
              {lewatWa ? (
                <p className="max-w-baca text-meta text-tinta-redup">
                  Mode WhatsApp: yang dicatat hanya jam dibuka &amp; judul template — teks pesan dan jawaban
                  kandidat tidak disimpan.
                </p>
              ) : ulang ? (
                <p className="max-w-baca text-meta text-tinta-redup">
                  Link baru memakai masa berlaku sesinya — tidak ada yang diterbitkan ulang di sini.
                </p>
              ) : (
              <label className="block">
                <span className={labelBagian}>
                  {jenis === 'PSIKOTES' ? 'Link sebenarnya berlaku' : 'Berlaku'}
                </span>
                <span className="mt-1.5 flex items-center gap-2 text-isi">
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={hari}
                    onChange={(e) => setHari(Math.min(90, Math.max(1, Number(e.target.value) || 1)))}
                    className={`${KELAS_ISIAN} w-20`}
                  />
                  hari (1–90)
                </span>
              </label>
              )}
            </section>
            {saluran === 'EMAIL' ? (
              <>
                <p className="text-meta text-tinta-redup">
                  Email tercatat: terkirim atau gagal, dan yang gagal muncul di Surat belum terkirim.
                  {tanpaEmail.length > 0 && ` ${tanpaEmail.length} kandidat tanpa alamat email.`}
                </p>
                {lewatBatasEmail && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-rose-700">
                    {pesanBatasEmail(siap.length)}
                  </p>
                )}
              </>
            ) : (
              <KotakPeringatan>
                <p>
                  <strong>Tidak ada yang terkirim otomatis.</strong> Aplikasi hanya menyiapkan nomor dan
                  pesan. Anda membuka WhatsApp satu per satu dan menekan Kirim sendiri — beri jeda antar
                  pesan supaya nomor tidak ditandai spam. WhatsApp tidak punya catatan terkirim atau gagal.
                </p>
              </KotakPeringatan>
            )}
            {jenis === 'PSIKOTES' && (
              <p className="text-meta text-tinta-redup">
                Pesan bawaannya menyebut “24 jam” — sengaja lebih pendek dari masa berlaku, supaya kandidat
                tidak mengulur.
              </p>
            )}

            {/* Pesan per lowongan */}
            <PesanPerLowongan
              jenis={jenis}
              saluran={saluran}
              lowongan={lowonganDipakai}
              jumlahPer={(pid) => siap.filter((k) => kunciLow(k.positionId) === kunciLow(pid)).length}
              ambil={pesanUntuk}
              ubah={(l, p) => setPesan((s) => ({ ...s, [kunciPesan(l)]: { ...p, disunting: true } }))}
              simpanDefault={simpanDefault}
              setSimpanDefault={setSimpanDefault}
              kandidatPertama={(l) => siap.find((k) => kunciLow(k.positionId) === kunciLow(l.positionId)) ?? null}
            />

            {masalahPesan.length > 0 && (
              <ul className="list-disc space-y-0.5 rounded-xl border border-rose-200 bg-rose-50 p-3 pl-7 text-isi text-rose-700">
                {masalahPesan.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}

            {/* Peringatan pemeriksa ({{sow}} tanpa tautan SoW, "mohon tidak
                diteruskan" dibuang, …): MEMPERINGATKAN, tidak menahan. Sengaja
                bukan bagian dari masalahPesan, yang mematikan tombol kirim. */}
            {peringatanPesan.length > 0 && (
              <KotakPeringatan>
                <div>
                  <p>
                    <strong>Pesan tetap bisa dikirim, tapi perhatikan:</strong>
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    {peringatanPesan.map((s) => (
                      <li key={`${s.lowongan}|${s.pesan}`}>
                        {lowonganDipakai.length > 1 && <strong>{s.lowongan}: </strong>}
                        {s.pesan}
                        {s.nama.length > 0 && <span className="block text-meta">Kandidat: {s.nama.join(', ')}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              </KotakPeringatan>
            )}
          </>
        )}
      </div>

      {tanya && data && (
        <KonfirmasiKirim
          judul={`${JUDUL[jenis]} ke ${siap.length} kandidat?`}
          jenisSurat={jenis === 'PRESCREENING' ? 'tautan prescreening' : 'undangan psikotes'}
          penerima={siap.map((k) => ({ nama: k.nama, email: k.email || null }))}
          catatan={<>Satu email per kandidat, dikirim berurutan. Yang gagal disebut namanya.</>}
          sedang={sibuk !== null}
          onBatal={() => setTanya(false)}
          onLanjut={() => void kirimEmail()}
        />
      )}
    </Modal>
  );
}

/**
 * Pesan per lowongan, dalam tab kalau lowongannya lebih dari satu. Dipakai juga
 * oleh jendela penolakan.
 */
export function PesanPerLowongan({
  jenis,
  saluran,
  lowongan,
  jumlahPer,
  ambil,
  ubah,
  simpanDefault,
  setSimpanDefault,
  kandidatPertama,
}: {
  jenis: JenisKiriman;
  saluran: SaluranKiriman;
  lowongan: LowonganKirim[];
  jumlahPer: (positionId: string | null) => number;
  ambil: (l: LowonganKirim) => { perihal: string; isi: string; disunting: boolean };
  ubah: (l: LowonganKirim, p: { perihal: string; isi: string }) => void;
  simpanDefault: boolean;
  setSimpanDefault: (v: boolean) => void;
  /**
   * Kandidat pertama yang dipilih di satu lowongan — pratinjau prescreening
   * WhatsApp diisi untuknya (Tahap H3), bukan menampilkan penanda sebagai pil.
   */
  kandidatPertama?: (l: LowonganKirim) => { nama: string } | null;
}) {
  const [aktif, setAktif] = useState(0);
  const [sunting, setSunting] = useState(false);
  const l = lowongan[Math.min(aktif, Math.max(0, lowongan.length - 1))];
  if (!l) return null;
  const p = ambil(l);
  const adaSuntingan = lowongan.some((x) => ambil(x).disunting);
  const umum = cakupanTemplate(jenis) === 'UMUM';
  const sumber =
    l.template[saluran].sumber === 'LOWONGAN'
      ? 'default lowongan'
      : jenis === 'PRESCREENING_WA'
        ? 'belum ada template — contoh awal'
        : l.template[saluran].sumber === 'UMUM'
          ? 'template umum'
          : 'template umum (bawaan aplikasi)';
  // Pratinjau TERISI untuk prescreening WhatsApp: pesannya tidak punya tautan,
  // jadi yang diterima kandidat bisa ditampilkan utuh — SoW & soal sungguhan
  // dari lowongannya, nama kandidat pertama yang dipilih.
  const contoh = jenis === 'PRESCREENING_WA' && kandidatPertama ? kandidatPertama(l) : null;
  const terisi = contoh
    ? pratinjauTemplate(
        { perihal: null, isi: p.isi },
        {
          nama: contoh.nama,
          posisi: l.nama,
          pertanyaan: l.prescreeningWa?.pertanyaan ?? null,
          sow: l.prescreeningWa?.sow ?? null,
        },
      )
    : null;

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={labelBagian}>{lowongan.length > 1 ? 'Pesan per lowongan' : 'Pesan'}</p>
        {p.disunting && <Lencana nada="amber">disunting</Lencana>}
      </div>
      {lowongan.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-1.5" role="tablist">
          {lowongan.map((x, i) => (
            <button
              key={x.positionId ?? 'tanpa'}
              role="tab"
              aria-selected={i === aktif}
              onClick={() => {
                setAktif(i);
                setSunting(false);
              }}
              className={`rounded-full border px-3 py-1 text-isi ${
                i === aktif ? 'border-brand-600 bg-brand-100 font-semibold text-brand-800' : 'border-zinc-300 text-zinc-600'
              }`}
            >
              {x.nama} · {jumlahPer(x.positionId)}
            </button>
          ))}
        </div>
      )}

      <div className="mt-2 rounded-xl border border-zinc-200">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-3.5 py-2">
          <p className="text-meta text-tinta-redup">
            {jenis === 'PSIKOTES'
              ? 'Undangan psikotes'
              : jenis === 'PRESCREENING' || jenis === 'PRESCREENING_WA'
                ? 'Prescreening'
                : 'Penolakan'}
            {saluran === 'WHATSAPP' ? ' WA' : ''} — {l.nama} ({sumber})
          </p>
          <button onClick={() => setSunting((v) => !v)} className={kelasTombol('sekunder', 'kecil')}>
            {sunting ? 'Selesai menyunting' : 'Sunting pesan'}
          </button>
        </div>
        {saluran === 'EMAIL' && (
          <label className="block border-b border-zinc-100 px-3.5 py-2 text-isi">
            <span className="text-meta text-tinta-redup">Perihal: </span>
            {sunting ? (
              <input
                value={p.perihal}
                onChange={(e) => ubah(l, { perihal: e.target.value, isi: p.isi })}
                className={`${KELAS_ISIAN} mt-1 w-full`}
              />
            ) : (
              <TeksBerpenanda teks={p.perihal} />
            )}
          </label>
        )}
        {sunting ? (
          <textarea
            value={p.isi}
            onChange={(e) => ubah(l, { perihal: p.perihal, isi: e.target.value })}
            rows={Math.min(18, Math.max(8, p.isi.split('\n').length + 1))}
            className={`${KELAS_ISIAN} m-0 block w-full rounded-none border-0 font-mono text-isi`}
          />
        ) : terisi && contoh ? (
          <div className="px-3.5 py-3 text-isi text-tinta">
            <p className="text-meta text-tinta-redup">
              Pratinjau untuk <strong className="text-tinta">{contoh.nama}</strong>
              {jumlahPer(l.positionId) > 1 ? ' (kandidat pertama)' : ''} — begini pesan yang dibuka di WhatsApp.
            </p>
            <div className="mt-2 whitespace-pre-wrap rounded-xl rounded-bl-sm bg-brand-100 px-3.5 py-3 leading-5">
              {terisi.teks}
            </div>
            {terisi.kosong.length > 0 && (
              <p className="mt-1.5 text-meta text-amber-800">
                Kosong di pesan ini: {terisi.kosong.map((k) => `{{${k}}}`).join(', ')}.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-0.5 px-3.5 py-3 text-isi text-tinta">
            {p.isi.split('\n').map((baris, i) => {
              const kunci = barisTerkunci(jenis, baris);
              return kunci === 'WAJIB_ADA' ? (
                <p key={i} className="flex items-start gap-2 rounded-md bg-zinc-100 px-2 py-1 text-zinc-600">
                  <IconGembok className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="flex-auto">
                    <TeksBerpenanda teks={baris} />
                  </span>
                  <span className="text-label font-semibold uppercase tracking-label text-soil">wajib ada</span>
                </p>
              ) : kunci === 'DISARANKAN' ? (
                <p key={i} className="flex items-start gap-2 rounded-md bg-zinc-50 px-2 py-1">
                  <span className="flex-auto whitespace-pre-wrap">
                    <TeksBerpenanda teks={baris} />
                  </span>
                  <span className="text-label font-semibold uppercase tracking-label text-tinta-redup">
                    disarankan
                  </span>
                </p>
              ) : (
                <p key={i} className="min-h-[1.2em] whitespace-pre-wrap">
                  <TeksBerpenanda teks={baris} />
                </p>
              );
            })}
          </div>
        )}
      </div>
      {jenis === 'PSIKOTES' && (
        <p className="mt-1.5 text-meta text-tinta-redup">
          Baris {'{{link}}'} wajib ada. Kalimat bertanda “disarankan” boleh diubah — yang membuangnya diberi
          peringatan. Nama asli tes dan lama berlaku dalam hari selalu ditolak.
        </p>
      )}
      {jenis === 'PRESCREENING_WA' ? (
        <p className="mt-1.5 text-meta text-tinta-redup">
          Penanda diisi per kandidat saat dikirim: {'{{nama}}'}, {'{{posisi}}'}, {'{{pertanyaan}}'}{' '}
          (opsional — soal dari pustaka prescreening lowongan; soal juga boleh ditulis langsung di pesan),
          dan {'{{sow}}'} (tautan SoW dari Rincian lowongan — tidak perlu diketik di pesan).
        </p>
      ) : (
        <p className="mt-1.5 text-meta text-tinta-redup">
          Penanda diisi per kandidat saat dikirim: {'{{nama}}'}, {'{{posisi}}'}
          {jenis !== 'PENOLAKAN' && <>, {'{{link}}'}</>}
          {jenis === 'PRESCREENING' && <>, {'{{tenggat}}'}</>}.
        </p>
      )}

      {adaSuntingan && (
        <fieldset className="mt-3 space-y-1.5 text-isi">
          <legend className={labelBagian}>Suntingan ini berlaku untuk</legend>
          <label className="flex items-start gap-2">
            <input type="radio" checked={!simpanDefault} onChange={() => setSimpanDefault(false)} className="mt-1" />
            <span>
              <strong>Pengiriman ini saja</strong>
              <span className="block text-meta text-tinta-redup">
                {jenis === 'PRESCREENING_WA'
                  ? 'Template default tidak berubah. Teks pesannya tidak disimpan — yang tercatat hanya judul template.'
                  : 'Template default tidak berubah. Teks yang terkirim tetap tersimpan di riwayat kandidat.'}
              </span>
            </span>
          </label>
          <label className="flex items-start gap-2">
            <input type="radio" checked={simpanDefault} onChange={() => setSimpanDefault(true)} className="mt-1" />
            <span>
              <strong>{umum ? 'Perbarui template umum' : 'Perbarui template default lowongan ini'}</strong>
              <span className="block text-meta text-tinta-redup">
                {umum
                  ? 'Pengiriman berikutnya untuk SEMUA lowongan memakai teks ini — sama dengan menyimpannya di halaman Template pesan.'
                  : 'Pengiriman berikutnya untuk lowongan yang disunting memakai teks ini.'}
              </span>
            </span>
          </label>
        </fieldset>
      )}
    </section>
  );
}

/**
 * Isi `{{pertanyaan}}` per lowongan — prescreening WhatsApp (mockup
 * LolosCV-KirimWA, "Lihat isi {{pertanyaan}}"). Tertutup secara bawaan; kalau
 * pesannya tidak memakai penanda itu, dikatakan apa adanya.
 */
function IsiPertanyaanWa({
  lowongan,
  pesanUntuk,
}: {
  lowongan: LowonganKirim[];
  pesanUntuk: (l: LowonganKirim) => { isi: string };
}) {
  return (
    <section className="space-y-2">
      <p className={labelBagian}>Isi {'{{pertanyaan}}'} per lowongan</p>
      {lowongan.map((l) => (
        <details key={l.positionId ?? 'tanpa'} className="rounded-xl border border-zinc-200 text-isi">
          <summary className="cursor-pointer px-3.5 py-2 font-semibold text-tinta">
            {l.nama}
            <span className="ml-2 font-normal text-meta text-tinta-redup">
              {memakaiPertanyaan(pesanUntuk(l).isi)
                ? `${l.prescreeningWa?.jumlahSoal ?? 0} soal dari pustaka`
                : 'pesan tidak memakai {{pertanyaan}} — soal ditulis langsung di pesan'}
            </span>
          </summary>
          <div className="border-t border-zinc-100 px-3.5 py-3">
            {l.prescreeningWa && l.prescreeningWa.jumlahSoal > 0 ? (
              <pre className="whitespace-pre-wrap font-sans text-isi text-tinta">{l.prescreeningWa.pertanyaan}</pre>
            ) : (
              <p className="text-meta text-tinta-redup">Lowongan ini belum punya soal prescreening yang terbit.</p>
            )}
            <p className="mt-2 text-meta text-tinta-redup">
              Disusun otomatis dari pustaka prescreening lowongan: bernomor, pilihan ganda ditulis a/b/c, judul
              bagian tidak dinomori.
            </p>
          </div>
        </details>
      ))}
    </section>
  );
}

/** Penanda {{…}} tampil sebagai pil hijau muda (mockup). */
function TeksBerpenanda({ teks }: { teks: string }) {
  const potong = teks.split(/(\{\{[^{}]*\}\})/g);
  return (
    <>
      {potong.map((x, i) =>
        /^\{\{[^{}]*\}\}$/.test(x) ? (
          <span key={i} className="rounded-full bg-brand-100 px-1.5 text-label font-semibold text-brand-800">
            {x}
          </span>
        ) : (
          <span key={i}>{x}</span>
        ),
      )}
    </>
  );
}

/**
 * Antrean WhatsApp — satu tombol "Buka WhatsApp" per orang. Statusnya
 * "Dibuka jam", bukan "terkirim": WhatsApp tidak punya catatan pengiriman.
 */
export function AntreanWa({
  antrean,
  ubah,
  tutup,
  kirimLewatEmail,
}: {
  antrean: Antrean;
  ubah: (a: Antrean) => void;
  tutup: () => void;
  /** Nomor tidak terbaca → tawarkan email. Null kalau jenis ini tidak bisa. */
  kirimLewatEmail: ((lamaranId: string) => Promise<string | null>) | null;
}) {
  const [pesan, setPesan] = useState<string | null>(null);
  const [menyiapkan, setMenyiapkan] = useState<string | null>(null);
  const kunciButir = (b: ButirAntrean) => b.kirimanId ?? `${b.jenis ?? antrean.jenis}|${b.lamaranId}`;
  const dibuka = antrean.butir.filter((b) => b.dibukaPada).length;
  const bisaWa = antrean.butir.filter((b) => b.e164 && (b.teks || b.kirimanId) && !b.alasan);
  const berikut = bisaWa.find((b) => !b.dibukaPada);
  const berikutKunci = berikut ? kunciButir(berikut) : null;

  function gantiButir(b: ButirAntrean, ubahan: Partial<ButirAntrean>) {
    ubah({ ...antrean, butir: antrean.butir.map((x) => (kunciButir(x) === kunciButir(b) ? { ...x, ...ubahan } : x)) });
  }

  /**
   * Butir yang disusun ulang setelah muat ulang belum punya teks bertautan.
   * Tautannya disusun ulang di server SAAT tombol ini ditekan — bukan ikut
   * dimuat bersama antrean — dan link tes dicatat di review_logs. Tombol
   * "Buka WhatsApp" baru muncul sesudahnya, sebagai tautan sungguhan: membuka
   * jendela WhatsApp dari dalam `fetch` akan dihentikan pemblokir sembulan.
   */
  async function siapkanButir(b: ButirAntrean) {
    if (!b.kirimanId) return;
    setMenyiapkan(kunciButir(b));
    const res = await fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TAUTAN_WA', kirimanId: b.kirimanId }),
    }).catch(() => null);
    const json = res ? ((await res.json().catch(() => ({}))) as Record<string, unknown>) : {};
    setMenyiapkan(null);
    if (!res || !res.ok) {
      gantiButir(b, { alasan: String(json.message ?? 'Pesan tidak bisa disiapkan.') });
      return;
    }
    gantiButir(b, {
      teks: String(json.teks),
      e164: String(json.e164),
      tampil: String(json.tampil),
      ...(typeof json.judul === 'string' ? { judul: json.judul } : {}),
    });
  }

  async function tandaiDibuka(b: ButirAntrean) {
    const pada = new Date().toISOString();
    gantiButir(b, { dibukaPada: pada });
    await fetch('/api/hrd/kiriman', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'DIBUKA_WA',
        jenis: b.jenis ?? antrean.jenis,
        tahap: b.tahap !== undefined ? b.tahap : antrean.tahap,
        lamaranId: b.lamaranId,
        tujuan: b.tampil ?? '',
        isi: b.teksBerpenanda ?? '',
        ...(b.judul ? { judul: b.judul } : {}),
      }),
    }).catch(() => null);
  }

  const jam = (iso: string) =>
    new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }).format(new Date(iso));

  return (
    <Modal
      tutup={tutup}
      label={antrean.judul}
      tinggiTetap
      judul={antrean.judul}
      keterangan={`${antrean.butir.length} kandidat · antrean WhatsApp`}
      keteranganKaki="Menutup jendela ini aman — antrean bisa dilanjutkan dari bilah di atas tabel."
      kaki={
        <button onClick={tutup} className={kelasTombol('sekunder', 'sedang')}>
          Tutup
        </button>
      }
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
        <KotakPeringatan>
          <p>
            <strong>Tidak ada yang terkirim otomatis.</strong> Buka WhatsApp satu per satu dan tekan
            Kirim sendiri — beri jeda antar pesan supaya nomor tidak ditandai spam.
          </p>
        </KotakPeringatan>
        {pesan && <p className="rounded-xl border border-brand-200 bg-brand-25 p-3 text-isi text-brand-800">{pesan}</p>}
        {antrean.butir.some((b) => b.kirimanId) && (
          <p className="text-meta text-tinta-redup">
            Antrean ini disusun ulang dari pengiriman yang belum dibuka (7 hari terakhir). Tautannya
            tidak ikut dimuat: tekan “Siapkan pesan” untuk menyusunnya ulang — bukan tautan baru, jadi
            yang mungkin sudah dipegang kandidat tetap berlaku. Setiap link tes yang ditampilkan ulang
            dicatat beserta nama Anda.
          </p>
        )}
        <div className="flex items-center justify-between text-isi">
          <p className={labelBagian}>Antrean</p>
          <p className="text-meta text-tinta-redup">
            {dibuka} dari {bisaWa.length} dibuka · urutan bisa dilompati; yang belum dibuka tetap “Belum dikirim”
          </p>
        </div>
        <ol className="divide-y divide-zinc-100 rounded-xl border border-zinc-200">
          {antrean.butir.map((b, i) => (
            <li key={kunciButir(b)} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5 text-isi">
              <span className="w-5 text-meta text-tinta-redup">{i + 1}</span>
              <span className="min-w-0 flex-auto">
                <span className="block font-semibold text-tinta">{b.nama}</span>
                <span className="block text-meta text-tinta-redup">{b.posisi ?? '—'}</span>
              </span>
              <span className="text-meta text-tinta">{b.tampil ?? '—'}</span>
              {b.alasan ? (
                <>
                  <Lencana nada="amber">Tidak bisa lewat WA</Lencana>
                  <span className="w-full pl-8 text-meta text-amber-800">{b.alasan}</span>
                  {kirimLewatEmail && !b.kirimanId && (
                    <button
                      onClick={async () => setPesan(await kirimLewatEmail(b.lamaranId))}
                      className={kelasTombol('sekunder', 'kecil')}
                    >
                      Kirim lewat email
                    </button>
                  )}
                </>
              ) : b.dibukaPada ? (
                <>
                  <Lencana nada="hijau">Dibuka {jam(b.dibukaPada)}</Lencana>
                  <a
                    href={tautanWa(b.e164!, b.teks!)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => void tandaiDibuka(b)}
                    className={kelasTombol('sekunder', 'kecil')}
                  >
                    Buka lagi
                  </a>
                </>
              ) : (
                <>
                  <Lencana nada={kunciButir(b) === berikutKunci ? 'amber' : 'netral'}>
                    {kunciButir(b) === berikutKunci ? 'Berikutnya' : 'Menunggu'}
                  </Lencana>
                  {b.teks ? (
                    <a
                      href={tautanWa(b.e164!, b.teks)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => void tandaiDibuka(b)}
                      className={kelasTombol(kunciButir(b) === berikutKunci ? 'utama' : 'sekunder', 'kecil')}
                    >
                      Buka WhatsApp
                    </a>
                  ) : (
                    <button
                      onClick={() => void siapkanButir(b)}
                      disabled={menyiapkan !== null}
                      className={kelasTombol('sekunder', 'kecil')}
                    >
                      {menyiapkan === kunciButir(b) ? 'Menyiapkan…' : 'Siapkan pesan'}
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
        </ol>
      </div>
    </Modal>
  );
}
