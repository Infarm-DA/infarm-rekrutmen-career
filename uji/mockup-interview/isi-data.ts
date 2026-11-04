/**
 * Data bahan mockup tab Interview & Hasil interview — STAGING SAJA, surat DITAHAN.
 *
 *   UJI_BASE=http://localhost:3500 UJI_BASE_URL=http://localhost:3500 \
 *   SURAT_UJI_BERKAS=uji/hasil/surat-dev-staging.jsonl \
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/mockup-interview/isi-data.ts
 *
 * Satu lowongan "UJI-MOCKUP — …" (PAPI + prescreening WhatsApp + formulir data
 * diri) dengan tiga user peminta, lalu kandidat di setiap keadaan yang dipotret.
 * Semuanya lewat route yang sama dengan layar (pembantu uji/bantu/uji.ts);
 * satu-satunya tulisan langsung ke database: memundurkan `interviewAt` ke
 * kemarin supaya baris pindah ke Hasil interview (tab dihitung dari jam itu).
 *
 * Bisa diulang: kandidat yang sudah ada di _data.json dilewati. Data TIDAK
 * dibersihkan (permintaan pemilik, 4 November 2026).
 */
import { mulai, selesai } from '../screenshot/_bersama';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { request } from '@playwright/test';
import {
  aksiLowongan,
  aksiSesi,
  kerjakanTes,
  kirim,
  kirimPsikotesEmail,
  lolosCv,
  masuk,
  prisma,
  sesiDari,
  tabDari,
  tautanTerakhir,
  TEMPLATE_WA_UJI,
  waDibuka,
  type Hrd,
  type KandidatUji,
} from '../bantu/uji';
import { kelompokBerulang } from '../../src/lib/screening';
import { rebuildResultLink } from '../../src/lib/hasil-token';

const AKAR = 'uji/hasil/mockup-interview';
const BERKAS = `${AKAR}/_data.json`;
const AWALAN = 'UJI-MOCKUP —';

type Rekam = {
  label: string;
  lamaranId?: string;
  nama?: string;
  email?: string;
  sessionId?: string;
  link?: string;
  sLink?: string;
  uLink?: Record<string, string>;
  tab?: string;
  keadaan?: string;
  galat?: string;
};
type Data = { lowongan?: { id: string; posisi: string }; users?: { id: string; nama: string; email: string }[]; kandidat: Record<string, Rekam> };
mkdirSync(AKAR, { recursive: true });
const data: Data = existsSync(BERKAS) ? JSON.parse(readFileSync(BERKAS, 'utf8')) : { kandidat: {} };
const simpan = () => writeFileSync(BERKAS, JSON.stringify(data, null, 2));

let admin: Hrd;
let anon: Awaited<ReturnType<typeof request.newContext>>;
const kode = () => Date.now().toString(36).slice(-5);

const USER = [
  { nama: `${AWALAN} Budi Santoso`, peran: 'Manajer Gudang' },
  { nama: `${AWALAN} Sari Wulandari`, peran: 'Supervisor Operasional' },
  { nama: `${AWALAN} Dimas Pratama`, peran: 'Kepala Logistik' },
];

async function siapkanLowongan() {
  if (data.lowongan) return data.lowongan;
  const posisi = `${AWALAN} Admin Gudang`;
  const r = await kirim<{ posisi: { id: string } }>(admin.api, '/api/hrd/lowongan', { jabatan: 'Staff', posisi });
  const id = r.posisi.id;
  await aksiLowongan(admin.api, id, { action: 'PAKET', testCodes: ['PAPI'] });
  const form = (peran: 'FORM' | 'PRESCREENING') =>
    prisma.screeningForm.findFirstOrThrow({ where: { peran, akarId: null, arsipPada: null }, select: { id: true } });
  await aksiLowongan(admin.api, id, {
    action: 'SCREENING',
    naskahId: null,
    formIds: [(await form('FORM')).id],
    ujianIds: [],
    prescreeningIds: [(await form('PRESCREENING')).id],
    modePrescreening: 'WHATSAPP',
  });
  await kirim(admin.api, '/api/hrd/kiriman', { action: 'TEMPLATE', jenis: 'PRESCREENING_WA', saluran: 'WHATSAPP', positionId: id, isi: TEMPLATE_WA_UJI });
  data.lowongan = { id, posisi };
  simpan();
  console.log(`lowongan: ${posisi}`);
  return data.lowongan;
}

async function siapkanUser(positionId: string) {
  if (data.users?.length === USER.length) return data.users;
  for (const u of USER) {
    const email = `mockup.${u.nama.split(' ').pop()!.toLowerCase()}.${kode()}@contoh.test`;
    await aksiLowongan(admin.api, positionId, {
      action: 'USER_TAMBAH',
      nama: u.nama,
      email,
      peran: u.peran,
      ikutInterview: true,
      terimaPrescreening: true,
      terimaPsikotes: true,
      terimaUjian: true,
    });
  }
  data.users = await prisma.positionUser.findMany({ where: { positionId, isActive: true }, select: { id: true, nama: true, email: true }, orderBy: { createdAt: 'asc' } });
  simpan();
  console.log(`user peminta: ${data.users.map((u) => u.nama).join(', ')}`);
  return data.users;
}

/**
 * `lanjut`: kandidat yang terhenti di tengah (galat) diteruskan dari langkah
 * yang gagal, bukan dibuat ulang — supaya tidak ada dua orang bernama sama.
 */
async function kandidat(
  label: string,
  namaOrang: string,
  positionId: string,
  jalan: (k: KandidatUji, r: Rekam) => Promise<void>,
  lanjut?: (k: KandidatUji, r: Rekam) => Promise<void>,
) {
  const ada = data.kandidat[label];
  if (ada && !ada.galat) return ada;
  if (ada?.galat && lanjut) {
    const k: KandidatUji = { id: ada.lamaranId!, nama: ada.nama!, email: ada.email!, positionId };
    delete ada.galat;
    try {
      await lanjut(k, ada);
    } catch (e) {
      ada.galat = String(e instanceof Error ? e.message : e).slice(0, 800);
      console.log(`  ✗ ${label} (lanjutan): ${ada.galat}`);
    }
    const t = await tabDari(k.id).catch(() => null);
    ada.tab = t?.tab;
    ada.keadaan = t?.keadaan;
    simpan();
    console.log(`kandidat ${label.padEnd(24)} → ${ada.tab}/${ada.keadaan}${ada.galat ? ' (GALAT)' : ''} (dilanjutkan)`);
    return ada;
  }
  const kd = kode();
  const nama = `${AWALAN} ${namaOrang}`;
  const email = `mockup.${namaOrang.split(' ')[0].toLowerCase()}.${kd}@contoh.test`;
  const res = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI',
    applicantName: nama,
    applicantEmail: email,
    phone: `0812${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`,
    positionId,
    tahap: 'BELUM_SCREENING',
    paksa: true,
  });
  const k: KandidatUji = { id: res.id, nama, email, positionId };
  const r: Rekam = { label, lamaranId: k.id, nama, email };
  data.kandidat[label] = r;
  simpan();
  try {
    await jalan(k, r);
  } catch (e) {
    r.galat = String(e instanceof Error ? e.message : e).slice(0, 400);
    console.log(`  ✗ ${label}: ${r.galat}`);
  }
  const t = await tabDari(k.id).catch(() => null);
  r.tab = t?.tab;
  r.keadaan = t?.keadaan;
  if (!r.sessionId) r.sessionId = await sesiDari(k.id).catch(() => undefined);
  simpan();
  console.log(`kandidat ${label.padEnd(24)} → ${r.tab}/${r.keadaan}${r.galat ? ' (GALAT)' : ''}`);
  return r;
}

function jawabanUntuk(q: { bentuk: string; pilihan: string[] }): string | string[] | null {
  switch (q.bentuk) {
    case 'ANGKA': return '3';
    case 'YA_TIDAK': return 'YA';
    case 'PILIHAN_BANYAK': return q.pilihan.slice(0, 2);
    case 'PILIHAN_SATU': return q.pilihan[0] ?? '';
    case 'RUPIAH': return '6500000';
    case 'RENTANG_RUPIAH': return '6000000-8000000';
    case 'TANGGAL': return '1998-05-16';
    case 'BULAN_TAHUN': return '2024-03';
    case 'TAUTAN': return 'https://contoh.test/portofolio';
    case 'EMAIL': return 'kandidat@contoh.test';
    case 'TELEPON': return '081234567890';
    case 'TEKS_PANJANG': return 'Contoh jawaban uraian untuk bahan mockup.';
    default: return 'Contoh jawaban singkat';
  }
}

/** Kandidat mengisi formulir data diri (/s) lewat API kandidat. */
async function isiFormulir(link: string, k: KandidatUji) {
  const token = link.split('/s/')[1].split(/[?#]/)[0];
  const sub = await prisma.screeningSubmission.findFirstOrThrow({
    where: { applicationId: k.id, jenis: 'FORM' },
    orderBy: { createdAt: 'desc' },
    select: { forms: { orderBy: { sequence: 'asc' }, select: { form: { select: { pertanyaan: { orderBy: { sequence: 'asc' }, select: { id: true, bentuk: true, pilihan: true, berulang: true, maksBaris: true } } } } } } },
  });
  const soal = sub.forms.flatMap((f) => f.form.pertanyaan);
  // Kelompok berulang = satu entri ber-id judul bagian berisi `baris` (aturan
  // periksaIsianKandidat); anggotanya tidak punya entri datar. Satu baris cukup.
  const kelompok = kelompokBerulang(soal);
  const anggota = new Set([...kelompok.values()].flatMap((x) => x.anggota));
  const perId = new Map(soal.map((q) => [q.id, q]));
  const jawaban = [
    ...soal.filter((q) => q.bentuk !== 'JUDUL_BAGIAN' && !anggota.has(q.id)).map((q) => ({ questionId: q.id, nilai: jawabanUntuk(q) })),
    ...[...kelompok].map(([judulId, x]) => ({
      questionId: judulId,
      nilai: null,
      baris: [x.anggota.map((id) => ({ questionId: id, nilai: jawabanUntuk(perId.get(id)!) }))],
    })),
  ];
  await kirim(anon, `/api/screening/${token}`, {
    aksi: 'SETUJU',
    nama: k.nama,
    email: k.email,
    telepon: '081234567890',
    jabatan: 'Staff',
    posisi: data.lowongan!.posisi,
    jawaban,
  });
}

function jamWib(hariLagi: number, jam = '10:00') {
  const d = new Date(Date.now() + 7 * 3600_000 + hariLagi * 86_400_000);
  return `${d.toISOString().slice(0, 10)}T${jam}`;
}
const kemarin = () => new Date(Date.now() - 86_400_000);

async function main() {
  await mulai();
  anon = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
  const apiAdmin = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
  await masuk(apiAdmin, 'uji.admin@contoh.test');
  const u = await prisma.hrdUser.findUniqueOrThrow({ where: { email: 'uji.admin@contoh.test' }, select: { id: true } });
  admin = { api: apiAdmin, page: null as never, id: u.id, email: 'uji.admin@contoh.test' };

  const L = await siapkanLowongan();
  const users = await siapkanUser(L.id);
  const tamu = (n: number) => users.slice(0, n).map((x) => x.email);

  /** Inbox → Lolos CV → prescreening WA → Psikotes → PAPI selesai → lanjut interview. */
  const keInterview = async (k: KandidatUji, r: Rekam) => {
    await lolosCv(admin, k);
    await waDibuka(admin, k);
    await kirim(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'PINDAH_PSIKOTES', catatan: 'Contoh: jawaban prescreening sesuai.' });
    r.link = await kirimPsikotesEmail(admin, k);
    await kerjakanTes(anon, r.link, { nama: k.nama, email: k.email });
    r.sessionId = await sesiDari(k.id);
    await aksiSesi(admin.api, r.sessionId, { action: 'DECIDE', decision: 'INTERVIEW', note: 'Contoh: lanjut interview.' });
  };
  const jadwal = (r: Rekam, hari: number, nTamu: number) =>
    aksiSesi(admin.api, r.sessionId!, {
      action: 'SCHEDULE_INTERVIEW',
      mulai: jamWib(hari),
      menit: 60,
      lokasi: 'Kantor Infarm Bogor, Ruang Rapat 2 (contoh)',
      pewawancara: USER[0].nama,
      catatan: 'Mohon membawa KTP dan datang 15 menit lebih awal (contoh).',
      tamu: tamu(nTamu),
      kabar: 'EMAIL',
    });
  /**
   * Tautan /u milik tiap penilai, disusun ulang dari baris tautan SESI ini.
   * Bukan "surat /u terakhir ke alamat itu": satu user menilai beberapa
   * kandidat, jadi surat terakhirnya bisa milik kandidat lain (terjadi pada
   * putaran pertama — penilaian k3 masuk ke tautan k4).
   */
  const tautanPenilai = async (r: Rekam) => {
    const baris = await prisma.resultLink.findMany({
      where: { testSessionId: r.sessionId!, revokedAt: null },
      select: { tokenId: true, positionUser: { select: { email: true } } },
    });
    r.uLink = Object.fromEntries(baris.map((b) => [b.positionUser.email, rebuildResultLink(b.tokenId)]));
  };
  const nilai = (r: Rekam, email: string, rekomendasi: string, catatan: string) =>
    kirim(anon, `/api/u/${r.uLink![email].split('/u/')[1]}/penilaian`, { rekomendasi, catatan });
  const lewatkan = (r: Rekam) => prisma.testSession.update({ where: { id: r.sessionId! }, data: { interviewAt: kemarin() } });

  // 1. Interview, belum dijadwalkan.
  await kandidat('k1-belum-dijadwalkan', 'Rina Lestari', L.id, keInterview);

  // 2. Interview, terjadwal 3 hari lagi, undangan terkirim, formulir BELUM diisi.
  await kandidat('k2-terjadwal', 'Agus Firmansyah', L.id, async (k, r) => {
    await keInterview(k, r);
    await jadwal(r, 3, 2);
    r.sLink = tautanTerakhir(k.email, '/s/');
    await tautanPenilai(r);
  });

  // 2b. Interview, terjadwal 5 hari lagi, formulir SUDAH diisi.
  await kandidat('k2b-terjadwal-formulir-diisi', 'Maya Anggraini', L.id, async (k, r) => {
    await keInterview(k, r);
    await jadwal(r, 5, 2);
    r.sLink = tautanTerakhir(k.email, '/s/');
    await isiFormulir(r.sLink, k);
    await tautanPenilai(r);
  }, async (k, r) => {
    await isiFormulir(r.sLink!, k);
    await tautanPenilai(r);
  });

  // 3. Hasil interview: jadwal lewat, hasil belum dicatat, 1 dari 2 penilai mengisi; formulir diisi.
  await kandidat('k3-satu-dari-dua', 'Hendra Wijaya', L.id, async (k, r) => {
    await keInterview(k, r);
    await jadwal(r, 2, 2);
    r.sLink = tautanTerakhir(k.email, '/s/');
    await isiFormulir(r.sLink, k);
    await tautanPenilai(r);
    await nilai(r, users[0].email, 'PASSED', 'Komunikasi jelas, paham alur keluar-masuk barang. Cocok untuk shift pagi (contoh).');
    await lewatkan(r);
  }, async (k, r) => {
    await isiFormulir(r.sLink!, k);
    await tautanPenilai(r);
    await nilai(r, users[0].email, 'PASSED', 'Komunikasi jelas, paham alur keluar-masuk barang. Cocok untuk shift pagi (contoh).');
    await lewatkan(r);
  });

  // 4. Hasil interview: ketiga penilai mengisi, rekomendasi berbeda-beda.
  await kandidat('k4-semua-menilai', 'Dewi Kartika', L.id, async (k, r) => {
    await keInterview(k, r);
    await jadwal(r, 2, 3);
    r.sLink = tautanTerakhir(k.email, '/s/');
    await tautanPenilai(r);
    await nilai(r, users[0].email, 'PASSED', 'Teliti saat menghitung stok, pengalaman 2 tahun di gudang distribusi (contoh).');
    await nilai(r, users[1].email, 'NEXT_ROUND', 'Perlu diuji lagi soal Excel dan pelaporan harian (contoh).');
    await nilai(r, users[2].email, 'FAILED', 'Belum bersedia shift malam, padahal lowongan ini bergiliran (contoh).');
    await lewatkan(r);
  });

  // 5. Hasil interview: Lolos, penawaran belum disiapkan.
  await kandidat('k5-lolos', 'Fajar Nugroho', L.id, async (k, r) => {
    await keInterview(k, r);
    await jadwal(r, 2, 2);
    r.sLink = tautanTerakhir(k.email, '/s/');
    await isiFormulir(r.sLink, k);
    await tautanPenilai(r);
    await nilai(r, users[0].email, 'PASSED', 'Sikap kerja baik, siap mulai bulan depan (contoh).');
    await nilai(r, users[1].email, 'PASSED', 'Setuju lanjut ke penawaran (contoh).');
    await lewatkan(r);
    await aksiSesi(admin.api, r.sessionId!, { action: 'INTERVIEW_OUTCOME', hasil: 'PASSED', catatan: 'Contoh: lolos interview, lanjut penawaran.' });
  }, async (k, r) => {
    await isiFormulir(r.sLink!, k);
    await tautanPenilai(r);
    await nilai(r, users[0].email, 'PASSED', 'Sikap kerja baik, siap mulai bulan depan (contoh).');
    await nilai(r, users[1].email, 'PASSED', 'Setuju lanjut ke penawaran (contoh).');
    await lewatkan(r);
    await aksiSesi(admin.api, r.sessionId!, { action: 'INTERVIEW_OUTCOME', hasil: 'PASSED', catatan: 'Contoh: lolos interview, lanjut penawaran.' });
  });

  // Perbaikan putaran pertama: tautan /u semua kandidat disusun ulang dari
  // database, dan penilaian Budi untuk k3 dikirim ke tautan k3 kalau belum ada.
  for (const r of Object.values(data.kandidat)) if (r.sessionId) await tautanPenilai(r);
  const k3 = data.kandidat['k3-satu-dari-dua'];
  const adaNilaiK3 = await prisma.penilaianInterview.count({
    where: { resultLink: { testSessionId: k3.sessionId!, positionUser: { email: users[0].email } } },
  });
  if (k3.uLink?.[users[0].email] && adaNilaiK3 === 0) {
    await nilai(k3, users[0].email, 'PASSED', 'Komunikasi jelas, paham alur keluar-masuk barang. Cocok untuk shift pagi (contoh).');
    console.log('penilaian Budi untuk k3 dikirim ke tautan k3');
  }
  simpan();

  console.log('\nRINGKAS:');
  for (const r of Object.values(data.kandidat)) console.log(`  ${r.label.padEnd(30)} ${String(r.tab).padEnd(18)} ${String(r.keadaan).padEnd(24)} ${r.galat ? 'GALAT ' + r.galat.slice(0, 160) : ''}`);
  await anon.dispose();
  await apiAdmin.dispose();
  await selesai();
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  simpan();
  await selesai();
  process.exit(1);
});
