'use client';

/**
 * Isi jendela Detail kandidat (mockup M-02 · M-03a–g · M-05, 27 Nov 2026).
 *
 * Susunannya sama di setiap tahap — kotak status (tertutup/cadangan) · Kontak ·
 * blok tahap · Dokumen kandidat · "Riwayat & lainnya" — supaya HRD tahu di mana
 * mencari tanpa membaca jendelanya dari atas setiap kali. Yang berganti per
 * tahap cuma blok tahapnya.
 *
 * TIDAK memanggil server sendiri: seluruh isinya dari baris lamaran yang sudah
 * termuat (dan isi email yang dibaca LamaranList saat jendelanya dibuka). Tombol
 * tahap BUKAN tombol baru — LamaranList menyerahkan tombol utama yang sama
 * dengan baris tabel (`tindakanBaris`), jadi aturan "kapan boleh" tetap satu.
 */

import Link from 'next/link';
import { useState } from 'react';
import { tabLamaranLabel } from '@/lib/labels';
import { GarisWaktuLamaran } from './GarisWaktuLamaran';
import { LABEL_ALASAN_TIDAK_LOLOS } from '@/lib/alasan-tidak-lolos';
import { LABEL_SUMBER, sebutanSumber } from '@/lib/sumber-lamaran';
import { LABEL_LENCANA } from '@/lib/lencana-tes';
import { IconCentang, IconJam, IconLamaran, IconSurat, IconTes, IconUnduh } from '../_ui/Icons';
import { tombolJendelaKecil, KELAS_TAUTAN_JENDELA } from '../_ui/PolaJendela';
import type { LamaranItem } from './LamaranList';

const WIB = 'Asia/Jakarta';
const tgl = (s: string) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: WIB }).format(new Date(s));
const tglJam = (s: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: WIB }).format(new Date(s));
const hariJam = (s: string) =>
  new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: WIB,
  }).format(new Date(s)) +
  ' · ' +
  new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: WIB }).format(new Date(s)) +
  ' WIB';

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
};

export function DetailKandidat({
  it,
  isiEmail,
  tombolTahap,
  tombolStatus,
  aksi,
  riwayat,
  gantiLink,
  lamaranLain,
}: {
  it: LamaranItem;
  /** undefined = sedang dimuat; 'GAGAL'; null = tanpa isi; teks. */
  isiEmail: string | null | 'GAGAL' | undefined;
  /** Tombol utama tahap (dari `tindakanBaris`), sudah menutup jendela ini saat ditekan. */
  tombolTahap: React.ReactNode | null;
  /** Pembatal keadaan tertutup (Batalkan cadangan / mengundurkan diri). */
  tombolStatus: React.ReactNode | null;
  aksi: DokumenAksi;
  riwayat: React.ReactNode | null;
  gantiLink: React.ReactNode | null;
  lamaranLain: React.ReactNode | null;
}) {
  const awalProses = it.tab === 'BELUM_SCREENING' || it.tab === 'LOLOS_CV';
  // Isi email di atas hanya untuk lamaran yang memang datang lewat email.
  const emailDiAtas = awalProses && it.source === 'EMAIL';
  // Riwayat baru digambar (dan dimuat) saat lipatannya dibuka.
  const [bukaLipat, setBukaLipat] = useState(false);
  const tahap = blokTahap(it);
  const status = kotakStatus(it);
  // Catatan HRD yang isinya sama dengan alasan di kotak status tidak diulang.
  const catatan = it.note && !(status?.isi ?? '').includes(it.note.trim()) ? it.note : null;

  return (
    <div className="space-y-5">
      {status && (
        <div>
          <div className={`rounded-xl border px-4 py-3 ${status.kelas}`}>
            <p className={`m-0 text-dasar font-semibold ${status.judulKelas}`}>{status.judul}</p>
            {status.isi && <p className="m-0 mt-1 text-isi text-jendela-isi">{status.isi}</p>}
          </div>
          {tombolStatus && <div className="mt-2 flex justify-end">{tombolStatus}</div>}
        </div>
      )}

      <Bagian judul="Kontak">
        <dl className="grid gap-3 sm:grid-cols-3">
          <Isian label="Email">
            <span className="block truncate" title={it.applicantEmail}>
              {it.applicantEmail}
            </span>
          </Isian>
          <Isian label="No. HP / WhatsApp">
            {it.phone ?? <span className="text-jendela-samar">tidak tercatat</span>}
          </Isian>
          <Isian label="Melamar">{tglJam(it.receivedAt)}</Isian>
        </dl>
      </Bagian>

      {it.tab === 'BELUM_SCREENING' && (it.subject || it.positionApplied) && (
        <Bagian judul="Lamaran">
          <AsalLamaran it={it} tanpaMasuk />
        </Bagian>
      )}

      {tahap.map((b) => (
        <Bagian key={b.judulBagian} judul={b.judulBagian}>
          <KartuBaris ikon={b.ikon} judul={b.judul} sub={b.sub} redup={b.redup} aksi={b.pakaiTombol ? tombolTahap : null} />
        </Bagian>
      ))}

      {emailDiAtas && (
        <Bagian judul="Isi email">
          <IsiEmail it={it} isi={isiEmail} />
        </Bagian>
      )}

      <Bagian judul="Dokumen kandidat">
        <Dokumen it={it} aksi={aksi} />
      </Bagian>

      {lamaranLain}

      <details
        onToggle={(e) => setBukaLipat((e.target as HTMLDetailsElement).open)}
        className="group rounded-xl border border-jendela-garis-bagian"
      >
        <summary className="cursor-pointer select-none list-none px-4 py-3 text-isi font-medium text-jendela-abu hover:text-jendela-teks">
          <span className="mr-1.5 inline-block transition group-open:rotate-90">▸</span>
          Riwayat &amp; lainnya
        </summary>
        <div className="space-y-5 border-t border-jendela-garis-bagian px-4 py-4">
          {bukaLipat && (
            <div>
              <JudulKecil>Riwayat</JudulKecil>
              <GarisWaktuLamaran lamaranId={it.id} />
            </div>
          )}
          {/* Catatan tindakan sesi (review_logs + perpanjang link) menyebut NAMA HRD dan
              isi catatannya — pelengkap garis waktu, yang sengaja tanpa nama. */}
          {riwayat && bukaLipat && (
            <details className="group/catatan">
              <summary className="cursor-pointer select-none list-none text-label font-semibold uppercase tracking-label text-soil-700">
                <span className="mr-1 inline-block transition group-open/catatan:rotate-90">▸</span>
                Catatan tindakan
              </summary>
              <div className="mt-2">{riwayat}</div>
            </details>
          )}
          <div>
            <JudulKecil>Asal lamaran</JudulKecil>
            <AsalLamaran it={it} />
            {!emailDiAtas && (
              <div className="mt-3">
                <p className="m-0 mb-1 text-meta text-jendela-abu">Isi email</p>
                <IsiEmail it={it} isi={isiEmail} />
              </div>
            )}
          </div>
          {catatan && (
            <div>
              <JudulKecil>Catatan HRD</JudulKecil>
              <p className="m-0 whitespace-pre-line text-isi text-jendela-isi">{catatan}</p>
            </div>
          )}
          {it.testSessionId && (
            // 9j Tahap 9: halaman sesi (penawaran, masuk kerja, hasil per tahap) tetap
            // bisa dibuka dari Detail kandidat di tahap mana pun.
            <p className="m-0 text-isi">
              <Link href={`/hrd/sessions/${it.testSessionId}?dari=lamaran`} className={KELAS_TAUTAN_JENDELA}>
                Buka halaman sesi ↗
              </Link>
            </p>
          )}
          {gantiLink}
        </div>
      </details>
    </div>
  );
}

/* ── Blok tahap ───────────────────────────────────────────────────────────── */

type Blok = {
  judulBagian: string;
  ikon: React.ReactNode;
  judul: React.ReactNode;
  sub: React.ReactNode | null;
  /** Hanya satu blok yang membawa tombol utama tahap. */
  pakaiTombol: boolean;
  redup?: boolean;
};

const HASIL_INTERVIEW: Record<'PASSED' | 'FAILED' | 'NEXT_ROUND' | 'NO_SHOW', string> = {
  PASSED: 'Lolos',
  FAILED: 'Tidak lolos',
  NEXT_ROUND: 'Perlu interview lanjutan',
  NO_SHOW: 'Tidak hadir',
};

function blokTahap(it: LamaranItem): Blok[] {
  const st = it.sesudahTes;
  const ikonJam = <IconJam className="h-4 w-4" />;
  const blokInterview = (pakaiTombol: boolean): Blok => {
    const iv = it.interview;
    const penilai = it.penilaian && it.penilaian.total > 0 ? `${it.penilaian.isi} dari ${it.penilaian.total} penilai mengisi` : null;
    if (!st?.interviewAt) {
      return { judulBagian: 'Interview', ikon: ikonJam, judul: 'Belum dijadwalkan', sub: null, pakaiTombol };
    }
    const lewat = new Date(st.interviewAt).getTime() + st.interviewMinutes * 60_000 < Date.now();
    const hasil = st.interviewOutcome ? `Hasil: ${HASIL_INTERVIEW[st.interviewOutcome]}` : null;
    return {
      judulBagian: 'Interview',
      ikon: ikonJam,
      judul: `${lewat ? 'Selesai · ' : ''}${hariJam(st.interviewAt)}`,
      sub: [lewat ? hasil : [iv?.jenis === 'ONLINE' ? 'Online' : iv?.jenis === 'OFFLINE' ? 'Tatap muka' : iv?.jenis, iv?.lokasi].filter(Boolean).join(' · ') || null, penilai].filter(Boolean).join(' · ') || null,
      pakaiTombol,
    };
  };

  switch (it.tab) {
    case 'LOLOS_CV': {
      const p = it.prescreening;
      let judul = 'Belum dikirim';
      let sub: string | null = null;
      if (it.prescreeningLewatWa) {
        judul = it.waDibukaPada ? `WhatsApp dibuka ${tglJam(it.waDibukaPada)}` : 'Dikirim lewat WhatsApp';
        sub = 'Jawaban ada di WhatsApp, tidak tercatat di aplikasi';
      } else if (p && p.agreedAt) {
        judul = `Dijawab ${tglJam(p.agreedAt)}`;
        sub = [
          'Lewat aplikasi',
          it.pilihanGanda ? `pilihan ganda ${it.pilihanGanda.benar} dari ${it.pilihanGanda.dari} benar` : null,
          it.adaSow ? (p.status === 'SETUJU' ? 'SoW disetujui' : 'SoW tidak disetujui') : null,
        ]
          .filter(Boolean)
          .join(' · ');
      } else if (p && p.declinedAt) {
        judul = `Dijawab ${tglJam(p.declinedAt)}`;
        sub = it.adaSow ? 'SoW tidak disetujui' : null;
      } else if (p) {
        judul = p.firstAccessAt ? 'Dibuka kandidat, belum dijawab' : 'Terkirim, menunggu kandidat';
        sub = `Link berlaku sampai ${tglJam(p.expiresAt)}`;
      }
      const dijawab = !it.prescreeningLewatWa && !!p && !!(p.agreedAt || p.declinedAt);
      return [
        {
          judulBagian: 'Prescreening',
          ikon: dijawab ? <IconCentang className="h-4 w-4" /> : <IconSurat className="h-4 w-4" />,
          judul,
          sub,
          pakaiTombol: true,
          redup: !p && !it.prescreeningLewatWa,
        },
      ];
    }
    case 'PSIKOTES':
    case 'TES_TEKNIS': {
      const kata = it.lencana ? LABEL_LENCANA[it.lencana] : 'Belum dikirim';
      const jumlah = it.tesTotal > 0 ? ` · ${it.tesSelesai} dari ${it.tesTotal} tes selesai` : '';
      return [
        {
          judulBagian: it.tab === 'PSIKOTES' ? 'Psikotes & tes teknis' : 'Tes teknis',
          ikon: <IconTes className="h-4 w-4" />,
          judul: `${kata}${jumlah}`,
          sub: it.linkDikirimPada ? `Link dikirim ${tglJam(it.linkDikirimPada)}` : null,
          pakaiTombol: true,
        },
      ];
    }
    case 'INTERVIEW':
      return [blokInterview(true)];
    case 'OFFERING':
    case 'BERGABUNG': {
      const blok: Blok[] = [];
      if (it.tab === 'BERGABUNG' && st?.onboardingStatus) {
        const KATA = { SCHEDULED: 'Hari bergabung dijadwalkan', JOINED: 'Sudah bergabung', NO_SHOW: 'Tidak datang', CANCELLED: 'Dibatalkan' };
        blok.push({
          judulBagian: 'Bergabung',
          ikon: <IconCentang className="h-4 w-4" />,
          judul: KATA[st.onboardingStatus],
          sub: null,
          pakaiTombol: true,
        });
      }
      const KATA_TAWAR = {
        PREPARED: 'Penawaran disiapkan',
        SENT: 'Dikirim · menunggu jawaban kandidat',
        ACCEPTED: 'Diterima kandidat',
        DECLINED: 'Ditolak kandidat',
        WITHDRAWN: 'Ditarik perusahaan',
      };
      blok.push({
        judulBagian: 'Penawaran',
        ikon: <IconSurat className="h-4 w-4" />,
        judul: st?.offerStatus ? KATA_TAWAR[st.offerStatus] : 'Belum disiapkan',
        sub: st?.offerPosition ? `Posisi: ${st.offerPosition}` : null,
        pakaiTombol: blok.length === 0,
      });
      blok.push(blokInterview(false));
      return blok;
    }
    default:
      return [];
  }
}

function kotakStatus(it: LamaranItem): { judul: string; isi: string | null; kelas: string; judulKelas: string } | null {
  const gugur = it.tahapKeluar ? ` di tahap ${tabLamaranLabel[it.tahapKeluar].text}` : '';
  if (it.tab === 'TIDAK_LOLOS') {
    const alasan = it.alasanTidakLolos
      ? LABEL_ALASAN_TIDAK_LOLOS[it.alasanTidakLolos]
      : (it.keluarAlasan ?? it.note ?? null);
    return {
      judul: `Tidak lolos${gugur}`,
      isi: alasan ? `Alasan: ${alasan}` : 'Alasan tidak tercatat',
      kelas: 'border-rose-200 bg-rose-50',
      judulKelas: 'text-rose-800',
    };
  }
  if (it.tab === 'CADANGAN') {
    return {
      judul: `Dicadangkan${it.tahapCadangan ? ` di tahap ${tabLamaranLabel[it.tahapCadangan].text}` : ''}`,
      isi: it.cadanganAlasan ? `Catatan: ${it.cadanganAlasan}` : null,
      kelas: 'border-soil-100 bg-soil-100/60',
      judulKelas: 'text-soil-700',
    };
  }
  if (it.tab === 'MENGUNDURKAN_DIRI') {
    const tolakTawar = it.sesudahTes?.offerStatus === 'DECLINED' && it.status !== 'MENGUNDURKAN_DIRI';
    return {
      judul: tolakTawar ? 'Menolak penawaran' : `Mengundurkan diri${gugur}`,
      isi: it.keluarAlasan ? `Alasan: ${it.keluarAlasan}` : null,
      kelas: 'border-jendela-garis-kartu bg-jendela-latar',
      judulKelas: 'text-jendela-teks',
    };
  }
  return null;
}

/* ── Dokumen kandidat ─────────────────────────────────────────────────────── */

function Dokumen({ it, aksi }: { it: LamaranItem; aksi: DokumenAksi }) {
  const baris: React.ReactNode[] = [];
  const f = it.screening;
  if (f) {
    const diisi = f.status === 'SETUJU';
    baris.push(
      <KartuBaris
        key="form"
        ikon={<IconCentang className="h-4 w-4" />}
        judul="Formulir data diri"
        sub={
          diisi && f.agreedAt
            ? `Dikirim ${tglJam(f.agreedAt)}`
            : f.firstAccessAt
              ? 'Dibuka kandidat, belum dikirim'
              : 'Terkirim, belum diisi kandidat'
        }
        redup={!diisi}
        aksi={
          diisi && aksi.lihatFormulir ? (
            <button type="button" onClick={aksi.lihatFormulir} className={tombolJendelaKecil('sekunder')}>
              Lihat jawaban
            </button>
          ) : null
        }
      />,
    );
  }
  if (it.testSessionId && it.tesSelesai > 0 && aksi.lihatHasil) {
    baris.push(
      <KartuBaris
        key="hasil"
        ikon={<IconTes className="h-4 w-4" />}
        judul="Hasil psikotes & tes teknis"
        sub={`${it.tesSelesai} dari ${it.tesTotal} tes selesai`}
        aksi={
          <button type="button" onClick={aksi.lihatHasil} className={tombolJendelaKecil('sekunder')}>
            Lihat hasil
          </button>
        }
      />,
    );
  }
  const p = it.prescreening;
  // Di tab Lolos CV prescreening sudah jadi blok tahapnya sendiri.
  if (it.tab !== 'LOLOS_CV' && p && (p.agreedAt || p.declinedAt) && !it.prescreeningLewatWa) {
    baris.push(
      <KartuBaris
        key="pre"
        ikon={<IconCentang className="h-4 w-4" />}
        judul="Prescreening"
        sub={[
          `Dijawab ${tgl((p.agreedAt ?? p.declinedAt)!)}`,
          it.pilihanGanda ? `${it.pilihanGanda.benar} dari ${it.pilihanGanda.dari} benar` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
        aksi={
          aksi.lihatPrescreening ? (
            <button type="button" onClick={aksi.lihatPrescreening} className={tombolJendelaKecil('sekunder')}>
              Lihat
            </button>
          ) : null
        }
      />,
    );
  }
  for (const a of it.attachments) {
    const alamat = `/api/hrd/lamaran/${it.id}/lampiran/${a.id}`;
    const jenis = a.filename.split('.').pop()?.toUpperCase();
    baris.push(
      <KartuBaris
        key={a.id}
        ikon={<IconLamaran className="h-4 w-4" />}
        judul={<span className="break-all">{a.filename}</span>}
        sub={[jenis, ukuran(a.sizeBytes), a.dariEmail ? 'dari email lamaran' : 'buka di sumbernya'].filter(Boolean).join(' · ')}
        aksi={
          a.dariEmail ? (
            <span className="flex items-center gap-1.5">
              <a
                href={a.bisaDilihat ? `${alamat}?tampil=1` : alamat}
                target={a.bisaDilihat ? '_blank' : undefined}
                rel={a.bisaDilihat ? 'noreferrer noopener' : undefined}
                className={tombolJendelaKecil('sekunder')}
              >
                {a.bisaDilihat ? 'Buka' : 'Unduh'}
              </a>
              {a.bisaDilihat && (
                <a
                  href={alamat}
                  title="Unduh berkas"
                  aria-label={`Unduh ${a.filename}`}
                  className="p-1 text-jendela-samar transition hover:text-jendela-hijau"
                >
                  <IconUnduh className="h-4 w-4" />
                </a>
              )}
            </span>
          ) : null
        }
      />,
    );
  }
  if (it.attachments.length === 0) {
    baris.push(
      <KartuBaris key="cv" ikon={<IconLamaran className="h-4 w-4" />} judul="CV" sub="Tidak ada lampiran" redup garisPutus aksi={null} />,
    );
  }
  return <div className="space-y-2">{baris}</div>;
}

/* ── Asal lamaran & isi email ─────────────────────────────────────────────── */

function AsalLamaran({ it, tanpaMasuk = false }: { it: LamaranItem; tanpaMasuk?: boolean }) {
  const masuk =
    it.source === 'EMAIL'
      ? `Email lamaran, ${it.importedBy ? `ditarik ${it.importedBy}` : 'ditarik otomatis'}${it.importedAt ? ` ${tglJam(it.importedAt)}` : ''}`
      : `${sebutanSumber(it.source, it.sourceLain)}, dicatat ${it.importedBy ?? 'HRD'}`;
  const sumberUrl = it.sourceUrl && /^https?:\/\//i.test(it.sourceUrl) ? it.sourceUrl : null;
  return (
    <dl className="divide-y divide-jendela-garis-bagian text-isi">
      {!tanpaMasuk && <BarisDl label="Masuk lewat">{masuk}</BarisDl>}
      <BarisDl label="Subjek email">{it.subject ?? <span className="text-jendela-samar">—</span>}</BarisDl>
      <BarisDl label="Posisi diketik">
        {it.positionApplied ?? <span className="text-jendela-samar">—</span>}
        {!it.positionId && <span className="text-jendela-abu"> · pilih posisinya saat Lolos CV</span>}
      </BarisDl>
      {sumberUrl && (
        <BarisDl label="Sumber">
          <a href={sumberUrl} target="_blank" rel="noreferrer noopener" className={KELAS_TAUTAN_JENDELA}>
            Buka di {LABEL_SUMBER[it.source]} ↗
          </a>
        </BarisDl>
      )}
    </dl>
  );
}

function IsiEmail({ it, isi }: { it: LamaranItem; isi: string | null | 'GAGAL' | undefined }) {
  const [semua, setSemua] = useState(false);
  if (isi === undefined) return <p className="m-0 text-meta text-jendela-abu">Memuat isi email…</p>;
  if (isi === 'GAGAL') return <p className="m-0 text-meta text-jendela-merah">Isi email gagal dimuat. Tutup lalu buka lagi jendela ini.</p>;
  if (!isi) {
    return (
      <p className="m-0 text-meta text-jendela-abu">
        {it.source === 'EMAIL' ? 'Surat ini tidak punya isi yang tersimpan.' : 'Lamaran ini diketik HRD, tanpa email asli.'}
      </p>
    );
  }
  const panjang = isi.length > 400 || isi.split('\n').length > 6;
  return (
    <div>
      <div className={`relative overflow-hidden rounded-xl border border-jendela-garis-kartu bg-jendela-panel ${semua || !panjang ? '' : 'max-h-32'}`}>
        <pre className="m-0 whitespace-pre-wrap p-3.5 font-sans text-isi leading-relaxed text-jendela-isi">{isi}</pre>
        {!semua && panjang && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-jendela-panel to-transparent" />
        )}
      </div>
      {panjang && (
        <button type="button" onClick={() => setSemua((v) => !v)} className={`mt-1 ${KELAS_TAUTAN_JENDELA}`}>
          {semua ? 'Ringkas' : 'Tampilkan semua'}
        </button>
      )}
    </div>
  );
}

/* ── Potongan kecil ───────────────────────────────────────────────────────── */

function JudulKecil({ children }: { children: React.ReactNode }) {
  return <p className="m-0 mb-2 text-label font-semibold uppercase tracking-label text-soil-700">{children}</p>;
}

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-jendela-garis-bagian pt-4 first:border-t-0 first:pt-0">
      <JudulKecil>{judul}</JudulKecil>
      {children}
    </section>
  );
}

function Isian({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-meta text-jendela-abu">{label}</dt>
      <dd className="m-0 mt-0.5 text-dasar text-jendela-teks">{children}</dd>
    </div>
  );
}

function BarisDl({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-0.5 py-2 sm:grid-cols-[140px_1fr]">
      <dt className="text-jendela-abu">{label}</dt>
      <dd className="m-0 min-w-0 break-words text-jendela-teks">{children}</dd>
    </div>
  );
}

function KartuBaris({
  ikon,
  judul,
  sub,
  aksi,
  redup = false,
  garisPutus = false,
}: {
  ikon: React.ReactNode;
  judul: React.ReactNode;
  sub: React.ReactNode | null;
  aksi: React.ReactNode | null;
  redup?: boolean;
  garisPutus?: boolean;
}) {
  return (
    <div
      className={`flex flex-wrap items-center gap-3 rounded-xl border px-3.5 py-3 ${garisPutus ? 'border-dashed' : ''} border-jendela-garis-kartu`}
    >
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${redup ? 'bg-jendela-inisial text-jendela-samar' : 'bg-jendela-hijau-muda text-jendela-hijau'}`}
      >
        {ikon}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`m-0 text-dasar font-medium ${redup ? 'text-jendela-abu' : 'text-jendela-teks'}`}>{judul}</p>
        {sub && <p className="m-0 mt-0.5 text-meta text-jendela-abu">{sub}</p>}
      </div>
      {aksi && <div className="shrink-0">{aksi}</div>}
    </div>
  );
}
