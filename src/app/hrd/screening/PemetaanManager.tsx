'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { sebutanTesHrd } from '@/lib/nama-tes';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_KARTU } from '../_ui/Kartu';
import { KELAS_ISIAN, KELAS_LABEL } from '../_ui/Isian';
import { SaklarSegmen } from '../_ui/SaklarSegmen';
import {
  memakaiPertanyaan,
  memakaiSow,
  periksaTemplateKiriman,
} from '@/lib/template-kiriman';

/** Satu lowongan beserta pemetaannya yang berlaku sekarang. */
export type BarisPemetaan = {
  id: string;
  nama: string;
  aktif: boolean;
  jabatan: string | null;
  posisi: string | null;
  /** Akar naskah, atau null kalau belum dipilih. */
  naskahId: string | null;
  /** Akar form, URUT sesuai urutan tampil di halaman kandidat. */
  formIds: string[];
  /** Ujian tulis yang dipasang di lowongan ini, urut. Boleh kosong. */
  ujianIds: string[];
  /** Prescreening yang dikirim di tahap Lolos CV, urut. Boleh kosong (20 Oktober 2026). */
  prescreeningIds: string[];
  /** Kode tes, URUT sesuai urutan pengerjaan. */
  testCodes: string[];
  /** Cara prescreening dikirim (20 Oktober 2026, siang). */
  modePrescreening: 'WHATSAPP' | 'APLIKASI';
  /** Template prescreening WhatsApp lowongan ini; null = belum ada. */
  templatePrescreeningWa: string | null;
  /** Tautan SoW Google Docs dari Rincian lowongan — isi `{{sow}}`. Baca saja di sini. */
  sowUrl: string | null;
};

/** Satu pilihan pustaka: yang disimpan `akarId`-nya, bukan id versinya. */
export type PilihanDokumen = {
  akarId: string;
  judul: string;
  /** Nomor versi yang sedang berlaku; null berarti belum ada yang terbit. */
  versiAktif: number | null;
};

export type PilihanTest = {
  kode: string;
  nama: string;
  aktif: boolean;
  menit: number;
};

// Kelas dari komponen bersama (mockup Oktober 2026), diberi nama setempat
// supaya pemakaiannya di berkas ini tidak ditulis ulang satu per satu.
const kartu = `${KELAS_KARTU} p-5`;
const kotakIsian = `${KELAS_ISIAN} w-full`;
const labelIsian = `block ${KELAS_LABEL}`;
const catatan = 'mt-1 text-meta leading-relaxed text-tinta-redup';
const kotakAmber =
  'mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-meta leading-relaxed text-amber-900';
const kotakKosong =
  'mt-2 rounded-lg border border-dashed border-zinc-200 px-3 py-5 text-center text-meta text-tinta-redup';
// Tombol geser urutan (↑ ↓) sengaja lebih kecil dari tombol `kecil`: ia berderet
// di setiap baris pilihan, dan ukuran baku membuat barisnya dua kali lebih tinggi.
const geserKecil =
  'rounded-lg border border-zinc-300 bg-white px-1.5 py-0.5 text-label text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-30';

/**
 * Memetakan satu lowongan ke naskah, form, dan paket tesnya.
 *
 * **Empat kiriman sejak 20 Oktober 2026**, urut sesuai corongnya:
 *
 *   1. Lolos CV       — SoW + prescreening (satu tautan)
 *   2. Psikotes       — paket tes
 *   3. Tes teknis     — ujian tulis
 *   4. Interview      — form data diri, ikut undangan interview
 *
 * SoW (nama baru "naskah ketentuan") pindah dari kiriman form data diri ke
 * kiriman pertama — keputusan HRD, `docs/keputusan-alur-ui-2026-10.md`.
 * Kiriman yang dikosongkan berarti tahapnya DILEWATI otomatis untuk kandidat
 * lowongan ini (lihat `tahap.ts`), dan ringkasan di kanan menyebutkannya.
 *
 * Ditaruh di halaman Dokumen & Form, bukan di halaman Lowongan, karena yang
 * dikerjakan di sini adalah **memilih dari pustaka** — dan pustakanya ada di
 * halaman ini. Sebelumnya pemilihan itu menempel pada editor rincian lowongan,
 * jadi menyusun naskah dan memasangnya ke lowongan berarti berpindah halaman
 * bolak-balik sambil mengingat judul mana yang barusan diterbitkan.
 *
 * Yang TETAP di halaman Lowongan: menambah lowongan, merinci jenjang & posisi,
 * masa buka, dan jumlah yang dicari. Itu keterangan tentang lowongannya sendiri;
 * yang di sini keterangan tentang dokumen apa yang dikirimkan kepadanya.
 *
 * Susunan dua bidang 2:1 beserta kartu ringkasannya diambil dari
 * `ui-reference/src/components/FormScreeningScreen.tsx` — ringkasan itu yang
 * menjawab satu-satunya pertanyaan yang penting di layar ini: "kalau saya kirim
 * sekarang, orangnya menerima apa?"
 *
 * Disimpan lewat DUA permintaan berurutan ke route lowongan yang sudah ada
 * (`PAKET` lalu `SCREENING`), bukan satu tindakan baru. Alasannya sama seperti
 * pemisahan di editor lama: paket tes bisa ditolak sendiri — kode tes yang sudah
 * tidak ada, misalnya — dan penolakan itu tidak boleh ikut membuang pilihan
 * naskah yang sudah benar.
 */
export default function PemetaanManager({
  lowongan,
  pilihanNaskah,
  pilihanForm,
  pilihanUjian,
  pilihanPrescreening,
  pilihanTest,
}: {
  lowongan: BarisPemetaan[];
  pilihanNaskah: PilihanDokumen[];
  pilihanForm: PilihanDokumen[];
  pilihanUjian: PilihanDokumen[];
  pilihanPrescreening: PilihanDokumen[];
  pilihanTest: PilihanTest[];
}) {
  const router = useRouter();
  const [pilihId, setPilihId] = useState<string | null>(lowongan[0]?.id ?? null);
  const [cari, setCari] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  // Draf per lowongan, bukan satu draf tunggal: HRD sering membandingkan dua
  // lowongan sebelum memutuskan, dan pilihan yang hilang begitu chip lain
  // ditekan berarti pekerjaan yang harus diulang tanpa ada yang memberitahunya.
  const [draf, setDraf] = useState<
    Record<
      string,
      {
        naskahId: string;
        formIds: string[];
        ujianIds: string[];
        prescreeningIds: string[];
        testCodes: string[];
        modePrescreening: 'WHATSAPP' | 'APLIKASI';
        templateWa: string;
      }
    >
  >({});

  const terpilih = lowongan.find((l) => l.id === pilihId) ?? null;

  const isi = terpilih
    ? draf[terpilih.id] ?? {
        naskahId: terpilih.naskahId ?? '',
        formIds: terpilih.formIds,
        ujianIds: terpilih.ujianIds,
        prescreeningIds: terpilih.prescreeningIds,
        testCodes: terpilih.testCodes,
        modePrescreening: terpilih.modePrescreening,
        templateWa: terpilih.templatePrescreeningWa ?? '',
      }
    : null;

  const berubah =
    terpilih !== null &&
    isi !== null &&
    (isi.naskahId !== (terpilih.naskahId ?? '') ||
      isi.formIds.join('|') !== terpilih.formIds.join('|') ||
      isi.ujianIds.join('|') !== terpilih.ujianIds.join('|') ||
      isi.prescreeningIds.join('|') !== terpilih.prescreeningIds.join('|') ||
      isi.testCodes.join('|') !== terpilih.testCodes.join('|') ||
      isi.modePrescreening !== terpilih.modePrescreening ||
      isi.templateWa !== (terpilih.templatePrescreeningWa ?? ''));

  // Prescreening WhatsApp (20 Oktober 2026, siang): "memakai prescreening" =
  // templatenya terisi. Diperiksa dengan pemeriksa yang SAMA dengan server.
  const lewatWa = isi?.modePrescreening === 'WHATSAPP';
  const masalahTemplate =
    isi && lewatWa && isi.templateWa.trim() !== ''
      ? periksaTemplateKiriman({ jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP', perihal: null, isi: isi.templateWa })
      : [];
  const pertanyaanTanpaSoal =
    isi !== null && lewatWa && memakaiPertanyaan(isi.templateWa) && isi.prescreeningIds.length === 0;

  const tersaring = useMemo(() => {
    const k = cari.trim().toLowerCase();
    if (!k) return lowongan;
    return lowongan.filter(
      (l) =>
        l.nama.toLowerCase().includes(k) ||
        (l.jabatan ?? '').toLowerCase().includes(k) ||
        (l.posisi ?? '').toLowerCase().includes(k),
    );
  }, [lowongan, cari]);

  function ubah(
    bagian: Partial<{
      naskahId: string;
      formIds: string[];
      ujianIds: string[];
      prescreeningIds: string[];
      testCodes: string[];
      modePrescreening: 'WHATSAPP' | 'APLIKASI';
      templateWa: string;
    }>,
  ) {
    if (!terpilih || !isi) return;
    setDraf((d) => ({ ...d, [terpilih.id]: { ...isi, ...bagian } }));
    setKabar(null);
  }

  function buangDraf(id: string) {
    setDraf((d) => {
      const sisa = { ...d };
      delete sisa[id];
      return sisa;
    });
  }

  function geser<T>(daftar: T[], dari: number, ke: number): T[] {
    if (ke < 0 || ke >= daftar.length) return daftar;
    const salinan = [...daftar];
    const [diambil] = salinan.splice(dari, 1);
    salinan.splice(ke, 0, diambil);
    return salinan;
  }

  async function simpan() {
    if (!terpilih || !isi) return;
    setBusy(true);
    setError(null);
    setKabar(null);

    async function kirim(body: unknown): Promise<boolean> {
      const res = await fetch(`/api/hrd/lowongan/${terpilih!.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) return true;
      const json = (await res.json().catch(() => ({}))) as { message?: string };
      setError(json.message ?? 'Tindakan gagal.');
      return false;
    }

    const okPaket = await kirim({ action: 'PAKET', testCodes: isi.testCodes });
    if (!okPaket) {
      setBusy(false);
      return;
    }

    const okScreening = await kirim({
      action: 'SCREENING',
      naskahId: isi.naskahId || null,
      formIds: isi.formIds,
      ujianIds: isi.ujianIds,
      prescreeningIds: isi.prescreeningIds,
      modePrescreening: isi.modePrescreening,
      // Template hanya dikirim kalau diubah — tidak disebut = jangan sentuh.
    });
    setBusy(false);
    if (!okScreening) return;

    // Draf dibuang supaya barisnya dibaca dari database lagi — kalau ditinggal,
    // layar menampilkan pilihan yang kebetulan sama dengan yang tersimpan
    // padahal sumbernya berbeda.
    buangDraf(terpilih.id);
    setKabar(`Pemetaan “${terpilih.nama}” tersimpan.`);
    router.refresh();
  }

  const naskahDipilih = isi ? pilihanNaskah.find((n) => n.akarId === isi.naskahId) ?? null : null;

  return (
    <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        {/* --- Pemilih lowongan --- */}
        <div className={kartu}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className={labelIsian}>Pilih lowongan untuk dipetakan</p>
            <input
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari lowongan…"
              aria-label="Cari lowongan"
              className="w-44 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-meta outline-none transition focus:border-brand-600"
            />
          </div>

          {lowongan.length === 0 ? (
            <p className="py-8 text-center text-meta text-tinta-redup">
              Belum ada lowongan. Tambahkan dulu di halaman <strong>Lowongan</strong>.
            </p>
          ) : tersaring.length === 0 ? (
            <p className="py-8 text-center text-meta text-tinta-redup">
              Tidak ada lowongan yang cocok dengan “{cari}”.
            </p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {tersaring.map((l) => {
                const aktifChip = l.id === pilihId;
                return (
                  <button
                    key={l.id}
                    onClick={() => {
                      setPilihId(l.id);
                      setError(null);
                      setKabar(null);
                    }}
                    className={`rounded-lg border px-3 py-2 text-left text-meta font-bold transition ${
                      aktifChip
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    <span className="block">
                      {l.nama}
                      {l.naskahId !== null &&
                        pilihanNaskah.find((n) => n.akarId === l.naskahId)?.versiAktif === null &&
                        ' ⚠'}
                      {draf[l.id] && ' •'}
                    </span>
                    <span
                      className={`block text-label font-medium ${
                        aktifChip ? 'text-white/70' : 'text-zinc-400'
                      }`}
                    >
                      {l.jabatan || l.posisi
                        ? `${l.jabatan ?? '—'} · ${l.posisi ?? '—'}`
                        : 'belum dirinci'}
                      {!l.aktif && ' · ditutup'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <p className="mt-3 text-label text-tinta-redup">
            <strong>⚠</strong> SoW dipilih tapi belum terbit — tautannya terbit tanpa SoW.{' '}
            <strong>•</strong> ada perubahan yang belum disimpan.
          </p>
        </div>

        {/* --- Tiga bagian pemetaan --- */}
        {terpilih && isi && (
          <div className={`${kartu} space-y-6`}>
            {error && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-meta font-semibold text-rose-700">
                {error}
              </p>
            )}
            {kabar && (
              <p className="rounded-lg border border-brand-200 bg-brand-50 px-3.5 py-2.5 text-meta font-semibold text-brand-800">
                {kabar}
              </p>
            )}

            {/* ===== KIRIMAN 1 — Lolos CV (20 Oktober 2026) ===== */}
            <section className="rounded-xl border border-zinc-200 bg-white">
              <div className="flex items-start gap-3 border-b border-zinc-100 bg-zinc-50/70 px-4 py-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-brand-600 text-label font-bold tabular-nums text-white">1</span>
                <div>
                  <p className="text-isi font-semibold text-tinta">Prescreening</p>
                  <p className="mt-0.5 text-label text-tinta-redup">
                    {lewatWa
                      ? 'Dikirim dari tab Lolos CV sebagai teks WhatsApp — kandidat menjawab di WhatsApp'
                      : 'Dikirim dari tab Lolos CV — satu tautan berisi SoW + prescreening'}
                  </p>
                </div>
              </div>
              <div className="space-y-5 p-4">
            {/* Mode (20 Oktober 2026, siang) */}
            <div>
              <p className={labelIsian}>Cara mengirim</p>
              <div className="mt-2">
                <SaklarSegmen
                  label="Cara mengirim prescreening"
                  nilai={isi.modePrescreening}
                  onPilih={(m) => ubah({ modePrescreening: m })}
                  pilihan={[
                    { kunci: 'WHATSAPP', teks: 'Lewat WhatsApp' },
                    { kunci: 'APLIKASI', teks: 'Lewat aplikasi' },
                  ]}
                />
              </div>
              <p className={catatan}>
                {lewatWa ? (
                  <>
                    Pesan WhatsApp tulisan Anda sendiri. Jawaban kandidat ada di WhatsApp dan{' '}
                    <strong>tidak disimpan di aplikasi</strong> — keputusannya dicatat lewat “Catat
                    keputusan”. Lowongan <strong>tanpa template</strong> berarti tanpa prescreening:
                    kandidatnya langsung tampil di tab Psikotes.
                  </>
                ) : (
                  <>
                    Tautan form di aplikasi — jawaban kandidat tersimpan dan ditinjau lewat “Tinjau
                    jawaban”. Lowongan tanpa soal prescreening melewati tahap Lolos CV.
                  </>
                )}
              </p>
            </div>

            {lewatWa && (
              <div>
                {/* Template DITULIS di halaman Template pesan (keputusan HRD
                    20 Oktober 2026) — di sini hanya keadaannya, baca saja. */}
                <p className={labelIsian}>Template pesan WhatsApp</p>
                <p className={catatan}>
                  {isi.templateWa.trim() === '' ? (
                    <>
                      <strong>Belum ada.</strong> Tulis di halaman <strong>Template pesan</strong> →
                      Prescreening (WA). Selama belum ada, tahap Lolos CV dilewati untuk lowongan ini.
                    </>
                  ) : (
                    <>
                      Sudah ada
                      {memakaiPertanyaan(isi.templateWa)
                        ? ' — memakai {{pertanyaan}}, diisi soal yang dipilih di bawah.'
                        : ' — soalnya ditulis langsung di pesan.'}{' '}
                      Ubah di halaman <strong>Template pesan</strong>.
                    </>
                  )}
                </p>
                {masalahTemplate.length > 0 && (
                  <ul className={`${kotakAmber} list-disc pl-6`}>
                    {masalahTemplate.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                )}
                {pertanyaanTanpaSoal && (
                  <p className={kotakAmber}>
                    Template memakai <code>{'{{pertanyaan}}'}</code>, tapi belum ada soal prescreening yang
                    dipilih di bawah — pesannya tidak bisa dikirim sampai soalnya dipasang.
                  </p>
                )}
              </div>
            )}

            {/* SoW — pustaka SoW tidak dipakai mode WhatsApp (SoW di Google Docs),
                dan TIDAK dihapus. Pilihannya tetap tersimpan apa adanya. */}
            {lewatWa ? (
              <div>
                <p className={labelIsian}>SoW</p>
                <p className={catatan}>
                  Mode WhatsApp tidak memakai pustaka SoW. Tautan Google Docs SoW disimpan di{' '}
                  <strong>Rincian lowongan</strong> (tab Lowongan) dan masuk ke pesan lewat{' '}
                  <code>{'{{sow}}'}</code>. Sikap kandidat terhadap SoW dicatat HRD saat “Catat
                  keputusan”.
                </p>
                <p className={catatan}>
                  {terpilih.sowUrl ? (
                    <>
                      Tautan lowongan ini:{' '}
                      <a href={terpilih.sowUrl} target="_blank" rel="noopener noreferrer" className="break-all underline">
                        {terpilih.sowUrl}
                      </a>
                    </>
                  ) : (
                    <>Lowongan ini belum punya tautan SoW.</>
                  )}
                </p>
                {!terpilih.sowUrl && memakaiSow(isi.templateWa) && (
                  <p className={kotakAmber}>
                    Template memakai <code>{'{{sow}}'}</code>, tapi lowongan ini belum punya tautan SoW —
                    bagian itu akan kosong di pesan. Isi tautannya di Rincian lowongan.
                  </p>
                )}
              </div>
            ) : (
            <div>
              <p className={labelIsian}>SoW</p>
              <p className={catatan}>
                Ketentuan kerja yang dibaca kandidat di akhir tautan prescreening, lalu disetujui
                atau tidak. <strong>Satu</strong> per lowongan, dan <strong>boleh kosong</strong>.
              </p>
              <select
                value={isi.naskahId}
                onChange={(e) => ubah({ naskahId: e.target.value })}
                aria-label="SoW"
                className={`mt-2 ${kotakIsian} font-semibold text-zinc-700`}
              >
                <option value="">— belum dipilih —</option>
                {pilihanNaskah.map((n) => (
                  <option key={n.akarId} value={n.akarId}>
                    {n.judul}
                    {n.versiAktif === null ? ' (belum terbit)' : ` (v${n.versiAktif} berlaku)`}
                  </option>
                ))}
              </select>

              {pilihanNaskah.length === 0 && (
                <p className={kotakAmber}>
                  Pustaka SoW masih kosong. Susun satu di tab <strong>SoW</strong> lebih dulu.
                </p>
              )}

              {/* Tanpa naskah BUKAN peringatan lagi (28 Agustus 2026): sebagian
                  lowongan memang tidak memakai naskah ketentuan, dan tautannya
                  tetap terbit. Kotak amber pada keadaan yang disengaja cuma
                  membuat orang berhenti membaca kotak amber. */}
              {isi.naskahId === '' && (
                <p className={catatan}>
                  Boleh <strong>dikosongkan</strong>. Kalau prescreening juga kosong, tahap Lolos CV
                  dilewati — kandidat lowongan ini langsung tampil di tab Psikotes.
                </p>
              )}

              {naskahDipilih && naskahDipilih.versiAktif === null && (
                <p className={kotakAmber}>
                  Naskah ini <strong>belum punya versi yang terbit</strong> — masih draf, dan draf
                  tidak bisa dibuka kandidat mana pun. Terbitkan dulu di tab <strong>SoW</strong>.
                </p>
              )}
            </div>
            )}


            {/* Prescreening */}
            <div>
              <p className={labelIsian}>
                {lewatWa ? 'Soal untuk {{pertanyaan}} (opsional, urut)' : 'Prescreening (boleh beberapa, urut)'}
              </p>
              <p className={catatan}>
                {lewatWa ? (
                  <>
                    Hanya dipakai kalau template memuat <code>{'{{pertanyaan}}'}</code>. Kosongkan kalau
                    soalnya ditulis langsung di template.
                  </>
                ) : (
                  <>
                    Tes awal sebelum psikotes. Boleh <strong>kosong</strong> — lowongan tanpa
                    prescreening melewati tahap Lolos CV, apa pun SoW-nya.
                  </>
                )}
              </p>

              {pilihanPrescreening.length === 0 ? (
                <p className={kotakKosong}>
                  Pustaka prescreening masih kosong. Susun dulu di tab <strong>Prescreening</strong>{' '}
                  kalau lowongan ini memang perlu tes awal.
                </p>
              ) : (
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {pilihanPrescreening.map((f) => {
                    const urutan = isi.prescreeningIds.indexOf(f.akarId);
                    const dicentang = urutan >= 0;
                    return (
                      <KartuPilih
                        key={f.akarId}
                        dicentang={dicentang}
                        urutan={urutan}
                        total={isi.prescreeningIds.length}
                        judul={f.judul}
                        keterangan={
                          f.versiAktif === null
                            ? 'belum terbit — akan dilewati'
                            : `v${f.versiAktif} berlaku`
                        }
                        peringatan={f.versiAktif === null}
                        onToggle={() =>
                          ubah({
                            prescreeningIds: dicentang
                              ? isi.prescreeningIds.filter((x) => x !== f.akarId)
                              : [...isi.prescreeningIds, f.akarId],
                          })
                        }
                        onGeser={(arah) =>
                          ubah({ prescreeningIds: geser(isi.prescreeningIds, urutan, urutan + arah) })
                        }
                      />
                    );
                  })}
                </div>
              )}
            </div>
              </div>
            </section>

            {/* ===== KIRIMAN 2 — Psikotes ===== */}
            <section className="rounded-xl border border-zinc-200 bg-white">
              <div className="flex items-start gap-3 border-b border-zinc-100 bg-zinc-50/70 px-4 py-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-brand-600 text-label font-bold tabular-nums text-white">2</span>
                <div>
                  <p className="text-isi font-semibold text-tinta">Link psikotes</p>
                  <p className="mt-0.5 text-label text-tinta-redup">Dikirim dari tab Psikotes — kosong berarti tahap psikotes dilewati</p>
                </div>
              </div>
              <div className="space-y-5 p-4">
            {/* 4 · Tes */}
            <div>
              <p className={labelIsian}>Paket tes psikometri</p>
              <p className={catatan}>
                Tes yang dikerjakan pelamar lowongan ini, beserta urutannya. Tombol{' '}
                <strong>Kirim link psikotes</strong> membacanya dari sini dan tidak menanyakannya lagi.
              </p>

              {pilihanTest.length === 0 ? (
                <p className={kotakKosong}>Belum ada test yang terdaftar.</p>
              ) : (
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {pilihanTest.map((t) => {
                    const urutan = isi.testCodes.indexOf(t.kode);
                    const dicentang = urutan >= 0;
                    return (
                      <KartuPilih
                        key={t.kode}
                        dicentang={dicentang}
                        urutan={urutan}
                        total={isi.testCodes.length}
                        judul={sebutanTesHrd(t.nama, t.kode)}
                        /**
                         * Kode test TIDAK ditampilkan (2 September 2026,
                         * permintaan HRD). Ia nama untuk mesin — `KRAEPELIN_KOTAK`
                         * membuat kartu ini berbunyi "Tes Kraepelin ·
                         * KRAEPELIN_KOTAK", dan "_kotak" itu tidak berarti apa pun
                         * bagi yang memilih paket tes: bagi HRD memang cuma ada
                         * satu Tes Kraepelin. Kodenya tetap tampil di
                         * `/hrd/tes`, tempat ia memang dibutuhkan — itu argumen
                         * `npm run tes:aktif -- --kode`.
                         */
                        // Koma, bukan titik: "12,5 menit". Angkanya lama
                        // pengerjaan, bukan batas luar server.
                        keterangan={`${String(t.menit).replace('.', ',')} menit${t.aktif ? '' : ' · sedang dimatikan'}`}
                        peringatan={!t.aktif}
                        onToggle={() =>
                          ubah({
                            testCodes: dicentang
                              ? isi.testCodes.filter((x) => x !== t.kode)
                              : [...isi.testCodes, t.kode],
                          })
                        }
                        onGeser={(arah) =>
                          ubah({ testCodes: geser(isi.testCodes, urutan, urutan + arah) })
                        }
                      />
                    );
                  })}
                </div>
              )}

              {isi.testCodes.some((k) => pilihanTest.find((t) => t.kode === k)?.aktif === false) && (
                <p className={kotakAmber}>
                  Ada tes di paket ini yang sedang <strong>dimatikan</strong>. Tes yang dimatikan
                  tidak bisa dikirim ke kandidat — pembuatan link akan menolaknya. Nyalakan tesnya,
                  atau keluarkan dari paket.
                </p>
              )}
            </div>
              </div>
            </section>

            {/* ===== KIRIMAN 3 — Tes teknis ===== */}
            <section className="rounded-xl border border-zinc-200 bg-white">
              <div className="flex items-start gap-3 border-b border-zinc-100 bg-zinc-50/70 px-4 py-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-brand-600 text-label font-bold tabular-nums text-white">3</span>
                <div>
                  <p className="text-isi font-semibold text-tinta">Link tes teknis</p>
                  <p className="mt-0.5 text-label text-tinta-redup">Dikirim setelah kandidat lolos psikotes</p>
                </div>
              </div>
              <div className="space-y-5 p-4">
            {/* 3 · Ujian tulis */}
            <div>
              <p className={labelIsian}>Ujian tulis (boleh beberapa, urut)</p>
              <p className={catatan}>
                Boleh <strong>kosong</strong> — sebagian besar lowongan memang tidak diuji tertulis,
                dan kandidatnya tercatat begitu apa adanya. Dikirim sebagai tautan tersendiri
                dari tab Tes teknis.
              </p>

              {pilihanUjian.length === 0 ? (
                <p className={kotakKosong}>
                  Pustaka ujian masih kosong. Susun dulu di tab <strong>Ujian tulis</strong> kalau
                  lowongan ini memang perlu diuji.
                </p>
              ) : (
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {pilihanUjian.map((f) => {
                    const urutan = isi.ujianIds.indexOf(f.akarId);
                    const dicentang = urutan >= 0;
                    return (
                      <KartuPilih
                        key={f.akarId}
                        dicentang={dicentang}
                        urutan={urutan}
                        total={isi.ujianIds.length}
                        judul={f.judul}
                        keterangan={
                          f.versiAktif === null
                            ? 'belum terbit — akan dilewati'
                            : `v${f.versiAktif} berlaku`
                        }
                        peringatan={f.versiAktif === null}
                        onToggle={() =>
                          ubah({
                            ujianIds: dicentang
                              ? isi.ujianIds.filter((x) => x !== f.akarId)
                              : [...isi.ujianIds, f.akarId],
                          })
                        }
                        onGeser={(arah) =>
                          ubah({ ujianIds: geser(isi.ujianIds, urutan, urutan + arah) })
                        }
                      />
                    );
                  })}
                </div>
              )}

              {isi.ujianIds.some(
                (a) => pilihanUjian.find((x) => x.akarId === a)?.versiAktif === null,
              ) && (
                <p className={kotakAmber}>
                  Ada ujian yang <strong>belum punya versi terbit</strong>. Ujian itu{' '}
                  <strong>dilewati</strong>, bukan menghalangi — tautannya tetap terbit tanpa
                  bagian ujiannya, dan yang dilewati disebutkan namanya saat tautan dibuat.
                </p>
              )}
            </div>

              </div>
            </section>

            {/* ===== KIRIMAN 4 — Form data diri ===== */}
            <section className="rounded-xl border border-zinc-200 bg-white">
              <div className="flex items-start gap-3 border-b border-zinc-100 bg-zinc-50/70 px-4 py-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-brand-600 text-label font-bold tabular-nums text-white">4</span>
                <div>
                  <p className="text-isi font-semibold text-tinta">Link form data diri</p>
                  <p className="mt-0.5 text-label text-tinta-redup">Dikirim bersama undangan interview — tanpa SoW sejak 20 Oktober 2026</p>
                </div>
              </div>
              <div className="space-y-5 p-4">
            {/* 2 · Form */}
            <div>
              <p className={labelIsian}>Form data diri (boleh beberapa)</p>
              <p className={catatan}>
                Boleh <strong>kosong</strong>: empat isian baku — nama, jenjang jabatan, posisi,
                email — selalu ikut. Kandidat tetap menerima <strong>satu tautan</strong>; angka di
                dalam kotaknya urutan tampil.
              </p>

              {pilihanForm.length === 0 ? (
                <p className={kotakKosong}>
                  Pustaka form masih kosong. Tautannya tetap sah — isinya empat isian baku.
                </p>
              ) : (
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {pilihanForm.map((f) => {
                    const urutan = isi.formIds.indexOf(f.akarId);
                    const dicentang = urutan >= 0;
                    return (
                      <KartuPilih
                        key={f.akarId}
                        dicentang={dicentang}
                        urutan={urutan}
                        total={isi.formIds.length}
                        judul={f.judul}
                        keterangan={
                          f.versiAktif === null
                            ? 'belum terbit — akan dilewati'
                            : `v${f.versiAktif} berlaku`
                        }
                        peringatan={f.versiAktif === null}
                        onToggle={() =>
                          ubah({
                            formIds: dicentang
                              ? isi.formIds.filter((x) => x !== f.akarId)
                              : [...isi.formIds, f.akarId],
                          })
                        }
                        onGeser={(arah) =>
                          ubah({ formIds: geser(isi.formIds, urutan, urutan + arah) })
                        }
                      />
                    );
                  })}
                </div>
              )}

              {isi.formIds.some(
                (a) => pilihanForm.find((x) => x.akarId === a)?.versiAktif === null,
              ) && (
                <p className={kotakAmber}>
                  Ada form yang <strong>belum punya versi terbit</strong>. Form itu{' '}
                  <strong>dilewati</strong>, bukan menghalangi — tautannya tetap terbit, dan yang
                  dilewati disebutkan namanya saat tautan dibuat.
                </p>
              )}
            </div>

              </div>
            </section>


            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-100 pt-4">
              {berubah && (
                <button
                  onClick={() => buangDraf(terpilih.id)}
                  className={kelasTombol('sekunder', 'sedang')}
                >
                  Kembalikan
                </button>
              )}
              <button
                onClick={simpan}
                disabled={busy || !berubah}
                className={kelasTombol('utama', 'sedang')}
              >
                {busy
                  ? 'Menyimpan…'
                  : berubah
                    ? 'Simpan & terapkan pemetaan'
                    : 'Tidak ada perubahan'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* --- Ringkasan --- */}
      <div className="lg:col-span-1">
        <div className="sticky top-[72px] space-y-4 rounded-xl border border-brand-800 bg-brand-900 p-5 text-white shadow-kartu">
          <div>
            <h3 className="text-label font-bold uppercase tracking-label text-brand-300">
              Yang diterima pelamar
            </h3>
            {terpilih ? (
              <p className="mt-1 text-isi font-bold text-white">{terpilih.nama}</p>
            ) : (
              <p className="mt-1 text-meta text-white/60">Pilih lowongan di sebelah kiri.</p>
            )}
          </div>

          {terpilih && isi && (
            <>
              <dl className="space-y-4 border-t border-white/10 pt-4 text-meta">
                <div className="space-y-3 border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                  <p className="text-label font-bold uppercase tracking-label text-brand-300">
                    {lewatWa ? 'Tahap Lolos CV · prescreening lewat WhatsApp' : 'Tahap Lolos CV · prescreening + SoW'}
                  </p>
                {lewatWa ? (
                <Ringkas nomor="1" judul="Template WhatsApp">
                  {isi.templateWa.trim() === '' ? (
                    <span className="text-white/50">Belum ada template — tahap Lolos CV dilewati.</span>
                  ) : (
                    <>
                      Terisi
                      {memakaiPertanyaan(isi.templateWa)
                        ? ` · memakai {{pertanyaan}} (${isi.prescreeningIds.length} soal pustaka)`
                        : ' · soal ditulis langsung di pesan'}
                      {(masalahTemplate.length > 0 || pertanyaanTanpaSoal) && (
                        <span className="text-amber-300"> ⚠ perlu dibetulkan</span>
                      )}
                    </>
                  )}
                </Ringkas>
                ) : (
                <>
                <Ringkas nomor="1" judul="SoW">
                  {naskahDipilih ? (
                    <>
                      {naskahDipilih.judul}
                      {naskahDipilih.versiAktif === null && (
                        <span className="text-amber-300"> ⚠ belum terbit</span>
                      )}
                    </>
                  ) : (
                    <span className="text-white/50">Tanpa SoW.</span>
                  )}
                </Ringkas>
                <Ringkas nomor="1" judul={`Prescreening (${isi.prescreeningIds.length})`}>
                  {isi.prescreeningIds.length === 0 ? (
                    <span className="text-white/50">
                      Tanpa prescreening — tahap Lolos CV dilewati.
                    </span>
                  ) : (
                    isi.prescreeningIds.map((a, i) => {
                      const f = pilihanPrescreening.find((x) => x.akarId === a);
                      return (
                        <p key={a}>
                          {i + 1}. {f?.judul ?? a}
                          {f?.versiAktif === null && (
                            <span className="text-amber-300"> ⚠ dilewati</span>
                          )}
                        </p>
                      );
                    })
                  )}
                </Ringkas>
                </>
                )}
                </div>

                <div className="space-y-3 border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                  <p className="text-label font-bold uppercase tracking-label text-brand-300">Tahap Psikotes · link psikotes</p>
                <Ringkas nomor="2" judul={`Paket tes (${isi.testCodes.length})`}>
                  {isi.testCodes.length === 0 ? (
                    <span className="text-white/50">Tanpa psikotes — tahap ini dilewati.</span>
                  ) : (
                    isi.testCodes.map((k, i) => {
                      const t = pilihanTest.find((x) => x.kode === k);
                      return (
                        <p key={k}>
                          {i + 1}. {t ? sebutanTesHrd(t.nama, t.kode) : k}
                          {t && !t.aktif && <span className="text-amber-300"> ⚠ dimatikan</span>}
                        </p>
                      );
                    })
                  )}
                </Ringkas>
                </div>

                <div className="space-y-3 border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                  <p className="text-label font-bold uppercase tracking-label text-brand-300">Setelah lolos psikotes · link tes teknis</p>
                <Ringkas nomor="3" judul={`Ujian tulis (${isi.ujianIds.length})`}>
                  {isi.ujianIds.length === 0 ? (
                    // Ditulis apa adanya, bukan dikosongkan: "tidak diuji" adalah
                    // keterangan yang dibaca HRD berbulan-bulan kemudian, dan
                    // baris kosong tidak bisa membedakannya dari "lupa dipasang".
                    <span className="text-white/50">Lowongan ini tidak memakai ujian tulis.</span>
                  ) : (
                    isi.ujianIds.map((a, i) => {
                      const f = pilihanUjian.find((x) => x.akarId === a);
                      return (
                        <p key={a}>
                          {i + 1}. {f?.judul ?? a}
                          {f?.versiAktif === null && (
                            <span className="text-amber-300"> ⚠ dilewati</span>
                          )}
                        </p>
                      );
                    })
                  )}
                </Ringkas>
                </div>

                <div className="space-y-3 border-t border-white/10 pt-3 first:border-t-0 first:pt-0">
                  <p className="text-label font-bold uppercase tracking-label text-brand-300">Bersama undangan interview · link form data diri</p>
                <Ringkas nomor="4" judul={`Form data diri (${isi.formIds.length})`}>
                  {isi.formIds.length === 0 ? (
                    <span className="text-white/50">Tidak ada — empat isian baku tetap ikut.</span>
                  ) : (
                    isi.formIds.map((a, i) => {
                      const f = pilihanForm.find((x) => x.akarId === a);
                      return (
                        <p key={a}>
                          {i + 1}. {f?.judul ?? a}
                          {f?.versiAktif === null && (
                            <span className="text-amber-300"> ⚠ dilewati</span>
                          )}
                        </p>
                      );
                    })
                  )}
                </Ringkas>
                </div>
              </dl>

              {isi.testCodes.length > 0 && (
                <p className="border-t border-white/10 pt-3 text-label text-white/70">
                  Perkiraan total pengerjaan{' '}
                  <strong className="tabular-nums text-white">
                    {isi.testCodes.reduce(
                      (n, k) => n + (pilihanTest.find((t) => t.kode === k)?.menit ?? 0),
                      0,
                    )}{' '}
                    menit
                  </strong>
                  .
                </p>
              )}

              {berubah && (
                <p className="rounded-lg bg-amber-400/15 px-3 py-2 text-label leading-relaxed text-amber-200">
                  Ini <strong>belum tersimpan</strong>. Yang diterima kandidat masih pemetaan yang
                  lama sampai tombol Simpan ditekan.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Satu baris bernomor di kartu ringkasan. */
function Ringkas({
  nomor,
  judul,
  children,
}: {
  nomor: string;
  judul: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-2.5">
      <dt className="mt-0.5 shrink-0 text-meta font-bold text-brand-300">{nomor}.</dt>
      <dd className="min-w-0 space-y-0.5">
        <p className="font-bold text-white">{judul}</p>
        <div className="text-label leading-relaxed text-white/70">{children}</div>
      </dd>
    </div>
  );
}

/**
 * Satu kotak pilihan yang sekaligus menampilkan nomor urutnya.
 *
 * Urutan dan pilihan disatukan di satu kotak dengan sengaja: pada bentuk
 * "centang di atas, daftar urut di bawah", satu hal yang sama muncul dua kali di
 * layar, dan yang menekan tombol ✕ di daftar bawah lalu mencari centangnya yang
 * masih menyala berhenti percaya pada keduanya.
 *
 * Mockup hanya mencentang tanpa urutan — di sana datanya memang tidak berurutan.
 * Di aplikasi ini urutan form dan tes ikut tersimpan dan benar-benar menentukan
 * apa yang dilihat kandidat, jadi ia harus terbaca dari kotaknya.
 */
function KartuPilih({
  dicentang,
  urutan,
  total,
  judul,
  keterangan,
  peringatan,
  onToggle,
  onGeser,
}: {
  dicentang: boolean;
  /** Posisi dalam daftar terpilih, atau -1. */
  urutan: number;
  total: number;
  judul: string;
  keterangan: string;
  peringatan: boolean;
  onToggle: () => void;
  onGeser: (arah: -1 | 1) => void;
}) {
  return (
    <div
      className={`flex items-start gap-3 rounded-lg border px-3 py-3 transition ${
        dicentang
          ? 'border-brand-600 bg-brand-25'
          : 'border-zinc-200 bg-zinc-50 hover:bg-zinc-100'
      }`}
    >
      <button
        onClick={onToggle}
        aria-pressed={dicentang}
        className="flex min-w-0 flex-1 items-start gap-3 text-left"
      >
        <span
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-label font-bold tabular-nums ${
            dicentang
              ? 'bg-brand-600 text-white'
              : 'border border-zinc-300 bg-white text-transparent'
          }`}
        >
          {dicentang ? urutan + 1 : '·'}
        </span>
        <span className="min-w-0 space-y-0.5">
          <span
            className={`block truncate text-meta font-bold leading-snug ${
              dicentang ? 'text-brand-800' : 'text-zinc-700'
            }`}
          >
            {judul}
          </span>
          <span className={`block text-label ${peringatan ? 'text-amber-700' : 'text-zinc-400'}`}>
            {peringatan && '⚠ '}
            {keterangan}
          </span>
        </span>
      </button>

      {dicentang && total > 1 && (
        <span className="flex shrink-0 flex-col gap-1">
          <button
            onClick={() => onGeser(-1)}
            disabled={urutan === 0}
            aria-label={`Naikkan ${judul}`}
            className={geserKecil}
          >
            ▲
          </button>
          <button
            onClick={() => onGeser(1)}
            disabled={urutan === total - 1}
            aria-label={`Turunkan ${judul}`}
            className={geserKecil}
          >
            ▼
          </button>
        </span>
      )}
    </div>
  );
}
