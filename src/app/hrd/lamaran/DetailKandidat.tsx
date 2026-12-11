'use client';

/**
 * Isi jendela Detail kandidat — skala huruf S-01 · S-02 · S-03 (27 Nov 2026),
 * menggantikan M-03/M-05 untuk huruf, jarak, dan kartu status. Isi & aturan "kapan
 * tombol muncul" tetap: tombol utama = tombol utama baris tabel (`tindakanBaris`),
 * diserahkan LamaranList, jadi aturan "kapan boleh" tetap satu.
 *
 * Susunan di setiap tahap:
 *   kartu status berwarna (penanda · judul · keterangan · tombol utama)
 *   → blok tahap pendamping (mis. Interview di Offering)
 *   → Kontak → (Lamaran & Isi email di Inbox/Lolos CV) → Dokumen kandidat
 *   → "Riwayat & lainnya" (tombol teks + ringkasan).
 * Bagian dipisah jarak 26px + satu garis tipis; TIDAK ada kotak di dalam kotak.
 *
 * Satu-satunya panggilan server sendiri: garis waktu lamaran (`/riwayat`), dibaca
 * saat jendela dibuka karena ringkasan "· N kejadian" butuh jumlahnya.
 */

import Link from 'next/link';
import { Fragment, useEffect, useState } from 'react';
import { tabLamaranLabel } from '@/lib/labels';
import { LABEL_SUMBER, sebutanSumber } from '@/lib/sumber-lamaran';
import { LABEL_LENCANA } from '@/lib/lencana-tes';
import { bacaNomor } from '@/lib/whatsapp';
import { IconCentang, IconJam, IconLamaran, IconSurat, IconTes, IconUnduh, IconPeringatan, IconKeluar } from '../_ui/Icons';
import { GARIS_BAGIAN, HURUF, KARTU_STATUS, TOMBOL_BARIS, type NadaKartuStatus } from '../_ui/SkalaHuruf';
import { GarisWaktuLamaran, type ButirRiwayatLamaran } from './GarisWaktuLamaran';
import type { LamaranItem } from './LamaranList';
import { useAlasan } from '../_ui/AlasanKonteks';
import { labelAlasan, type DaftarAlasan } from '@/lib/alasan-aturan';

const WIB = 'Asia/Jakarta';
const tgl = (s: string) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: WIB }).format(new Date(s));
const tglJam = (s: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: WIB }).format(new Date(s));
const hariJam = (s: string) =>
  `${new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: WIB }).format(new Date(s))}, ${new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: WIB }).format(new Date(s))}`;

function ukuran(b: number | null): string {
  if (b === null) return '';
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${Math.round(b / 1024)} KB`;
  return `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

export type DokumenAksi = {
  lihatFormulir?: () => void;
  lihatHasil?: () => void;
  lihatPrescreening?: () => void;
  /** Tinjau hasil langsung di tab Penilaian interview. */
  lihatPenilaian?: () => void;
};

export function DetailKandidat({
  it,
  isiEmail,
  tombolTahap,
  tombolStatus,
  aksi,
  riwayat,
  gantiLink,
  riwayatLamaran,
  masukDaftarHitam,
}: {
  /** Admin saja (putaran 4): buka jendela "Masukkan ke daftar hitam" — kandidat tidak pindah tab. */
  masukDaftarHitam?: () => void;
  it: LamaranItem;
  /** undefined = sedang dimuat; 'GAGAL'; null = tanpa isi; teks. */
  isiEmail: string | null | 'GAGAL' | undefined;
  /** Tombol utama tahap (dari `tindakanBaris`), sudah menutup jendela ini saat ditekan. */
  tombolTahap: React.ReactNode | null;
  /** Pembatal keadaan tertutup (Batalkan cadangan / mengundurkan diri). */
  tombolStatus: React.ReactNode | null;
  aksi: DokumenAksi;
  /** Catatan tindakan sesi (dengan nama HRD) — lipatan di bawah garis waktu. */
  riwayat: React.ReactNode | null;
  gantiLink: React.ReactNode | null;
  /** "Riwayat lamaran kandidat ini" (R-02) — di atas Kontak. */
  riwayatLamaran: React.ReactNode | null;
}) {
  const awalProses = it.tab === 'BELUM_SCREENING' || it.tab === 'LOLOS_CV';
  // Isi email di badan jendela hanya untuk lamaran yang memang datang lewat email.
  const emailDiAtas = awalProses && it.source === 'EMAIL';
  const [buka, setBuka] = useState(false);
  const garis = useRiwayatLamaran(it.id);
  const daftarAlasan = useAlasan();
  const status = kartuStatus(it, daftarAlasan);
  const pendamping = blokPendamping(it, aksi);
  // Catatan HRD yang isinya sama dengan keterangan kartu status tidak diulang.
  const catatan = it.note && !(status.isi ?? '').includes(it.note.trim()) ? it.note : null;
  const dokumen = daftarDokumen(it, aksi);
  const tersedia = dokumen.filter((d) => !d.redup).length;
  const tombolKartu = status.pembatal ? tombolStatus : tombolTahap;

  const ringkasLipat = [
    garis.isi ? `${garis.isi.length} kejadian` : null,
    catatan ? 'catatan HRD' : null,
    'asal lamaran',
  ]
    .filter(Boolean)
    .join(', ');

  const bagian: { kunci: string; isi: React.ReactNode }[] = [];
  for (const b of pendamping) bagian.push({ kunci: b.judul, isi: <BagianBaris blok={b} /> });
  if (riwayatLamaran) bagian.push({ kunci: 'riwayat-lamaran', isi: riwayatLamaran });
  bagian.push({
    kunci: 'kontak',
    isi: (
      <section>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h3 className={`${HURUF.judulBagian} m-0`}>Kontak</h3>
          {it.daftarHitam && (
            <span className="rounded-full bg-rose-100 px-2 py-px text-[11.5px] font-semibold text-rose-800">{it.daftarHitam}</span>
          )}
          {/* K6 (4 Desember 2026): siapa & kapan "Sudah dicek" — HANYA di sini, baris tabel tidak berubah. */}
          {it.dicekPada && (
            <span className="text-meta text-jendela-abu" data-sudah-dicek>
              ✓ Dicek {it.dicekOleh ?? 'HRD'}, {tgl(it.dicekPada)}
            </span>
          )}
          {masukDaftarHitam && (
            <button type="button" onClick={masukDaftarHitam} className="ml-auto text-isi text-jendela-hijau underline hover:text-jendela-hijau-sentuh">
              Masukkan ke blacklist
            </button>
          )}
        </div>
        <dl className="m-0 grid gap-4 sm:grid-cols-3">
          <Isian label="Email">
            <span className="block truncate" title={it.applicantEmail}>
              {it.applicantEmail}
            </span>
          </Isian>
          <Isian label="No. HP / WhatsApp">
            {it.phone ?? <span className="font-normal text-zinc-400">tidak tercatat</span>}
            {/* Review HRD 9 Desember 2026: nomor yang tidak bisa membuka WhatsApp ditandai di sini, bukan baru di jendela kirim. */}
            {it.phone && !bacaNomor(it.phone).ok && (
              <span className="ml-2 inline-block rounded-full border border-amber-200 bg-amber-50 px-2 py-px text-[11px] font-semibold text-amber-800">
                Nomor tidak terbaca
              </span>
            )}
          </Isian>
          <Isian label="Melamar">{tglJam(it.receivedAt)}</Isian>
        </dl>
      </section>
    ),
  });
  if (it.tab === 'BELUM_SCREENING' && (it.subject || it.positionApplied)) {
    bagian.push({
      kunci: 'lamaran',
      isi: (
        <section>
          <h3 className={`${HURUF.judulBagian} mb-2.5`}>Lamaran</h3>
          <AsalLamaran it={it} tanpaMasuk />
        </section>
      ),
    });
  }
  if (emailDiAtas) {
    bagian.push({
      kunci: 'email',
      isi: (
        <section>
          <h3 className={`${HURUF.judulBagian} mb-2.5`}>Isi email</h3>
          <IsiEmail it={it} isi={isiEmail} />
        </section>
      ),
    });
  }
  bagian.push({
    kunci: 'dokumen',
    isi: (
      <section>
        <div className="mb-1.5 flex items-baseline gap-2">
          <h3 className={HURUF.judulBagian}>Dokumen kandidat</h3>
          <span className={HURUF.jumlah}>{tersedia > 0 ? `${tersedia} tersedia` : 'belum ada'}</span>
        </div>
        <div>
          {dokumen.map((d, i) => (
            <BarisDokumen key={d.kunci} dok={d} terakhir={i === dokumen.length - 1} />
          ))}
        </div>
      </section>
    ),
  });

  return (
    <div className="flex flex-col gap-[26px]">
      <KartuStatus kartu={status} tombol={tombolKartu} />

      {bagian.map((b, i) => (
        <Fragment key={b.kunci}>
          {/* Kartu status → bagian pertama tanpa garis (S-01); antarbagian satu garis. */}
          {i > 0 && <div className={GARIS_BAGIAN} />}
          {b.isi}
        </Fragment>
      ))}

      <div className={GARIS_BAGIAN} />

      <div className="flex flex-col gap-[18px]">
        <button
          type="button"
          onClick={() => setBuka((v) => !v)}
          aria-expanded={buka}
          className="flex items-center gap-1.5 self-start border-0 bg-transparent p-0 text-left text-[14px] font-semibold text-brand-600 hover:text-brand-700"
        >
          <Panah bawah={buka} />
          Riwayat &amp; lainnya
          {!buka && <span className="font-normal text-zinc-500">· {ringkasLipat}</span>}
        </button>

        {buka && (
          <div className="flex flex-col gap-[22px]">
            <section>
              <h3 className={`${HURUF.judulBagian} mb-3`}>Riwayat</h3>
              <GarisWaktuLamaran isi={garis.isi} galat={garis.galat} ulang={garis.muat} tabSekarang={it.tab} />
              {/* Catatan tindakan sesi menyebut NAMA HRD & isi catatannya — pelengkap garis
                  waktu, yang sengaja tanpa nama (aturan riwayat tahap). Dilipat (keputusan
                  pemilik 27 Nov 2026). */}
              {riwayat && (
                <details className="group/catatan mt-4">
                  <summary className="flex cursor-pointer select-none list-none items-center gap-1.5 text-[13.5px] font-semibold text-zinc-600 hover:text-zinc-900">
                    <span className="inline-block transition group-open/catatan:rotate-90">
                      <Panah />
                    </span>
                    Catatan tindakan
                    <span className="font-normal text-zinc-500">· dengan nama HRD</span>
                  </summary>
                  <div className="mt-3">{riwayat}</div>
                </details>
              )}
            </section>

            <div className={GARIS_BAGIAN} />

            <section>
              <h3 className={`${HURUF.judulBagian} mb-2.5`}>Asal lamaran</h3>
              <AsalLamaran it={it} isiEmail={emailDiAtas ? null : { isi: isiEmail }} />
            </section>

            {catatan && (
              <>
                <div className={GARIS_BAGIAN} />
                <section>
                  <h3 className={`${HURUF.judulBagian} mb-2`}>Catatan HRD</h3>
                  <p className="m-0 whitespace-pre-line text-[14px] text-zinc-900">{catatan}</p>
                </section>
              </>
            )}

            {it.testSessionId && (
              // 9j Tahap 9: halaman sesi (penawaran, masuk kerja, hasil per tahap) tetap
              // bisa dibuka dari Detail kandidat di tahap mana pun.
              <p className="m-0">
                <Link
                  href={`/hrd/sessions/${it.testSessionId}?dari=lamaran`}
                  className="text-[13.5px] font-semibold text-brand-600 hover:text-brand-700"
                >
                  Buka halaman sesi ↗
                </Link>
              </p>
            )}

            {gantiLink && <div className="rounded-[10px] bg-rose-50 px-3.5 py-3">{gantiLink}</div>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Garis waktu: dibaca saat jendela dibuka ─────────────────────────────── */

function useRiwayatLamaran(lamaranId: string) {
  const [isi, setIsi] = useState<ButirRiwayatLamaran[] | null>(null);
  const [galat, setGalat] = useState(false);
  async function muat() {
    setGalat(false);
    const r = await fetch(`/api/hrd/lamaran/${lamaranId}/riwayat`).catch(() => null);
    const j = r ? ((await r.json().catch(() => ({}))) as { riwayat?: ButirRiwayatLamaran[] }) : {};
    if (!r?.ok || !j.riwayat) {
      setGalat(true);
      return;
    }
    setIsi(j.riwayat);
  }
  useEffect(() => {
    setIsi(null);
    void muat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lamaranId]);
  return { isi, galat, muat: () => void muat() };
}

/* ── Kartu status (paling atas) ──────────────────────────────────────────── */

type Kartu = {
  nada: NadaKartuStatus;
  ikon: React.ReactNode;
  penanda: string;
  judul: string;
  isi: string | null;
  /** Kartu keadaan tertutup — tombolnya pembatal (Batalkan cadangan / mundur). */
  pembatal?: boolean;
};

const HASIL_INTERVIEW: Record<'PASSED' | 'FAILED' | 'NEXT_ROUND' | 'NO_SHOW', string> = {
  PASSED: 'Lolos',
  FAILED: 'Tidak lolos',
  NEXT_ROUND: 'Perlu interview lanjutan',
  NO_SHOW: 'Tidak hadir',
};

/** Keadaan link tes yang menunggu HRD (kuning); selebihnya menunggu kandidat (hijau). */
const LENCANA_HRD = new Set(['SELESAI', 'DIJAWAB', 'BELUM_DIKIRIM', 'KEDALUWARSA', 'LINK_BARU_BELUM_DIKIRIM', 'SURAT_TERTAHAN']);

function jenisInterview(it: LamaranItem): string | null {
  const iv = it.interview;
  const jenis = iv?.jenis === 'ONLINE' ? 'Online' : iv?.jenis === 'OFFLINE' ? 'Tatap muka' : iv?.jenis;
  return [jenis, iv?.lokasi].filter(Boolean).join(' · ') || null;
}

function penilai(it: LamaranItem): string | null {
  return it.penilaian && it.penilaian.total > 0 ? `${it.penilaian.isi} dari ${it.penilaian.total} penilai mengisi` : null;
}

function kartuStatus(it: LamaranItem, daftarAlasan: DaftarAlasan): Kartu {
  const ik = (I: (p: { className?: string }) => React.ReactNode) => <I className="h-5 w-5" />;
  const gugur = it.tahapKeluar ? ` di tahap ${tabLamaranLabel[it.tahapKeluar].text}` : '';
  const st = it.sesudahTes;
  switch (it.tab) {
    case 'BELUM_SCREENING':
      return {
        nada: 'kuning',
        ikon: ik(IconLamaran),
        penanda: 'Inbox · perlu tindakan',
        judul: 'Belum discreening',
        isi: 'Baca CV dan lamarannya, lalu pindahkan ke Lolos CV atau tandai tidak lolos.',
      };
    case 'LOLOS_CV': {
      const p = it.prescreening;
      if (it.prescreeningLewatWa) {
        return {
          nada: 'hijau',
          ikon: ik(IconSurat),
          penanda: 'Prescreening · menunggu kandidat',
          judul: it.waDibukaPada ? `WhatsApp dibuka ${tglJam(it.waDibukaPada)}` : 'Dikirim lewat WhatsApp',
          isi: 'Jawaban ada di WhatsApp, tidak tercatat di aplikasi.',
        };
      }
      if (p && (p.agreedAt || p.declinedAt)) {
        return {
          nada: 'kuning',
          ikon: ik(IconCentang),
          penanda: 'Prescreening · perlu ditinjau',
          judul: `Dijawab ${tglJam((p.agreedAt ?? p.declinedAt)!)}`,
          isi:
            [
              'Lewat aplikasi',
              it.pilihanGanda ? `pilihan ganda ${it.pilihanGanda.benar} dari ${it.pilihanGanda.dari} benar` : null,
              it.adaSow ? (p.status === 'SETUJU' ? 'SoW disetujui' : 'SoW tidak disetujui') : null,
            ]
              .filter(Boolean)
              .join(' · ') + '.',
        };
      }
      if (p) {
        return {
          nada: 'hijau',
          ikon: ik(IconSurat),
          penanda: 'Prescreening · menunggu kandidat',
          judul: p.firstAccessAt ? 'Dibuka kandidat, belum dijawab' : 'Terkirim, belum dibuka',
          isi: `Link berlaku sampai ${tglJam(p.expiresAt)}.`,
        };
      }
      return {
        nada: 'kuning',
        ikon: ik(IconSurat),
        penanda: 'Lolos CV · perlu tindakan',
        judul: 'Prescreening belum dikirim',
        isi: 'Kirim prescreening, atau pindahkan langsung ke tahap berikutnya.',
      };
    }
    case 'PSIKOTES':
    case 'TES_TEKNIS': {
      const kata = it.lencana ? LABEL_LENCANA[it.lencana] : 'Belum dikirim';
      const hrd = !it.lencana || LENCANA_HRD.has(it.lencana);
      return {
        nada: hrd ? 'kuning' : 'hijau',
        ikon: ik(IconTes),
        penanda: `${it.tab === 'PSIKOTES' ? 'Psikotes & tes teknis' : 'Tes teknis'} · ${hrd ? 'perlu tindakan' : 'menunggu kandidat'}`,
        judul: kata,
        isi:
          [
            it.tesTotal > 0 ? `${it.tesSelesai} dari ${it.tesTotal} tes selesai` : null,
            it.linkDikirimPada ? `link dikirim ${tglJam(it.linkDikirimPada)}` : null,
          ]
            .filter(Boolean)
            .join(' · ') || null,
      };
    }
    case 'INTERVIEW': {
      if (!st?.interviewAt) {
        return {
          nada: 'kuning',
          ikon: ik(IconJam),
          penanda: 'Interview · perlu tindakan',
          judul: 'Belum dijadwalkan',
          isi: `${it.tesTotal > 0 && it.tesSelesai >= it.tesTotal ? 'Psikotes selesai. ' : ''}Atur jadwal, lalu undangan terkirim ke kandidat.`,
        };
      }
      const perlu = it.keadaan === 'PERLU_KEPUTUSAN' || it.keadaan === 'TIDAK_HADIR';
      return {
        nada: perlu ? 'kuning' : 'hijau',
        ikon: ik(IconJam),
        penanda: `Interview · ${perlu ? 'perlu keputusan' : 'terjadwal'}`,
        judul: hariJam(st.interviewAt),
        isi: [jenisInterview(it), penilai(it)].filter(Boolean).join(' · ') || null,
      };
    }
    case 'OFFERING': {
      const s = st?.offerStatus ?? null;
      if (s === 'SENT') {
        return {
          nada: 'hijau',
          ikon: ik(IconSurat),
          penanda: 'Penawaran · menunggu kandidat',
          judul: 'Penawaran dikirim',
          isi: `${st?.offerPosition ? `Posisi ${st.offerPosition}. ` : ''}Catat jawabannya begitu kandidat membalas.`,
        };
      }
      const KATA: Record<string, string> = {
        PREPARED: 'Disiapkan, belum dikirim',
        ACCEPTED: 'Diterima kandidat',
        DECLINED: 'Ditolak kandidat',
        WITHDRAWN: 'Ditarik perusahaan',
      };
      return {
        nada: 'kuning',
        ikon: ik(IconSurat),
        penanda: 'Penawaran · perlu tindakan',
        judul: s ? KATA[s] : 'Penawaran belum disiapkan',
        isi: s === 'ACCEPTED' ? 'Catat tanggal mulai bekerja.' : s ? (st?.offerPosition ? `Posisi ${st.offerPosition}.` : null) : 'Siapkan penawaran untuk kandidat ini.',
      };
    }
    case 'BERGABUNG': {
      const KATA = { SCHEDULED: 'Hari bergabung dijadwalkan', JOINED: 'Sudah bergabung', NO_SHOW: 'Tidak datang', CANCELLED: 'Dibatalkan' };
      return {
        nada: 'hijau',
        ikon: ik(IconCentang),
        penanda: 'Bergabung',
        judul: st?.onboardingStatus ? KATA[st.onboardingStatus] : 'Menerima penawaran',
        isi: st?.offerPosition ? `Posisi ${st.offerPosition}.` : null,
      };
    }
    case 'TIDAK_LOLOS': {
      const alasan = it.alasanTidakLolos ? labelAlasan(daftarAlasan, 'TIDAK_LOLOS', it.alasanTidakLolos) : (it.keluarAlasan ?? it.note ?? null);
      return {
        nada: 'merah',
        ikon: ik(IconPeringatan),
        penanda: 'Tidak lolos',
        judul: `Tidak lolos${gugur}`,
        isi: alasan ? `Alasan: ${alasan}` : 'Alasan tidak tercatat.',
        pembatal: true,
      };
    }
    case 'CADANGAN':
      return {
        nada: 'cokelat',
        ikon: ik(IconJam),
        penanda: 'Cadangan',
        judul: `Dicadangkan${it.tahapCadangan ? ` di tahap ${tabLamaranLabel[it.tahapCadangan].text}` : ''}`,
        isi: it.cadanganAlasan ? `Catatan: ${it.cadanganAlasan}` : null,
        pembatal: true,
      };
    case 'MENGUNDURKAN_DIRI': {
      const tolakTawar = st?.offerStatus === 'DECLINED' && it.status !== 'MENGUNDURKAN_DIRI';
      return {
        nada: 'abu',
        ikon: ik(IconKeluar),
        penanda: 'Mengundurkan diri',
        judul: tolakTawar ? 'Menolak penawaran' : `Mengundurkan diri${gugur}`,
        isi: it.keluarAlasan ? `Alasan: ${it.keluarAlasan}` : null,
        pembatal: true,
      };
    }
    default:
      // Semua tab sudah ditangani di atas; cadangan kalau ada tab baru.
      return { nada: 'abu', ikon: ik(IconLamaran), penanda: 'Tahap', judul: String(it.tab), isi: null };
  }
}

function KartuStatus({ kartu, tombol }: { kartu: Kartu; tombol: React.ReactNode | null }) {
  const w = KARTU_STATUS[kartu.nada];
  return (
    <div className={`flex flex-wrap items-center gap-3.5 rounded-xl px-[18px] py-4 ${w.latar}`}>
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[10px] bg-white ${w.ikon}`}>{kartu.ikon}</span>
      <div className="min-w-0 flex-1 basis-[200px]">
        <p className={`${HURUF.penanda} ${w.penanda}`}>{kartu.penanda}</p>
        <p className={`${HURUF.judulStatus} mt-0.5 ${w.judul}`}>{kartu.judul}</p>
        {kartu.isi && <p className={`m-0 mt-0.5 text-[13px] ${w.isi}`}>{kartu.isi}</p>}
      </div>
      {tombol && <div className="shrink-0 max-sm:ml-[54px]">{tombol}</div>}
    </div>
  );
}

/* ── Bagian pendamping (mis. Interview & Penawaran di tahap lanjut) ──────── */

type Blok = { judul: string; ikon: React.ReactNode; baris: string; ket: React.ReactNode | null; tombol: React.ReactNode | null };

function blokPendamping(it: LamaranItem, aksi: DokumenAksi): Blok[] {
  const st = it.sesudahTes;
  const blok: Blok[] = [];
  if (it.tab === 'BERGABUNG' && st?.offerStatus) {
    const KATA: Record<string, string> = { PREPARED: 'Disiapkan', SENT: 'Dikirim', ACCEPTED: 'Diterima kandidat', DECLINED: 'Ditolak kandidat', WITHDRAWN: 'Ditarik' };
    blok.push({
      judul: 'Penawaran',
      ikon: <IconSurat className="h-[17px] w-[17px]" />,
      baris: KATA[st.offerStatus],
      ket: st.offerPosition ? `Posisi ${st.offerPosition}` : null,
      tombol: null,
    });
  }
  if ((it.tab === 'OFFERING' || it.tab === 'BERGABUNG') && st?.interviewAt) {
    const lewat = new Date(st.interviewAt).getTime() + st.interviewMinutes * 60_000 < Date.now();
    blok.push({
      judul: 'Interview',
      ikon: <IconJam className="h-[17px] w-[17px]" />,
      baris: `${lewat ? 'Selesai · ' : ''}${hariJam(st.interviewAt)}`,
      ket: (
        <>
          {st.interviewOutcome ? (
            <>
              Hasil: <span className="font-semibold text-brand-800">{HASIL_INTERVIEW[st.interviewOutcome]}</span>
            </>
          ) : (
            jenisInterview(it)
          )}
          {penilai(it) && <> · {penilai(it)}</>}
        </>
      ),
      tombol:
        aksi.lihatPenilaian && (it.penilaian?.total ?? 0) > 0 ? (
          <button type="button" onClick={aksi.lihatPenilaian} className={TOMBOL_BARIS}>
            Lihat penilaian
          </button>
        ) : null,
    });
  }
  return blok;
}

function BagianBaris({ blok }: { blok: Blok }) {
  return (
    <section>
      <h3 className={`${HURUF.judulBagian} mb-2.5`}>{blok.judul}</h3>
      <div className="flex flex-wrap items-center gap-3.5">
        <IkonBaris>{blok.ikon}</IkonBaris>
        <div className="min-w-0 flex-1 basis-[170px]">
          <p className={HURUF.judulBaris}>{blok.baris}</p>
          {blok.ket && <p className={`${HURUF.keterangan} mt-0.5`}>{blok.ket}</p>}
        </div>
        {blok.tombol}
      </div>
    </section>
  );
}

/* ── Dokumen kandidat: baris daftar, bukan kartu ──────────────────────────── */

type Dok = { kunci: string; ikon: React.ReactNode; judul: React.ReactNode; ket: string | null; tombol: React.ReactNode | null; redup?: boolean };

function daftarDokumen(it: LamaranItem, aksi: DokumenAksi): Dok[] {
  const d: Dok[] = [];
  const ik = (I: (p: { className?: string }) => React.ReactNode) => <I className="h-[17px] w-[17px]" />;
  const f = it.screening;
  if (f) {
    const diisi = f.status === 'SETUJU';
    d.push({
      kunci: 'form',
      ikon: ik(IconCentang),
      judul: 'Formulir data diri (interview)',
      ket: diisi && f.agreedAt ? `Dikirim ${tglJam(f.agreedAt)}` : f.firstAccessAt ? 'dibuka kandidat, belum dikirim' : 'belum diisi kandidat',
      redup: !diisi,
      tombol:
        diisi && aksi.lihatFormulir ? (
          <button type="button" onClick={aksi.lihatFormulir} className={TOMBOL_BARIS}>
            Lihat jawaban
          </button>
        ) : null,
    });
  }
  if (it.testSessionId && it.tesSelesai > 0 && aksi.lihatHasil) {
    d.push({
      kunci: 'hasil',
      ikon: ik(IconTes),
      judul: 'Hasil psikotes & tes teknis',
      ket: `${it.tesSelesai} dari ${it.tesTotal} tes selesai`,
      tombol: (
        <button type="button" onClick={aksi.lihatHasil} className={TOMBOL_BARIS}>
          Lihat hasil
        </button>
      ),
    });
  }
  const p = it.prescreening;
  // Di tab Lolos CV prescreening sudah jadi kartu statusnya sendiri.
  if (it.tab !== 'LOLOS_CV' && p && (p.agreedAt || p.declinedAt) && !it.prescreeningLewatWa) {
    d.push({
      kunci: 'pre',
      ikon: ik(IconCentang),
      judul: 'Prescreening',
      ket: [`Dijawab ${tgl((p.agreedAt ?? p.declinedAt)!)}`, it.pilihanGanda ? `${it.pilihanGanda.benar} dari ${it.pilihanGanda.dari} benar` : null]
        .filter(Boolean)
        .join(' · '),
      tombol: aksi.lihatPrescreening ? (
        <button type="button" onClick={aksi.lihatPrescreening} className={TOMBOL_BARIS}>
          Lihat
        </button>
      ) : null,
    });
  }
  // Di Lolos CV, prescreening yang dijawab dibaca lewat tombol kartu status (Tinjau jawaban).
  for (const a of it.attachments) {
    const alamat = `/api/hrd/lamaran/${it.id}/lampiran/${a.id}`;
    const jenis = a.filename.split('.').pop()?.toUpperCase();
    d.push({
      kunci: a.id,
      ikon: ik(IconLamaran),
      judul: <span className="break-all">{a.filename}</span>,
      ket: [jenis, ukuran(a.sizeBytes), a.dariEmail ? 'dari email lamaran' : 'buka di sumbernya'].filter(Boolean).join(' · '),
      tombol: a.dariEmail ? (
        <span className="flex shrink-0 items-center gap-1.5">
          <a
            href={a.bisaDilihat ? `${alamat}?tampil=1` : alamat}
            target={a.bisaDilihat ? '_blank' : undefined}
            rel={a.bisaDilihat ? 'noreferrer noopener' : undefined}
            className={TOMBOL_BARIS}
          >
            {a.bisaDilihat ? 'Buka' : 'Unduh'}
          </a>
          {a.bisaDilihat && (
            <a href={alamat} title="Unduh berkas" aria-label={`Unduh ${a.filename}`} className="p-1 text-zinc-400 transition hover:text-brand-600">
              <IconUnduh className="h-4 w-4" />
            </a>
          )}
        </span>
      ) : null,
    });
  }
  if (it.attachments.length === 0) {
    d.push({ kunci: 'cv', ikon: ik(IconLamaran), judul: 'CV', ket: 'tidak ada lampiran', tombol: null, redup: true });
  }
  return d;
}

function BarisDokumen({ dok, terakhir }: { dok: Dok; terakhir: boolean }) {
  // Dokumen yang tidak ada: abu, satu baris, tanpa tombol (S-01 "CV — tidak ada lampiran").
  if (dok.redup) {
    return (
      <div className={`flex items-center gap-3.5 py-2.5 ${terakhir ? '' : 'border-b border-zinc-100'}`}>
        <IkonBaris redup>{dok.ikon}</IkonBaris>
        <p className="m-0 min-w-0 flex-1 text-[13.5px] text-zinc-400">
          {dok.judul} — {dok.ket}
        </p>
      </div>
    );
  }
  return (
    <div className={`flex flex-wrap items-center gap-3.5 py-3 ${terakhir ? '' : 'border-b border-zinc-100'}`}>
      <IkonBaris>{dok.ikon}</IkonBaris>
      <div className="min-w-0 flex-1 basis-[170px]">
        <p className={HURUF.judulBaris}>{dok.judul}</p>
        {dok.ket && <p className={`${HURUF.keterangan} mt-0.5`}>{dok.ket}</p>}
      </div>
      {dok.tombol}
    </div>
  );
}

/* ── Asal lamaran & isi email ─────────────────────────────────────────────── */

function AsalLamaran({
  it,
  tanpaMasuk = false,
  isiEmail = null,
}: {
  it: LamaranItem;
  tanpaMasuk?: boolean;
  /** Diisi = baris "Isi email" dilipat di balik "Tampilkan isi email" (S-03). */
  isiEmail?: { isi: string | null | 'GAGAL' | undefined } | null;
}) {
  const [tampilEmail, setTampilEmail] = useState(false);
  const masuk =
    it.source === 'EMAIL'
      ? `Email lamaran, ${it.importedBy ? `ditarik ${it.importedBy}` : 'ditarik otomatis'}${it.importedAt ? ` ${tglJam(it.importedAt)}` : ''}`
      : `${sebutanSumber(it.source, it.sourceLain)}, dicatat ${it.importedBy ?? 'HRD'}`;
  const sumberUrl = it.sourceUrl && /^https?:\/\//i.test(it.sourceUrl) ? it.sourceUrl : null;
  const kosong = <span className="text-zinc-400">—</span>;
  return (
    <dl className="m-0 grid gap-x-4 gap-y-2 text-[14px] sm:grid-cols-[170px_minmax(0,1fr)]">
      {!tanpaMasuk && <BarisDl label="Masuk lewat">{masuk}</BarisDl>}
      <BarisDl label="Subjek email">{it.subject ?? kosong}</BarisDl>
      <BarisDl label="Posisi diketik">
        {it.positionApplied ?? kosong}
        {!it.positionId && <span className="text-zinc-500"> · pilih posisinya saat Lolos CV</span>}
      </BarisDl>
      {sumberUrl && (
        <BarisDl label="Sumber">
          <a href={sumberUrl} target="_blank" rel="noreferrer noopener" className="text-[13.5px] font-semibold text-brand-600 hover:text-brand-700">
            Buka di {LABEL_SUMBER[it.source]} ↗
          </a>
        </BarisDl>
      )}
      {isiEmail && (
        <BarisDl label="Isi email">
          {it.source !== 'EMAIL' ? (
            <span className="text-zinc-500">Lamaran ini diketik HRD, tanpa email asli.</span>
          ) : tampilEmail ? (
            <div>
              <IsiEmail it={it} isi={isiEmail.isi} penuh />
              <button type="button" onClick={() => setTampilEmail(false)} className="mt-1 text-[13.5px] font-semibold text-brand-600 hover:text-brand-700">
                Sembunyikan isi email
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setTampilEmail(true)} className="p-0 text-[13.5px] font-semibold text-brand-600 hover:text-brand-700">
              Tampilkan isi email
            </button>
          )}
        </BarisDl>
      )}
    </dl>
  );
}

function IsiEmail({ it, isi, penuh = false }: { it: LamaranItem; isi: string | null | 'GAGAL' | undefined; penuh?: boolean }) {
  const [semua, setSemua] = useState(penuh);
  if (isi === undefined) return <p className={HURUF.keterangan}>Memuat isi email…</p>;
  if (isi === 'GAGAL') return <p className="m-0 text-[12.5px] text-rose-700">Isi email gagal dimuat. Tutup lalu buka lagi jendela ini.</p>;
  if (!isi) {
    return (
      <p className={HURUF.keterangan}>
        {it.source === 'EMAIL' ? 'Surat ini tidak punya isi yang tersimpan.' : 'Lamaran ini diketik HRD, tanpa email asli.'}
      </p>
    );
  }
  const panjang = isi.length > 400 || isi.split('\n').length > 6;
  return (
    <div>
      <div className={`relative overflow-hidden rounded-xl bg-zinc-50 ${semua || !panjang ? '' : 'max-h-32'}`}>
        <pre className="m-0 whitespace-pre-wrap p-3.5 font-sans text-[14px] leading-relaxed text-zinc-700">{isi}</pre>
        {!semua && panjang && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-zinc-50 to-transparent" />}
      </div>
      {panjang && !penuh && (
        <button type="button" onClick={() => setSemua((v) => !v)} className="mt-1 text-[13.5px] font-semibold text-brand-600 hover:text-brand-700">
          {semua ? 'Ringkas' : 'Tampilkan semua'}
        </button>
      )}
    </div>
  );
}

/* ── Potongan kecil ───────────────────────────────────────────────────────── */

function Panah({ bawah = false }: { bawah?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d={bawah ? 'M6 9l6 6 6-6' : 'M9 6l6 6-6 6'} />
    </svg>
  );
}

function IkonBaris({ children, redup = false }: { children: React.ReactNode; redup?: boolean }) {
  return (
    <span
      className={`grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[9px] ${redup ? 'bg-zinc-100 text-zinc-400' : 'bg-brand-100 text-brand-800'}`}
    >
      {children}
    </span>
  );
}

function Isian({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className={HURUF.label}>{label}</dt>
      <dd className={`${HURUF.isi} mt-[3px]`}>{children}</dd>
    </div>
  );
}

function BarisDl({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-[13px] text-zinc-500">{label}</dt>
      <dd className="m-0 min-w-0 break-words text-zinc-900">{children}</dd>
    </>
  );
}
