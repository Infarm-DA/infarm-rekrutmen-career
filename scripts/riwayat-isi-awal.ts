/**
 * Isi awal riwayat tahap dari data lama (M2a, 23 Oktober 2026).
 *
 *   npm run riwayat:isi-awal                         # BACA saja: laporan cakupan
 *   npm run riwayat:isi-awal -- --tulis              # staging / lokal
 *   npm run riwayat:isi-awal -- --tulis --produksi   # HANYA setelah dry-run disetujui
 *
 * Aturannya:
 *
 * - **Hanya jam yang benar-benar ada di data.** Yang tidak ada dibiarkan
 *   kosong — tidak ada satu pun jam yang ditebak. Terutama: **Lolos CV tidak
 *   punya jamnya sendiri** (`handled_at` ditimpa hampir setiap aksi, dan
 *   LOLOS_CV tidak menulis `review_logs`), jadi tidak ada baris `lolos_cv`.
 * - `sumber = 'perkiraan'`, `oleh` kosong.
 * - **Idempoten**: setiap baris punya `kunci` (`kunciPerkiraan()`), ditulis
 *   `ON CONFLICT DO NOTHING` — diulang tidak menggandakan.
 * - **Hanya kejadian SEBELUM migrasi terpasang.** Sesudahnya aksi sudah
 *   mencatat barisnya sendiri (`sumber = 'aksi'`); jam yang sama dari kolom
 *   sumbernya akan jadi baris kembar.
 * - `tahap_asal` dari arti kejadiannya; `tahap_tujuan` hanya kalau pasti
 *   (tidak lolos, mundur, cadangan, bergabung, …), selebihnya kosong.
 * - `dijadwalkan` dari `review_logs` berawalan TETAP yang ditulis kode
 *   ("Mengatur jadwal interview:", "Mengubah jadwal interview:", sejak
 *   28379d8, tidak pernah berubah; "Dipindah langsung dari Lolos CV ke
 *   interview", sejak 85c0ce0) — jamnya = `created_at` baris log itu, bukan
 *   jam yang diurai dari teksnya.
 *
 * Laporan dipisah: lamaran sungguhan vs data uji/percobaan (aturan di
 * `dataUji()`).
 */
import { pastikanSasaran } from './_sasaran';
// Pengaman produksi — sebelum kueri pertama. Lihat scripts/_sasaran.ts.
pastikanSasaran({ menulis: process.argv.includes('--tulis') });

import { PrismaClient } from '@prisma/client';
import { kunciPerkiraan, type KeadaanRiwayat } from '../src/lib/riwayat-aturan';
import type { TabLamaran } from '../src/lib/tahap';

const TULIS = process.argv.includes('--tulis');
const prisma = new PrismaClient();

type Baris = {
  applicationId: string;
  keadaan: KeadaanRiwayat;
  tahapAsal: TabLamaran | null;
  tahapTujuan: TabLamaran | null;
  terjadiPada: Date;
  jadwalPada: Date | null;
  testSessionId: string | null;
  kunci: string;
};

/**
 * Data uji/percobaan — dipisah di laporan, TETAP ikut diisi kalau --tulis.
 *
 * Nama kosong / "Tanpa nama" SENDIRIAN tidak pernah menggolongkan lamaran
 * sebagai uji: banyak pelamar sungguhan masuk tanpa nama pengirim di emailnya.
 */
function dataUji(a: { nama: string | null; email: string; lowongan: string | null }): boolean {
  const nama = (a.nama ?? '').trim();
  const email = a.email.trim().toLowerCase();
  return (
    /^(uji|contoh)\b/i.test(nama) ||
    /fiqih\s*trial/i.test(nama) ||
    /@contoh\.test$/.test(email) ||
    // Akun tim (keputusan user 23 Oktober 2026): alamat percobaan data analyst
    // dan seluruh alamat internal Infarm.
    email === 'infarmdataanalyst@gmail.com' ||
    /@infarm\.(co\.)?id$/.test(email) ||
    /posisi untuk trial/i.test(a.lowongan ?? '')
  );
}

const awalHariWib = (d: Date) => new Date(`${d.toISOString().slice(0, 10)}T00:00:00.000+07:00`);

async function main() {
  const [tabel] = await prisma.$queryRaw<{ ada: boolean }[]>`
    SELECT to_regclass('public.riwayat_tahap') IS NOT NULL AS ada`;
  let T: Date;
  if (tabel.ada) {
    const [p] = await prisma.$queryRaw<{ pada: Date | null }[]>`
      SELECT finished_at AS pada FROM _prisma_migrations
      WHERE migration_name = '20261102090000_riwayat_tahap' AND rolled_back_at IS NULL
      ORDER BY finished_at DESC LIMIT 1`;
    T = p?.pada ?? new Date();
  } else {
    if (TULIS) {
      console.error('Tabel riwayat_tahap belum ada. Pasang migrasinya dulu (db:deploy / staging:migrasi).');
      process.exit(1);
    }
    T = new Date();
  }
  const sebelumT = (d: Date | null | undefined): d is Date => d instanceof Date && d.getTime() < T.getTime();

  console.log(`Batas: kejadian sebelum ${T.toISOString()} (${tabel.ada ? 'migrasi terpasang' : 'tabel belum ada — dry-run'})`);

  // ---- Baca seluruh bahan, sekali per tabel.
  const lamaran = await prisma.$queryRaw<
    {
      id: string; nama: string | null; email: string; lowongan: string | null; status: string;
      received_at: Date; test_session_id: string | null;
      tahap_keluar: string | null; keluar_pada: Date | null;
      tahap_cadangan: string | null; cadangan_pada: Date | null;
    }[]
  >`
    SELECT a.id, a.applicant_name AS nama, a.applicant_email AS email, p.name AS lowongan, a.status::text AS status,
           a.received_at, a.test_session_id, a.tahap_keluar, a.keluar_pada, a.tahap_cadangan, a.cadangan_pada
    FROM applications a LEFT JOIN positions p ON p.id = a.position_id`;
  const tautan = await prisma.$queryRaw<
    {
      id: string; application_id: string; jenis: string; created_at: Date;
      agreed_at: Date | null; declined_at: Date | null; reviewed_at: Date | null; hasil: string | null;
    }[]
  >`
    SELECT id, application_id, jenis::text AS jenis, created_at, agreed_at, declined_at, reviewed_at,
           hasil_tinjauan::text AS hasil
    FROM screening_submissions WHERE application_id IS NOT NULL`;
  const sesi = await prisma.$queryRaw<
    {
      id: string; created_at: Date; started_at: Date | null; completed_at: Date | null;
      decided_at: Date | null; keputusan: string | null; interview_at: Date | null; jumlah_tes: number;
      outcome: string | null; outcome_at: Date | null; offer: string | null; offer_sent_at: Date | null;
      offer_responded_at: Date | null; onboarding: string | null; joined_on: Date | null;
    }[]
  >`
    SELECT s.id, s.created_at, s.started_at, s.completed_at, s.decided_at, s.hiring_decision::text AS keputusan,
           s.interview_at, (SELECT count(*)::int FROM test_attempts t WHERE t.test_session_id = s.id) AS jumlah_tes,
           h.interview_outcome::text AS outcome, h.interview_outcome_at AS outcome_at,
           h.offer_status::text AS offer, h.offer_sent_at, h.offer_responded_at,
           h.onboarding_status::text AS onboarding, h.onboarding_joined_on AS joined_on
    FROM test_sessions s LEFT JOIN hiring_progress h ON h.test_session_id = s.id
    WHERE s.simulasi = false AND s.id IN (SELECT test_session_id FROM applications WHERE test_session_id IS NOT NULL)`;
  const logJadwal = await prisma.$queryRaw<{ id: string; test_session_id: string; created_at: Date }[]>`
    SELECT id, test_session_id, created_at FROM review_logs
    WHERE test_session_id IS NOT NULL AND (
      note LIKE 'Mengatur jadwal interview:%' OR note LIKE 'Mengubah jadwal interview:%'
      OR note LIKE 'Dipindah langsung dari Lolos CV ke interview%')
    ORDER BY created_at`;

  const sesiPer = new Map(sesi.map((s) => [s.id, s]));
  const lamaranPerSesi = new Map(lamaran.filter((a) => a.test_session_id).map((a) => [a.test_session_id!, a.id]));
  const logPerSesi = new Map<string, { id: string; created_at: Date }[]>();
  for (const l of logJadwal) {
    const d = logPerSesi.get(l.test_session_id) ?? [];
    d.push(l);
    logPerSesi.set(l.test_session_id, d);
  }

  const baris: Baris[] = [];
  const dilewati: Record<string, number> = {};
  const lewat = (sebab: string) => (dilewati[sebab] = (dilewati[sebab] ?? 0) + 1);
  const tambah = (b: Omit<Baris, 'kunci'> & { asalKolom: string; idSumber: string }) => {
    if (!sebelumT(b.terjadiPada)) {
      lewat(`${b.asalKolom}: sesudah migrasi terpasang (dicatat aksinya sendiri)`);
      return;
    }
    const { asalKolom, idSumber, ...isi } = b;
    baris.push({ ...isi, kunci: kunciPerkiraan(asalKolom, idSumber, b.keadaan) });
  };

  // ---- Lamaran: diterima, keluar, cadangan.
  for (const a of lamaran) {
    tambah({
      applicationId: a.id, keadaan: 'diterima', tahapAsal: null, tahapTujuan: 'BELUM_SCREENING',
      terjadiPada: a.received_at, jadwalPada: null, testSessionId: null,
      asalKolom: 'applications.received_at', idSumber: a.id,
    });
    if (a.keluar_pada) {
      const mundur = a.status === 'MENGUNDURKAN_DIRI';
      tambah({
        applicationId: a.id, keadaan: mundur ? 'mundur' : 'tidak_lolos',
        tahapAsal: (a.tahap_keluar as TabLamaran | null) ?? null,
        tahapTujuan: mundur ? 'MENGUNDURKAN_DIRI' : 'TIDAK_LOLOS',
        terjadiPada: a.keluar_pada, jadwalPada: null, testSessionId: a.test_session_id,
        asalKolom: 'applications.keluar_pada', idSumber: a.id,
      });
    }
    if (a.cadangan_pada) {
      tambah({
        applicationId: a.id, keadaan: 'cadangan', tahapAsal: (a.tahap_cadangan as TabLamaran | null) ?? null,
        tahapTujuan: 'CADANGAN', terjadiPada: a.cadangan_pada, jadwalPada: null, testSessionId: a.test_session_id,
        asalKolom: 'applications.cadangan_pada', idSumber: a.id,
      });
    }
  }

  // ---- Tautan prescreening (aplikasi & WA) dan ujian tulis. Form data diri
  //      dilewati: dulu (sebelum 29 Agu 2026) ia tahap screening, sekarang ikut
  //      undangan interview — arti satu barisnya tidak bisa dipastikan.
  const keputusanTujuan = (jenis: string, hasil: string | null): TabLamaran | null =>
    hasil === 'TIDAK_LOLOS' ? 'TIDAK_LOLOS' : hasil === 'CADANGAN' ? 'CADANGAN' : jenis === 'UJIAN' && hasil === 'LANJUT' ? 'INTERVIEW' : null;
  for (const t of tautan) {
    if (t.jenis === 'FORM') {
      lewat('tautan FORM lama: arti tahapnya tidak bisa dipastikan');
      continue;
    }
    const asal: TabLamaran = t.jenis === 'UJIAN' ? 'TES_TEKNIS' : 'LOLOS_CV';
    const wa = t.jenis === 'PRESCREENING_WA';
    tambah({
      applicationId: t.application_id, keadaan: wa ? 'wa_dibuka' : 'link_terbit', tahapAsal: asal, tahapTujuan: asal,
      terjadiPada: t.created_at, jadwalPada: null, testSessionId: null,
      asalKolom: 'screening_submissions.created_at', idSumber: t.id,
    });
    const jawab = t.agreed_at ?? t.declined_at;
    if (jawab) {
      tambah({
        applicationId: t.application_id, keadaan: 'menjawab', tahapAsal: asal, tahapTujuan: asal,
        terjadiPada: jawab, jadwalPada: null, testSessionId: null,
        asalKolom: 'screening_submissions.dijawab', idSumber: t.id,
      });
    }
    if (t.reviewed_at && t.hasil) {
      tambah({
        applicationId: t.application_id, keadaan: 'diputuskan', tahapAsal: asal, tahapTujuan: keputusanTujuan(t.jenis, t.hasil),
        terjadiPada: t.reviewed_at, jadwalPada: null, testSessionId: null,
        asalKolom: 'screening_submissions.reviewed_at', idSumber: t.id,
      });
    }
  }

  // ---- Sesi tes, interview, penawaran, bergabung.
  for (const s of sesi) {
    const lid = lamaranPerSesi.get(s.id);
    if (!lid) continue;
    if (s.jumlah_tes > 0) {
      tambah({ applicationId: lid, keadaan: 'link_terbit', tahapAsal: 'PSIKOTES', tahapTujuan: 'PSIKOTES', terjadiPada: s.created_at, jadwalPada: null, testSessionId: s.id, asalKolom: 'test_sessions.created_at', idSumber: s.id });
      if (s.started_at) tambah({ applicationId: lid, keadaan: 'mulai', tahapAsal: 'PSIKOTES', tahapTujuan: 'PSIKOTES', terjadiPada: s.started_at, jadwalPada: null, testSessionId: s.id, asalKolom: 'test_sessions.started_at', idSumber: s.id });
      if (s.completed_at) tambah({ applicationId: lid, keadaan: 'selesai', tahapAsal: 'PSIKOTES', tahapTujuan: 'PSIKOTES', terjadiPada: s.completed_at, jadwalPada: null, testSessionId: s.id, asalKolom: 'test_sessions.completed_at', idSumber: s.id });
      if (s.decided_at && s.keputusan) {
        // Penolakan hasil tes juga mencatat `keluar_pada` — yang itu sudah jadi
        // baris `tidak_lolos`; di sini cukup keputusan selain tolak.
        if (s.keputusan === 'REJECTED') lewat('keputusan hasil tes "tidak lolos": sudah dari keluar_pada');
        else
          tambah({
            applicationId: lid, keadaan: s.keputusan === 'RESERVE' ? 'cadangan' : 'diputuskan', tahapAsal: 'PSIKOTES',
            tahapTujuan: s.keputusan === 'RESERVE' ? 'CADANGAN' : null,
            terjadiPada: s.decided_at, jadwalPada: null, testSessionId: s.id, asalKolom: 'test_sessions.decided_at', idSumber: s.id,
          });
      }
    } else {
      lewat('sesi tanpa tes (interview langsung): jejaknya dari review_logs');
    }
    // Jadwal interview: SETIAP log adalah satu penjadwalan. `jadwal_pada`
    // hanya diketahui untuk yang TERAKHIR (= interview_at sekarang); jadwal
    // lama tidak diurai dari teks.
    const logs = logPerSesi.get(s.id) ?? [];
    logs.forEach((l, i) =>
      tambah({
        applicationId: lid, keadaan: 'dijadwalkan', tahapAsal: 'INTERVIEW', tahapTujuan: 'INTERVIEW',
        terjadiPada: l.created_at, jadwalPada: i === logs.length - 1 ? s.interview_at : null, testSessionId: s.id,
        asalKolom: 'review_logs.created_at', idSumber: l.id,
      }),
    );
    if (s.outcome && s.outcome_at) {
      const tolak = s.outcome === 'FAILED' || s.outcome === 'NO_SHOW';
      tambah({
        applicationId: lid, keadaan: tolak ? 'tidak_lolos' : 'diputuskan',
        tahapAsal: s.interview_at && s.interview_at < s.outcome_at ? 'HASIL_INTERVIEW' : 'INTERVIEW',
        tahapTujuan: tolak ? 'TIDAK_LOLOS' : s.outcome === 'PASSED' ? 'HASIL_INTERVIEW' : 'INTERVIEW',
        terjadiPada: s.outcome_at, jadwalPada: null, testSessionId: s.id, asalKolom: 'hiring_progress.interview_outcome_at', idSumber: s.id,
      });
    }
    if (s.offer_sent_at) tambah({ applicationId: lid, keadaan: 'penawaran_dikirim', tahapAsal: 'OFFERING', tahapTujuan: 'OFFERING', terjadiPada: s.offer_sent_at, jadwalPada: null, testSessionId: s.id, asalKolom: 'hiring_progress.offer_sent_at', idSumber: s.id });
    if (s.offer_responded_at && (s.offer === 'ACCEPTED' || s.offer === 'DECLINED')) {
      tambah({
        applicationId: lid, keadaan: 'penawaran_dijawab', tahapAsal: 'OFFERING',
        tahapTujuan: s.offer === 'DECLINED' ? 'MENGUNDURKAN_DIRI' : 'OFFERING',
        terjadiPada: s.offer_responded_at, jadwalPada: null, testSessionId: s.id, asalKolom: 'hiring_progress.offer_responded_at', idSumber: s.id,
      });
    }
    if (s.onboarding === 'JOINED' && s.joined_on) {
      // Hanya TANGGAL yang tersimpan: kejadiannya hari itu, dicatat sebagai
      // awal hari WIB, dan sama dengan jadwal_pada-nya.
      const hari = awalHariWib(s.joined_on);
      tambah({ applicationId: lid, keadaan: 'bergabung', tahapAsal: 'OFFERING', tahapTujuan: 'BERGABUNG', terjadiPada: hari, jadwalPada: hari, testSessionId: s.id, asalKolom: 'hiring_progress.onboarding_joined_on', idSumber: s.id });
    }
  }

  // ---- Laporan cakupan.
  const ujiPer = new Map(lamaran.map((a) => [a.id, dataUji(a)]));
  const kelompok = (uji: boolean) => lamaran.filter((a) => ujiPer.get(a.id) === uji);
  const barisPer = new Map<string, Baris[]>();
  for (const b of baris) {
    const d = barisPer.get(b.applicationId) ?? [];
    d.push(b);
    barisPer.set(b.applicationId, d);
  }
  const ada = (id: string, f: (b: Baris) => boolean) => (barisPer.get(id) ?? []).find(f);

  /**
   * Selang yang bisa dihitung = kedua ujungnya punya jam, dan ujung akhir
   * tidak lebih awal dari ujung awal. Bagian sesuai butir 4 prompt M2a.
   */
  const SELANG: Array<{ tahap: string; bagian: string; awal: (b: Baris) => boolean; akhir: (b: Baris) => boolean }> = [
    { tahap: 'Inbox', bagian: 'diterima → keputusan CV', awal: (b) => b.keadaan === 'diterima', akhir: (b) => b.keadaan === 'lolos_cv' || (b.keadaan === 'tidak_lolos' && b.tahapAsal === 'BELUM_SCREENING') },
    { tahap: 'Lolos CV', bagian: 'masuk → tautan dikirim / WA dibuka [HRD]', awal: (b) => b.keadaan === 'lolos_cv', akhir: (b) => b.tahapAsal === 'LOLOS_CV' && (b.keadaan === 'link_terbit' || b.keadaan === 'wa_dibuka') },
    { tahap: 'Lolos CV', bagian: 'dikirim → kandidat menjawab [kandidat]', awal: (b) => b.tahapAsal === 'LOLOS_CV' && b.keadaan === 'link_terbit', akhir: (b) => b.tahapAsal === 'LOLOS_CV' && b.keadaan === 'menjawab' },
    { tahap: 'Lolos CV', bagian: 'menjawab → keputusan [HRD]', awal: (b) => b.tahapAsal === 'LOLOS_CV' && b.keadaan === 'menjawab', akhir: (b) => b.tahapAsal === 'LOLOS_CV' && b.keadaan === 'diputuskan' },
    { tahap: 'Lolos CV', bagian: 'WA dibuka → keputusan [bercampur]', awal: (b) => b.keadaan === 'wa_dibuka', akhir: (b) => b.tahapAsal === 'LOLOS_CV' && b.keadaan === 'diputuskan' },
    { tahap: 'Psikotes', bagian: 'masuk → link terbit [HRD]', awal: (b) => b.tahapAsal === 'LOLOS_CV' && b.keadaan === 'diputuskan', akhir: (b) => b.tahapAsal === 'PSIKOTES' && b.keadaan === 'link_terbit' },
    { tahap: 'Psikotes', bagian: 'terbit → mulai [kandidat]', awal: (b) => b.tahapAsal === 'PSIKOTES' && b.keadaan === 'link_terbit', akhir: (b) => b.keadaan === 'mulai' },
    { tahap: 'Psikotes', bagian: 'mulai → semua selesai [kandidat]', awal: (b) => b.keadaan === 'mulai', akhir: (b) => b.keadaan === 'selesai' },
    { tahap: 'Psikotes', bagian: 'selesai → ditinjau [HRD]', awal: (b) => b.keadaan === 'selesai', akhir: (b) => b.tahapAsal === 'PSIKOTES' && (b.keadaan === 'diputuskan' || b.keadaan === 'cadangan' || b.keadaan === 'tidak_lolos') },
    { tahap: 'Tes teknis', bagian: 'terbit → menjawab [kandidat]', awal: (b) => b.tahapAsal === 'TES_TEKNIS' && b.keadaan === 'link_terbit', akhir: (b) => b.tahapAsal === 'TES_TEKNIS' && b.keadaan === 'menjawab' },
    { tahap: 'Tes teknis', bagian: 'menjawab → keputusan [HRD]', awal: (b) => b.tahapAsal === 'TES_TEKNIS' && b.keadaan === 'menjawab', akhir: (b) => b.tahapAsal === 'TES_TEKNIS' && b.keadaan === 'diputuskan' },
    { tahap: 'Interview', bagian: 'dijadwalkan → hasil diputuskan', awal: (b) => b.keadaan === 'dijadwalkan', akhir: (b) => (b.tahapAsal === 'HASIL_INTERVIEW' || b.tahapAsal === 'INTERVIEW') && (b.keadaan === 'diputuskan' || b.keadaan === 'tidak_lolos') },
    { tahap: 'Offering', bagian: 'dikirim → dijawab [kandidat]', awal: (b) => b.keadaan === 'penawaran_dikirim', akhir: (b) => b.keadaan === 'penawaran_dijawab' },
    { tahap: 'Offering', bagian: 'dijawab → bergabung [jadwal]', awal: (b) => b.keadaan === 'penawaran_dijawab', akhir: (b) => b.keadaan === 'bergabung' },
  ];

  for (const uji of [false, true]) {
    const grup = kelompok(uji);
    const ids = grup.map((a) => a.id);
    const nBaris = ids.reduce((n, id) => n + (barisPer.get(id)?.length ?? 0), 0);
    console.log(`\n=== ${uji ? 'DATA UJI / PERCOBAAN' : 'LAMARAN SUNGGUHAN'} — ${grup.length} lamaran, ${nBaris} baris perkiraan`);
    const perKeadaan = new Map<string, number>();
    for (const id of ids) for (const b of barisPer.get(id) ?? []) perKeadaan.set(b.keadaan, (perKeadaan.get(b.keadaan) ?? 0) + 1);
    console.log('  Baris per kejadian: ' + [...perKeadaan].map(([k, n]) => `${k} ${n}`).join(' · '));
    console.log('  Selang yang bisa dihitung (lamaran dengan kedua ujung berjam):');
    for (const s of SELANG) {
      let n = 0;
      let terbalik = 0;
      for (const id of ids) {
        const a = ada(id, s.awal);
        const z = ada(id, s.akhir);
        if (!a || !z) continue;
        if (z.terjadiPada < a.terjadiPada) terbalik++;
        else n++;
      }
      console.log(`    ${s.tahap.padEnd(10)} ${s.bagian.padEnd(48)} ${String(n).padStart(5)}${terbalik ? `  (+${terbalik} terbalik, dilaporkan)` : ''}`);
    }
  }
  // Daftar yang tergolong uji/percobaan — untuk diperiksa orang: tidak boleh
  // ada pelamar sungguhan di sini.
  const daftarUji = kelompok(true);
  console.log(`\nTergolong uji/percobaan: ${daftarUji.length} lamaran${daftarUji.length > 30 ? ' (30 pertama)' : ''}`);
  for (const a of daftarUji.slice(0, 30)) {
    console.log(`  ${(a.nama ?? '(tanpa nama)').slice(0, 40).padEnd(40)}  ${a.email.padEnd(38)}  ${a.lowongan ?? '(belum dipetakan)'}`);
  }

  if (Object.keys(dilewati).length) {
    console.log('\nTidak dijadikan baris (sengaja):');
    for (const [k, n] of Object.entries(dilewati)) console.log(`  ${n}× ${k}`);
  }
  console.log('\nTidak ada di data sama sekali, jadi tidak diisi: jam Lolos CV ditandai (lolos_cv), jam masuk tiap tab sesudah "Lanjut", jam kandidat menjawab WA.');

  if (!TULIS) {
    console.log(`\nDRY-RUN — tidak ada yang ditulis. ${baris.length} baris akan dibuat dengan --tulis (yang sudah ada dilewati lewat kunci).`);
    return;
  }

  let masuk = 0;
  for (let i = 0; i < baris.length; i += 500) {
    const r = await prisma.riwayatTahap.createMany({
      data: baris.slice(i, i + 500).map((b) => ({ ...b, sumber: 'perkiraan', olehId: null })),
      skipDuplicates: true,
    });
    masuk += r.count;
  }
  console.log(`\nDITULIS: ${masuk} baris baru (${baris.length - masuk} sudah ada).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
