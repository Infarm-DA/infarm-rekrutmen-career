/**
 * M2a — setiap aksi yang mengubah tab/keadaan baris meninggalkan TEPAT baris
 * riwayat yang benar, lewat route yang sama dengan layar.
 */
import { test, expect, prisma, kirim, aksiLamaran, aksiLowongan, aksiSesi, buatLinkTes, kerjakanTes, sesiDari, tautanTerakhir } from '../bantu/uji';
import { buatKandidat, buatLowongan, formPrescreening, kode, lolosCv, waDibuka, TEMPLATE } from '../f1f2/bantu';
import { naskahBawaan } from '../../src/lib/template-kiriman';

const EMAIL = process.env.UJI_EMAIL ?? 'uji-m2a.';
const surel = () => `${EMAIL}${kode()}@contoh.test`;

async function riwayat(lamaranId: string) {
  return prisma.riwayatTahap.findMany({
    where: { applicationId: lamaranId },
    orderBy: [{ dicatatPada: 'asc' }, { terjadiPada: 'asc' }, { id: 'asc' }],
    select: { keadaan: true, tahapAsal: true, tahapTujuan: true, olehId: true, sumber: true, terjadiPada: true, jadwalPada: true },
  });
}
const ringkas = (r: Awaited<ReturnType<typeof riwayat>>) => r.map((b) => `${b.keadaan}:${b.tahapAsal ?? '-'}>${b.tahapTujuan ?? '-'}`);

/** "YYYY-MM-DDTHH:mm" WIB, `menit` dari sekarang. */
function wib(menit: number) {
  return new Date(Date.now() + menit * 60_000 + 7 * 3600_000).toISOString().slice(0, 16);
}

test('A. jalur penuh: Inbox → Lolos CV → Psikotes → Interview → Offering → Bergabung', async ({ admin, anon }) => {
  const L = await buatLowongan(admin, { nama: 'Jalur penuh', tes: ['PAPI'] });
  const k = await buatKandidat(admin, L.id, 'Jalur penuh', surel());
  expect(ringkas(await riwayat(k.id))).toEqual(['diterima:->BELUM_SCREENING']);

  await lolosCv(admin, k);
  const link = await buatLinkTes(admin, k);
  await kerjakanTes(anon, link.link!, { nama: k.nama, email: k.email });
  const sid = await sesiDari(k.id);
  await aksiSesi(admin.api, sid, { action: 'DECIDE', decision: 'INTERVIEW' });
  const jam = wib(24 * 60);
  await aksiSesi(admin.api, sid, { action: 'SCHEDULE_INTERVIEW', mulai: jam, menit: 60, kirim: false });
  // 9j: hasil wawancara tidak dicatat lagi — "Pindahkan ke Offering" (syaratnya
  // jadwal sudah dimulai: jamnya dimundurkan langsung di staging).
  await prisma.testSession.update({ where: { id: sid }, data: { interviewAt: new Date(Date.now() - 60_000) } });
  await aksiSesi(admin.api, sid, { action: 'PINDAH_OFFERING' });
  await aksiSesi(admin.api, sid, { action: 'OFFER', status: 'SENT', posisi: 'Staff', gaji: 1 });
  await aksiSesi(admin.api, sid, { action: 'OFFER', status: 'ACCEPTED', posisi: 'Staff', gaji: 1 });
  // Simpan ulang tanpa ganti status = tidak ada baris baru.
  await aksiSesi(admin.api, sid, { action: 'OFFER', status: 'ACCEPTED', posisi: 'Staff', gaji: 2 });
  await aksiSesi(admin.api, sid, { action: 'ONBOARDING', status: 'JOINED', tanggalMasuk: '2026-10-20' });

  const r = await riwayat(k.id);
  expect(ringkas(r)).toEqual([
    'diterima:->BELUM_SCREENING',
    'lolos_cv:BELUM_SCREENING>PSIKOTES',
    'link_terbit:PSIKOTES>PSIKOTES',
    'mulai:PSIKOTES>PSIKOTES',
    'selesai:PSIKOTES>PSIKOTES',
    'diputuskan:PSIKOTES>INTERVIEW',
    'dijadwalkan:INTERVIEW>INTERVIEW',
    'diputuskan:INTERVIEW>OFFERING',
    'penawaran_dikirim:OFFERING>OFFERING',
    'penawaran_dijawab:OFFERING>OFFERING',
    'bergabung:OFFERING>BERGABUNG',
  ]);
  expect(r.every((b) => b.sumber === 'aksi')).toBe(true);
  // Kejadian dari kandidat tanpa pelaku; aksi HRD dengan pelaku.
  expect(r.find((b) => b.keadaan === 'mulai')!.olehId).toBeNull();
  expect(r.find((b) => b.keadaan === 'selesai')!.olehId).toBeNull();
  expect(r.find((b) => b.keadaan === 'lolos_cv')!.olehId).toBe(admin.id);
  // Jadwal: jam interview; bergabung: awal hari WIB.
  expect(r.find((b) => b.keadaan === 'dijadwalkan')!.jadwalPada!.toISOString()).toBe(new Date(`${jam}:00+07:00`).toISOString());
  expect(r.find((b) => b.keadaan === 'bergabung')!.jadwalPada!.toISOString()).toBe('2026-10-19T17:00:00.000Z');
});

test('B. prescreening WA: WA dibuka lalu Pindahkan ke Psikotes — tanpa baris "menjawab" (keputusan 9g)', async ({ admin }) => {
  const L = await buatLowongan(admin, { nama: 'WA', tes: ['PAPI'], mode: 'WHATSAPP', template: true });
  const k = await buatKandidat(admin, L.id, 'WA lanjut', surel());
  await lolosCv(admin, k);
  await waDibuka(admin, k, TEMPLATE('WA'));
  // WA dibuka LAGI tidak menambah baris.
  await waDibuka(admin, k, TEMPLATE('WA'));

  // Bentuk lama "Catat keputusan" (jam menjawab) sudah tidak diterima.
  await aksiLamaran(admin.api, k.id, { action: 'CATAT_PRESCREENING_WA', hasil: 'LANJUT', menjawabPada: wib(-1) }, 400);

  await aksiLamaran(admin.api, k.id, { action: 'PINDAH_PSIKOTES' });
  const r = await riwayat(k.id);
  expect(ringkas(r)).toEqual([
    'diterima:->BELUM_SCREENING',
    'lolos_cv:BELUM_SCREENING>LOLOS_CV',
    'wa_dibuka:LOLOS_CV>LOLOS_CV',
    'diputuskan:LOLOS_CV>PSIKOTES',
  ]);
  expect(r.find((b) => b.keadaan === 'diputuskan')!.olehId).toBe(admin.id);
});

test('C. Tidak lolos prescreening WA (jalur ABAIKAN, tanpa catatan prescreening) + Tidak lolos Inbox', async ({ admin }) => {
  const L = await buatLowongan(admin, { nama: 'WA tolak', tes: ['PAPI'], mode: 'WHATSAPP', template: true });
  const k = await buatKandidat(admin, L.id, 'WA tolak', surel());
  await lolosCv(admin, k);
  await waDibuka(admin, k, TEMPLATE('WA tolak'));
  await aksiLamaran(admin.api, k.id, {
    action: 'ABAIKAN', note: 'Tidak sesuai (uji M2a)', kabar: 'TIDAK', alasanKode: 'TEKNIS_BELUM_SESUAI',
  });
  expect(ringkas(await riwayat(k.id)).slice(-1)).toEqual(['tidak_lolos:LOLOS_CV>TIDAK_LOLOS']);
  expect((await prisma.application.findUniqueOrThrow({ where: { id: k.id } })).tahapKeluar).toBe('LOLOS_CV');

  const k2 = await buatKandidat(admin, L.id, 'Inbox tolak', surel());
  await aksiLamaran(admin.api, k2.id, { action: 'ABAIKAN', note: '', kabar: 'TIDAK', alasanKode: 'TEKNIS_BELUM_SESUAI', positionId: L.id });
  expect(ringkas(await riwayat(k2.id))).toEqual(['diterima:->BELUM_SCREENING', 'tidak_lolos:BELUM_SCREENING>TIDAK_LOLOS']);
  // "Buka lagi" dihapus (9i, 30 Okt 2026): ditolak, riwayat tidak bertambah.
  await aksiLamaran(admin.api, k2.id, { action: 'BUKA_LAGI' }, 409);
  expect(ringkas(await riwayat(k2.id)).at(-1)).toBe('tidak_lolos:BELUM_SCREENING>TIDAK_LOLOS');
});

test('D. Cadangan ↔ batal, Mengundurkan diri ↔ batal', async ({ admin }) => {
  const L = await buatLowongan(admin, { nama: 'Keluar', tes: ['PAPI'] });
  const k = await buatKandidat(admin, L.id, 'Keluar', surel());
  await aksiLamaran(admin.api, k.id, { action: 'CADANGAN', alasan: 'uji' });
  await aksiLamaran(admin.api, k.id, { action: 'BATAL_CADANGAN' });
  await aksiLamaran(admin.api, k.id, { action: 'MUNDUR', alasanKode: 'TAWARAN_LAIN', alasan: 'uji' });
  await aksiLamaran(admin.api, k.id, { action: 'BATAL_MUNDUR' });
  expect(ringkas(await riwayat(k.id))).toEqual([
    'diterima:->BELUM_SCREENING',
    'cadangan:BELUM_SCREENING>CADANGAN',
    'batal_cadangan:CADANGAN>BELUM_SCREENING',
    'mundur:BELUM_SCREENING>MENGUNDURKAN_DIRI',
    'batal_mundur:MENGUNDURKAN_DIRI>BELUM_SCREENING',
  ]);
});

test('E. Paket lowongan berubah: kandidat tanpa jejak pindah (pemetaan_berubah), yang berjejak tidak; Sesuaikan tes = link_diganti', async ({ admin }) => {
  const L = await buatLowongan(admin, { nama: 'Paket', tes: ['PAPI'] });
  const tanpaJejak = await buatKandidat(admin, L.id, 'Tanpa jejak', surel());
  await lolosCv(admin, tanpaJejak); // → PSIKOTES (belum dikirim)
  const berjejak = await buatKandidat(admin, L.id, 'Berjejak', surel());
  await lolosCv(admin, berjejak);
  await buatLinkTes(admin, berjejak);

  // Paket dikosongkan → kandidat tanpa jejak melompat ke Interview.
  // Paket terkunci sesudah link pertama (9i C1) — jalan darurat admin.
  await aksiLowongan(admin.api, L.id, { action: 'PAKET', testCodes: [], darurat: { alasan: 'uji: paket diubah sesudah link terbit' } });
  expect(ringkas(await riwayat(tanpaJejak.id)).at(-1)).toBe('pemetaan_berubah:PSIKOTES>INTERVIEW');
  expect(ringkas(await riwayat(berjejak.id)).at(-1)).toBe('link_terbit:PSIKOTES>PSIKOTES');

  // Paket diisi lagi, lalu Sesuaikan tes pada yang berjejak.
  await aksiLowongan(admin.api, L.id, { action: 'PAKET', testCodes: ['PAPI', 'DISC'], darurat: { alasan: 'uji: paket diubah sesudah link terbit' } });
  expect(ringkas(await riwayat(tanpaJejak.id)).at(-1)).toBe('pemetaan_berubah:INTERVIEW>PSIKOTES');
  const sid = await sesiDari(berjejak.id);
  await aksiSesi(admin.api, sid, { action: 'SESUAIKAN_TES', alasan: 'uji: lowongan keliru dipetakan' });
  const r = await riwayat(berjejak.id);
  // Ubah tes (dulu Sesuaikan tes) TIDAK mengganti link sejak 16/11, jadi tidak ada baris link_diganti.
  expect(ringkas(r).at(-1)).toBe('link_terbit:PSIKOTES>PSIKOTES');
});

test('F. Prescreening lewat aplikasi sampai selesai: link_terbit → menjawab (kandidat) → diputuskan', async ({ admin, anon }) => {
  const L = await buatLowongan(admin, { nama: 'Aplikasi', tes: ['PAPI'], mode: 'APLIKASI', form: true });
  void (await formPrescreening(admin));
  const k = await buatKandidat(admin, L.id, 'Aplikasi', surel());
  await lolosCv(admin, k);
  const n = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL', adaSow: false });
  await kirim(admin.api, '/api/hrd/kiriman', {
    action: 'KIRIM', jenis: 'PRESCREENING', lamaranId: k.id, saluran: 'EMAIL', perihal: n.perihal, isi: n.isi,
  });
  const link = tautanTerakhir(k.email, '/s/');
  const sub = await prisma.screeningSubmission.findFirstOrThrow({
    where: { applicationId: k.id, jenis: 'PRESCREENING' },
    orderBy: { createdAt: 'desc' },
    select: { id: true, forms: { select: { form: { select: { pertanyaan: { select: { id: true, bentuk: true, pilihan: true } } } } } } },
  });
  const pos = await prisma.application.findUniqueOrThrow({
    where: { id: k.id },
    select: { applicantName: true, applicantEmail: true, position: { select: { jabatan: true, posisi: true } } },
  });
  const token = link.split('/s/')[1];
  expect((await anon.get(`/s/${token}`)).status()).toBe(200);
  await kirim(anon, `/api/screening/${token}`, {
    aksi: 'SETUJU',
    nama: pos.applicantName!,
    email: pos.applicantEmail,
    jabatan: pos.position?.jabatan ?? '',
    posisi: pos.position?.posisi ?? '',
    jawaban: sub.forms
      .flatMap((f) => f.form.pertanyaan)
      .filter((p) => p.bentuk !== 'JUDUL_BAGIAN')
      .map((p) => ({ questionId: p.id, nilai: p.pilihan.length ? p.pilihan[0] : p.bentuk === 'YA_TIDAK' ? 'YA' : 'Dua tahun (uji M2a).' })),
  });
  // Kiriman kedua ditolak dan tidak meninggalkan baris.
  const n1 = (await riwayat(k.id)).length;
  const ulang = await anon.post(`/api/screening/${token}`, { data: { aksi: 'TOLAK', alasan: null } });
  expect(ulang.status()).toBe(409);
  expect((await riwayat(k.id)).length).toBe(n1);

  await kirim(admin.api, `/api/hrd/screening/jawaban/${sub.id}`, { hasil: 'LANJUT', catatan: 'Cocok (uji M2a)' });
  const r = await riwayat(k.id);
  expect(ringkas(r)).toEqual([
    'diterima:->BELUM_SCREENING',
    'lolos_cv:BELUM_SCREENING>LOLOS_CV',
    'link_terbit:LOLOS_CV>LOLOS_CV',
    'menjawab:LOLOS_CV>LOLOS_CV',
    'diputuskan:LOLOS_CV>PSIKOTES',
  ]);
  expect(r.find((b) => b.keadaan === 'menjawab')!.olehId, 'jawaban dari kandidat').toBeNull();
});
