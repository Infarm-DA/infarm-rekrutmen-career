/**
 * Data uji manual PREVIEW (20 November 2026) — HANYA MENAMBAH, berawalan "Uji Preview —".
 * Server lokal :3400 (`next start`, .env.staging.audit, surat DITAHAN) menulis ke database
 * STAGING yang sama dengan Preview. Cerita uji manual lama tidak disentuh.
 *
 * Kandidat memakai alamat izin staging pemilik (infarmdataanalyst+kandidat11–19@gmail.com)
 * supaya surat yang DIKIRIM PEMILIK DARI PREVIEW benar-benar sampai. Penyiapan ini sendiri
 * tidak mengirim link tes apa pun ke pemilik: link tes dikirim pemilik dari Preview, supaya
 * alamat di suratnya alamat Preview.
 *
 * Ringkasan (nama · id · tab) ditulis ke uji/hasil/preview-data.json.
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { test, prisma, kirim, aksiLamaran, aksiLowongan, sesiDari, buatLinkTes, kerjakanTes, type Hrd } from '../bantu/uji';

const A = 'Uji Preview —';
const surel = (n: number) => `infarmdataanalyst+kandidat${String(n).padStart(2, '0')}@gmail.com`;
const jamWib = (hari: number, jam: string) =>
  `${new Date(Date.now() + 7 * 3600_000 + hari * 86_400_000).toISOString().slice(0, 10)}T${jam}`;

async function lowongan(admin: Hrd, posisi: string, tes: string[]) {
  // Dipakai ulang kalau sudah ada (penyiapan bisa diulang tanpa lowongan kembar).
  const ada = await prisma.position.findFirst({ where: { name: `Staff ${A} ${posisi}` }, select: { id: true } });
  const id =
    ada?.id ??
    (await kirim<{ posisi: { id: string } }>(admin.api, '/api/hrd/lowongan', { jabatan: 'Staff', posisi: `${A} ${posisi}` })).posisi.id;
  await aksiLowongan(admin.api, id, { action: 'PAKET', testCodes: tes });
  return id;
}
async function user(admin: Hrd, positionId: string, nama: string, email: string, atur: Record<string, boolean>) {
  await aksiLowongan(admin.api, positionId, { action: 'USER_TAMBAH', nama, email, ...atur });
  return prisma.positionUser.findFirstOrThrow({ where: { positionId, email }, select: { id: true } });
}
async function kandidat(admin: Hrd, positionId: string, nama: string, email: string, telp: string) {
  const r = await kirim<{ id: string }>(admin.api, '/api/hrd/lamaran/manual', {
    source: 'REFERENSI', applicantName: `${A} ${nama}`, applicantEmail: email, phone: telp,
    positionId, tahap: 'BELUM_SCREENING', paksa: true,
  });
  return { id: r.id, nama: `${A} ${nama}`, email, positionId };
}

test('siapkan data uji Preview', async ({ admin, anon }) => {
  test.setTimeout(15 * 60_000);
  const hasil: Record<string, unknown>[] = [];
  const catat = (butir: string, k: { id: string; nama: string; email: string }, tab: string, ket: string) =>
    hasil.push({ butir, nama: k.nama, email: k.email, lamaranId: k.id, tab, ket });

  // 1) Psikotes — link BELUM dikirim; pemilik mengirimnya dari Preview.
  const lPsi = await lowongan(admin, 'Psikotes Lengkap', ['PAPI', 'DISC', 'BELBIN', 'KRAEPELIN_KOTAK', 'CFIT']);
  const lCfit = await lowongan(admin, 'CFIT & Kraepelin', ['CFIT', 'KRAEPELIN_KOTAK']);
  const lDua = await lowongan(admin, 'Dua Perangkat', ['PAPI', 'DISC']);
  const p = [
    [lCfit, '01 CFIT & Kraepelin', 11, 'A1 (gambar CFIT) · A2 (Kraepelin mode pesawat)'],
    [lDua, '02 Dua Perangkat', 12, 'A7 (HP + laptop) · A5 (tabel berubah tanpa F5)'],
    [lPsi, '03 Tes HP', 13, 'T049 · tes HP 360 px · B4 (tahun lahir 2020)'],
    [lDua, '04 Link Kedaluwarsa', 14, 'K1 (kontak HRD di link mati) — sesudah dikirim, minta Claude memundurkan masa berlakunya'],
  ] as const;
  for (const [L, nama, n, ket] of p) {
    const k = await kandidat(admin, L, nama, surel(n), `08120000${String(9000 + n)}`);
    await aksiLamaran(admin.api, k.id, { action: 'LOLOS_CV', positionId: L });
    catat(ket.split(' ')[0], k, 'Psikotes · belum dikirim', ket);
  }

  // 2) Interview — lowongan tanpa tes, dengan penilai.
  const lInt = await lowongan(admin, 'Interview & Offering', []);
  const pen = await user(admin, lInt, `${A} Penilai`, 'infarmdataanalyst+user01@gmail.com', { ikutInterview: true, terimaPsikotes: true });
  const k5 = await kandidat(admin, lInt, '05 Jadwal Interview', surel(15), '081200009015');
  await aksiLamaran(admin.api, k5.id, { action: 'LOLOS_CV', positionId: lInt });
  catat('B2/T083/B1', k5, 'Interview · belum dijadwalkan', 'Atur jadwal & kirim (label tombol, keterangan boleh kosong, 15 menit, tanggal); formulir data diri (B1)');

  const k6 = await kandidat(admin, lInt, '06 Tidak Hadir', surel(16), '081200009016');
  await aksiLamaran(admin.api, k6.id, { action: 'LOLOS_CV', positionId: lInt });
  await kirim(admin.api, `/api/hrd/lamaran/${k6.id}`, {
    action: 'INTERVIEW_LANGSUNG', mulai: jamWib(1, '10:00'), menit: 60, jenis: 'OFFLINE',
    lokasi: 'Kantor Infarm Bogor (uji)', kabar: 'SIMPAN', userIds: [pen.id], tamu: [], sertakanForm: false,
  });
  const s6 = (await sesiDari(k6.id))!;
  // Jadwal yang sudah lewat tidak bisa dibuat lewat layar — dimundurkan langsung (data Uji Preview saja).
  await prisma.testSession.update({ where: { id: s6 }, data: { interviewAt: new Date(`${jamWib(-1, '10:00')}:00+07:00`) } });
  catat('K4', k6, 'Interview · jadwal kemarin', 'menu ⋯ → Tandai tidak hadir (penegasan jendela), lalu Jadwalkan ulang');

  // 3) Offering — sudah lolos interview, penawaran BELUM disiapkan.
  const k7 = await kandidat(admin, lInt, '07 Siapkan Penawaran', surel(17), '081200009017');
  await aksiLamaran(admin.api, k7.id, { action: 'LOLOS_CV', positionId: lInt });
  await kirim(admin.api, `/api/hrd/lamaran/${k7.id}`, {
    action: 'INTERVIEW_LANGSUNG', mulai: jamWib(1, '10:00'), menit: 60, jenis: 'OFFLINE',
    lokasi: 'Kantor Infarm Bogor (uji)', kabar: 'SIMPAN', userIds: [pen.id], tamu: [], sertakanForm: false,
  });
  const s7 = (await sesiDari(k7.id))!;
  await prisma.testSession.update({ where: { id: s7 }, data: { interviewAt: new Date(`${jamWib(-1, '10:00')}:00+07:00`) } });
  await kirim(admin.api, `/api/hrd/sessions/${s7}`, { action: 'PINDAH_OFFERING' });
  catat('Penawaran', k7, 'Offering · belum disiapkan', 'Siapkan penawaran (jendela), lalu Catat jawaban: gaji lama tetap terisi');

  // 4) D1 — psikotes selesai, hasil SUDAH dikirim ke user02 (link aktif), user03 belum.
  const lD1 = await lowongan(admin, 'Kirim Hasil', ['PAPI']);
  const u2 = await user(admin, lD1, `${A} User Aktif`, 'infarmdataanalyst+user02@gmail.com', { terimaPsikotes: true });
  await user(admin, lD1, `${A} User Baru`, 'infarmdataanalyst+user03@gmail.com', { terimaPsikotes: true });
  const k8 = await kandidat(admin, lD1, '08 Kirim Hasil', surel(18), '081200009018');
  await aksiLamaran(admin.api, k8.id, { action: 'LOLOS_CV', positionId: lD1 });
  const { link } = await buatLinkTes(admin, k8);
  await kerjakanTes(anon, link!, { nama: k8.nama, email: k8.email });
  const s8 = (await sesiDari(k8.id))!;
  await kirim(admin.api, `/api/hrd/sessions/${s8}/kirim-hasil`, { userIds: [u2.id], hari: 30 });
  catat('D1', k8, 'Psikotes · perlu ditinjau', 'Tinjau hasil → Kirim hasil ke user: "User Aktif" tidak dicentang tapi Cabut tampil');

  // 5) A8 — kandidat di Inbox dengan alamat DI LUAR daftar izin → surat dari Preview DITAHAN.
  const k9 = await kandidat(admin, lDua, '09 Surat Ditahan', 'uji.preview.ditahan@example.com', '081200009019');
  catat('A8', k9, 'Inbox', 'Tidak lolos → kabari lewat Email → Surat belum terkirim: "Ditahan (staging)."');

  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync('uji/hasil/preview-data.json', JSON.stringify(hasil, null, 2));
  console.log('[PREVIEW]', JSON.stringify(hasil));
});

test.afterAll(async () => {
  await prisma.$disconnect();
});
