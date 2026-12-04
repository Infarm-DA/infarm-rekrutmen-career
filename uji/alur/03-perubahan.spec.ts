/**
 * Pengaturan diubah DI TENGAH jalan — baris-baris `docs/peta-dampak.md` §2–§6.
 *
 * Baris peta-dampak yang belum dijaga dikunci pada perilaku SEKARANG dan
 * ditandai `temuanDiketahui`: uji tetap lolos, laporan menandainya kuning, dan
 * begitu perilakunya berubah uji ini gagal — supaya ada orang yang memutuskan,
 * bukan berubah diam-diam. P2 & P6 sudah ditutup 22 Oktober 2026 (K3); saat ini
 * tidak ada lagi yang ditandai.
 */
import {
  test,
  expect,
  prisma,
  aksiLamaran,
  aksiLowongan,
  aksiSesi,
  buatKandidat,
  buatLinkTes,
  buatLowonganUji,
  ditolak,
  harapTab,
  hasilSesi,
  kerjakanTes,
  kirim,
  kirimPsikotesEmail,
  lolosCv,
  pustakaContoh,
  sesiDari,
  tabDari,
  tautanTerakhir,
  tokenDari,
  waDibuka,
  type Hrd,
  type KandidatUji,
  TEMPLATE_WA_UJI,
} from '../bantu/uji';
import { NAMA_PENILAI_HRD } from '../../src/lib/hrd-penilai';
import { naskahBawaan } from '../../src/lib/template-kiriman';

async function lepasPrescreening(admin: Hrd, positionId: string) {
  await kirim(admin.api, '/api/hrd/kiriman', { action: 'HAPUS_TEMPLATE', jenis: 'PRESCREENING_WA', positionId });
  await aksiLowongan(admin.api, positionId, { action: 'SCREENING', naskahId: null, formIds: [], prescreeningIds: [] });
}

async function kirimPrescreeningAplikasi(admin: Hrd, k: KandidatUji) {
  const n = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL' });
  return kirim(admin.api, '/api/hrd/kiriman', {
    action: 'KIRIM',
    jenis: 'PRESCREENING',
    lamaranId: k.id,
    saluran: 'EMAIL',
    perihal: n.perihal,
    isi: n.isi,
  });
}

test.describe('6. Perubahan di tengah jalan', () => {
  test('paket tes diubah sesudah link terbit — attempt lama tetap', async ({ admin }) => {
    const L = await buatLowonganUji(admin, { nama: 'Paket Diubah', tes: ['PAPI', 'DISC'] });
    const k = await buatKandidat(admin, L.id, 'Paket Diubah');
    await lolosCv(admin, k);
    const { sessionId } = await buatLinkTes(admin, k);
    // Paket terkunci sesudah link pertama (9i C1): tanpa darurat ditolak.
    await ditolak(admin.api, `/api/hrd/lowongan/${L.id}`, { action: 'PAKET', testCodes: ['PAPI', 'BELBIN'] });
    await aksiLowongan(admin.api, L.id, { action: 'PAKET', testCodes: ['PAPI', 'BELBIN'], darurat: { alasan: 'uji: paket diubah sesudah link terbit' } });
    const kode = await prisma.testAttempt.findMany({
      where: { testSessionId: sessionId! },
      select: { testDefinition: { select: { code: true } } },
    });
    expect(kode.map((a) => a.testDefinition.code).sort()).toEqual(['DISC', 'PAPI']);
  });

  // Sejak 12 November 2026 "Sesuaikan tes" = "Ubah tes" (keputusan HRD): LINK TETAP
  // SAMA, penjaga dua admin lewat `versi`, dan yang ditolak hanya sesi yang sudah
  // SELESAI (`periksaSesuaikanTes()` di src/lib/sesi-buka.ts). Disesuaikan
  // 16 November 2026 (T116); aturan per tes lengkap ada di uji/ubah-tes.
  test('Ubah tes (admin) — link TETAP sama, tes baru ikut dikerjakan; sesudah keputusan ditolak', async ({ admin, anon }) => {
    const L = await buatLowonganUji(admin, { nama: 'Ubah Tes', tes: ['PAPI', 'DISC'] });
    const k = await buatKandidat(admin, L.id, 'Ubah Tes');
    await lolosCv(admin, k);
    const link = await kirimPsikotesEmail(admin, k);
    const sesiId = await sesiDari(k.id);
    const tokenSebelum = await prisma.testSession.findUniqueOrThrow({ where: { id: sesiId }, select: { tokenId: true, tokenHash: true } });

    // Paket lowongan terkunci (9i C1) — diubah lewat jalan darurat admin.
    await aksiLowongan(admin.api, L.id, { action: 'PAKET', testCodes: ['PAPI', 'DISC', 'BELBIN'], darurat: { alasan: 'uji: paket diubah sesudah link terbit' } });
    // Tanpa alasan → ditolak (9i C7).
    await ditolak(admin.api, `/api/hrd/sessions/${sesiId}`, { action: 'SESUAIKAN_TES' });
    const pratinjau = (await aksiSesi(admin.api, sesiId, { action: 'PRATINJAU_SESUAIKAN' })) as { versi?: string };
    expect(pratinjau.versi, 'pratinjau memberi versi susunan tes').toBeTruthy();
    const hasil = (await aksiSesi(admin.api, sesiId, { action: 'SESUAIKAN_TES', alasan: 'uji: lowongan keliru dipetakan', versi: pratinjau.versi })) as {
      ditambah?: string[];
    };
    expect(hasil.ditambah ?? []).toHaveLength(1);

    // Link tetap sama — tidak ada token baru, tidak ada lencana "link baru belum dikirim".
    const tokenSesudah = await prisma.testSession.findUniqueOrThrow({ where: { id: sesiId }, select: { tokenId: true, tokenHash: true, linkBaruSejak: true } });
    expect([tokenSesudah.tokenId, tokenSesudah.tokenHash], 'link tetap sama').toEqual([tokenSebelum.tokenId, tokenSebelum.tokenHash]);
    expect(tokenSesudah.linkBaruSejak).toBeNull();

    // Kandidat memakai link YANG SAMA dan mengerjakan ketiga tes.
    await kerjakanTes(anon, link, { nama: k.nama, email: k.email });
    const kode = (await hasilSesi(sesiId)).map((h) => h.testAttempt.testDefinition.code).sort();
    expect(kode).toEqual(['BELBIN', 'DISC', 'PAPI']);

    // T012 (keputusan pemilik 16 November 2026): sesi SELESAI masih boleh ditambah
    // tes selama kandidat di tab Psikotes (diuji di uji/keputusan-d). Yang ditolak
    // adalah SESUDAH keputusan diambil.
    await aksiSesi(admin.api, sesiId, { action: 'DECIDE', decision: 'INTERVIEW' });
    await ditolak(admin.api, `/api/hrd/sessions/${sesiId}`, { action: 'SESUAIKAN_TES', kode: ['PAPI', 'DISC', 'BELBIN', 'CFIT'], alasan: 'uji: tambah tes sesudah keputusan' }, [400, 403, 409]);
  });

  test('prescreening dilepas SESUDAH "Lanjut" — gerbang tetap terbuka', async ({ admin }) => {
    const L = await buatLowonganUji(admin, { nama: 'Lepas Sesudah', tes: ['PAPI'], prescreening: true, templateWa: true });
    const k = await buatKandidat(admin, L.id, 'Lepas Sesudah');
    await lolosCv(admin, k);
    await waDibuka(admin, k);
    await aksiLamaran(admin.api, k.id, { action: 'PINDAH_PSIKOTES' });
    await lepasPrescreening(admin, L.id);
    await harapTab(k.id, 'PSIKOTES');
    await buatLinkTes(admin, k);
  });

  // K3 (22 Oktober 2026): jejak menang — P6 selesai.
  test('P6: prescreening dilepas saat MENUNGGU jawaban WA — gerbang TETAP tertutup sampai "Lanjut"', async ({ admin }) => {
    const L = await buatLowonganUji(admin, { nama: 'P6', tes: ['PAPI'], prescreening: true, templateWa: true });
    const k = await buatKandidat(admin, L.id, 'P6');
    await lolosCv(admin, k);
    await waDibuka(admin, k);
    await buatLinkTes(admin, k, 409);
    await lepasPrescreening(admin, L.id);
    await harapTab(k.id, 'LOLOS_CV', 'jejak WA menahan di Lolos CV');
    await buatLinkTes(admin, k, 409);
    // Keputusan tetap bisa dicatat walau prescreening sudah dilepas.
    await aksiLamaran(admin.api, k.id, { action: 'PINDAH_PSIKOTES' });
    await buatLinkTes(admin, k, 200);
  });

  // K3 (22 Oktober 2026): jejak menang — P2 selesai.
  test('P2: mode WA → aplikasi sesudah WA dibuka — tautan /s/ DITOLAK', async ({ admin }) => {
    const L = await buatLowonganUji(admin, { nama: 'P2', tes: ['PAPI'], prescreening: true, templateWa: true });
    const k = await buatKandidat(admin, L.id, 'P2');
    await lolosCv(admin, k);
    await waDibuka(admin, k);
    const p = await pustakaContoh();
    await aksiLowongan(admin.api, L.id, {
      action: 'SCREENING',
      naskahId: null,
      formIds: [],
      prescreeningIds: [p.prescreening],
      modePrescreening: 'APLIKASI',
    });
    const n = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL' });
    const tolak = await ditolak(admin.api, '/api/hrd/kiriman', {
      action: 'KIRIM',
      jenis: 'PRESCREENING',
      lamaranId: k.id,
      saluran: 'EMAIL',
      perihal: n.perihal,
      isi: n.isi,
    });
    expect(tolak.teks).toMatch(/WhatsApp/);
    expect(() => tautanTerakhir(k.email, '/s/'), 'tidak ada tautan /s/ yang berangkat').toThrow();
    expect(await prisma.screeningSubmission.count({ where: { applicationId: k.id, jenis: 'PRESCREENING' } })).toBe(0);
    // Mode kandidat tetap WhatsApp: "Pindahkan ke Psikotes" masih jalan.
    await aksiLamaran(admin.api, k.id, { action: 'PINDAH_PSIKOTES' });
  });

  test('mode aplikasi → WA saat kandidat memegang /s/ — "Pindahkan ke Psikotes" ditolak sebelum menjawab', async ({ admin }) => {
    const L = await buatLowonganUji(admin, { nama: 'Aplikasi ke WA', tes: ['PAPI'], prescreening: true, mode: 'APLIKASI' });
    const k = await buatKandidat(admin, L.id, 'Aplikasi ke WA');
    await lolosCv(admin, k);
    await kirimPrescreeningAplikasi(admin, k);
    const p = await pustakaContoh();
    await aksiLowongan(admin.api, L.id, {
      action: 'SCREENING',
      naskahId: null,
      formIds: [],
      prescreeningIds: [p.prescreening],
      modePrescreening: 'WHATSAPP',
    });
    await kirim(admin.api, '/api/hrd/kiriman', {
      action: 'TEMPLATE',
      jenis: 'PRESCREENING_WA',
      saluran: 'WHATSAPP',
      positionId: L.id,
      isi: TEMPLATE_WA_UJI,
    });
    await ditolak(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'PINDAH_PSIKOTES' });
    await harapTab(k.id, 'LOLOS_CV');
  });

  // H7c (P10 selesai): pemetaan baru hanya berlaku untuk yang BELUM melewati
  // tahap itu. Lolos CV tanpa sesi belum melewati apa pun → ikut Tes teknis;
  // yang sudah diputuskan lanjut interview saat lowongan tanpa tes teknis
  // tetap di Interview.
  // Alur gabung (9i): tujuannya tab Psikotes & Tes teknis (kunci PSIKOTES,
  // src/lib/tahap.ts:724–728), bukan TES_TEKNIS — disesuaikan 16 November 2026.
  test('P10: tes teknis ditambah — Lolos CV tanpa sesi ikut ke tab Psikotes & Tes teknis', async ({ admin }) => {
    const L = await buatLowonganUji(admin, { nama: 'P10 belum' });
    const k = await buatKandidat(admin, L.id, 'P10 belum');
    await lolosCv(admin, k);
    await harapTab(k.id, 'INTERVIEW');
    const p = await pustakaContoh();
    await aksiLowongan(admin.api, L.id, { action: 'SCREENING', naskahId: null, formIds: [], ujianIds: [p.ujian] });
    await harapTab(k.id, 'PSIKOTES');
  });

  test('P10: tes teknis ditambah sesudah "lanjut interview" — kandidat TETAP di Interview', async ({ admin, anon }) => {
    const L = await buatLowonganUji(admin, { nama: 'P10 sudah', tes: ['PAPI'] });
    const k = await buatKandidat(admin, L.id, 'P10 sudah');
    await lolosCv(admin, k);
    const link = await kirimPsikotesEmail(admin, k);
    await kerjakanTes(anon, link, { nama: k.nama, email: k.email });
    const sesiId = await sesiDari(k.id);
    await expect
      .poll(async () => (await hasilSesi(sesiId)).filter((h) => h.status === 'CALCULATED').length, { timeout: 180_000 })
      .toBe(1);
    await aksiSesi(admin.api, sesiId, { action: 'DECIDE', decision: 'INTERVIEW', note: 'Lolos psikotes (uji P10)' });
    await harapTab(k.id, 'INTERVIEW');
    expect((await prisma.testSession.findUnique({ where: { id: sesiId }, select: { ujianSaatLolos: true } }))?.ujianSaatLolos).toBe(false);
    const p = await pustakaContoh();
    // Paket terkunci sesudah ada penerima link (9i C1) — diubah lewat jalan darurat
    // admin (route lowongan `darurat`), disesuaikan 16 November 2026.
    await aksiLowongan(admin.api, L.id, {
      action: 'SCREENING',
      naskahId: null,
      formIds: [],
      ujianIds: [p.ujian],
      darurat: { alasan: 'uji P10: tes teknis ditambah sesudah lanjut interview' },
    });
    await harapTab(k.id, 'INTERVIEW', 'tidak mundur ke Tes teknis');
  });

  test('lowongan ditutup — lencana di Progress rekrutmen, proses tetap jalan', async ({ admin, anon }) => {
    const L = await buatLowonganUji(admin, { nama: 'Ditutup', tes: ['PAPI'] });
    const k = await buatKandidat(admin, L.id, 'Ditutup');
    await lolosCv(admin, k);
    await aksiLowongan(admin.api, L.id, { action: 'AKTIF', aktif: false });
    await harapTab(k.id, 'PSIKOTES');
    await admin.page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${L.id}`);
    const baris = admin.page.getByRole('row', { name: new RegExp(k.nama) });
    await expect(baris).toBeVisible();
    await expect(baris.getByText(/lowongan ditutup/i)).toBeVisible();
    const { link } = await buatLinkTes(admin, k);
    await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
    expect((await hasilSesi(await sesiDari(k.id))).length).toBe(1);
  });

  test('tes dimatikan — link baru ditolak, yang sudah terbit tetap selesai', async ({ admin, anon }) => {
    const L = await buatLowonganUji(admin, { nama: 'Tes Mati', tes: ['PAPI', 'BELBIN'] });
    const lama = await buatKandidat(admin, L.id, 'Tes Mati Lama');
    await lolosCv(admin, lama);
    const { link } = await buatLinkTes(admin, lama);
    const baru = await buatKandidat(admin, L.id, 'Tes Mati Baru');
    await lolosCv(admin, baru);

    await ditolak(admin.api, '/api/hrd/psikotes/tes', { kode: 'BELBIN', aktif: false });
    await kirim(admin.api, '/api/hrd/psikotes/tes', { kode: 'BELBIN', aktif: false, sadarLowongan: true });
    try {
      await buatLinkTes(admin, baru, 409);
      await kerjakanTes(anon, link!, { nama: lama.nama, email: lama.email });
      const kode = (await hasilSesi(await sesiDari(lama.id))).map((h) => h.testAttempt.testDefinition.code).sort();
      expect(kode).toEqual(['BELBIN', 'PAPI']);
    } finally {
      await kirim(admin.api, '/api/hrd/psikotes/tes', { kode: 'BELBIN', aktif: true });
    }
  });

  // Temuan audit 1 / N3 (22 Oktober 2026).
  test('Gabungkan lowongan — user peminta, tautan hasil, prescreening, & template ikut pindah', async ({ admin, anon }) => {
    // Template contoh memakai {{pertanyaan}} → lowongannya wajib punya soal prescreening
    // (halanganPrescreeningWa), sama dengan skenario 9b. Disesuaikan 16 November 2026.
    const asal = await buatLowonganUji(admin, { nama: 'Gabung Asal', tes: ['PAPI'], prescreening: true, templateWa: true });
    const tujuan = await buatLowonganUji(admin, { nama: 'Gabung Tujuan', tes: ['PAPI'], templateWa: true });
    const kode = Date.now();
    const sama = `user.gabung.${kode}@contoh.test`;
    const sendiri = `user.gabung.asal.${kode}@contoh.test`;
    await aksiLowongan(admin.api, asal.id, { action: 'USER_TAMBAH', nama: 'Contoh User Sama', email: sama, ikutInterview: true, terimaPsikotes: true });
    await aksiLowongan(admin.api, asal.id, { action: 'USER_TAMBAH', nama: 'Contoh User Asal', email: sendiri });
    await aksiLowongan(admin.api, tujuan.id, {
      action: 'USER_TAMBAH',
      nama: 'Contoh User Sama (tujuan)',
      email: sama,
      ikutInterview: false,
      terimaPrescreening: true,
    });
    const userAsal = await prisma.positionUser.findFirstOrThrow({ where: { positionId: asal.id, email: sama }, select: { id: true } });
    const userTujuan = await prisma.positionUser.findFirstOrThrow({ where: { positionId: tujuan.id, email: sama }, select: { id: true } });

    // Kandidat lowongan asal, hasil psikotes dikirim ke user yang alamatnya ada di kedua lowongan.
    const k = await buatKandidat(admin, asal.id, 'Gabung');
    await lolosCv(admin, k);
    // Lowongan bertemplate prescreening WA = memakai prescreening (tahap.ts
    // memakaiPrescreening, H7b): link psikotes baru boleh sesudah "Lanjut" dicatat.
    // Disesuaikan 16 November 2026 — dulu link diminta langsung dan ditolak 409.
    await waDibuka(admin, k);
    await aksiLamaran(admin.api, k.id, { action: 'PINDAH_PSIKOTES' });
    const { link } = await buatLinkTes(admin, k);
    await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
    const sesiId = await sesiDari(k.id);
    await kirim(admin.api, `/api/hrd/sessions/${sesiId}/kirim-hasil`, { userIds: [userAsal.id] });
    const tautanU = tautanTerakhir(sama, '/u/');

    const p = await aksiLowongan(admin.api, asal.id, { action: 'PRATINJAU_GABUNG', keId: tujuan.id });
    expect(p).toMatchObject({ halangan: null, tautanHasil: 1, templateDibuang: 1, lamaran: 1, sesi: 1 });
    expect((p as { userDigabung: string[] }).userDigabung.join()).toContain(sama);
    expect((p as { userPindah: string[] }).userPindah.join()).toContain(sendiri);

    await aksiLowongan(admin.api, asal.id, { action: 'GABUNG', keId: tujuan.id });
    expect(await prisma.position.count({ where: { id: asal.id } })).toBe(0);
    // Sejak 27 November 2026 setiap lowongan punya user otomatis "Tim HRD" (alamat kotak HRD):
    // di kedua lowongan alamatnya sama, jadi ikut DIGABUNG — tetap satu baris di tujuan.
    const semua = await prisma.positionUser.findMany({ where: { positionId: tujuan.id }, orderBy: { email: 'asc' } });
    expect(semua.filter((u) => u.nama === NAMA_PENILAI_HRD).length, 'Tim HRD satu baris sesudah digabung').toBeLessThanOrEqual(1);
    const users = semua.filter((u) => u.nama !== NAMA_PENILAI_HRD);
    expect(users.map((u) => u.email).sort()).toEqual([sendiri, sama].sort());
    const gabung = users.find((u) => u.email === sama)!;
    expect(gabung.id).toBe(userTujuan.id);
    // Paling luas: ikut interview dari asal, terima prescreening dari tujuan.
    expect(gabung).toMatchObject({ ikutInterview: true, terimaPsikotes: true, terimaPrescreening: true });
    expect(await prisma.resultLink.count({ where: { testSessionId: sesiId, positionUserId: userTujuan.id } })).toBe(1);
    expect((await prisma.application.findUniqueOrThrow({ where: { id: k.id } })).positionId).toBe(tujuan.id);
    expect(await prisma.templateKiriman.count({ where: { positionId: tujuan.id, jenis: 'PRESCREENING_WA' } })).toBe(1);
    // Tautan /u/ yang sudah dikirim tetap terbuka.
    const u = await anon.get(new URL(tautanU).pathname);
    expect(u.status()).toBe(200);
  });

  // Temuan audit 2 / N1 (22 Oktober 2026).
  test('Terbitkan link baru di halaman sesi — lencana "link baru belum dikirim" sampai terkirim', async ({ admin, anon }) => {
    const L = await buatLowonganUji(admin, { nama: 'Relink', tes: ['PAPI'] });
    const k = await buatKandidat(admin, L.id, 'Relink');
    await lolosCv(admin, k);
    const linkLama = await kirimPsikotesEmail(admin, k);
    const sesiId = await sesiDari(k.id);

    // T010 (17 November 2026): RELINK khusus admin, alasan wajib.
    const r = await aksiSesi(admin.api, sesiId, { action: 'RELINK', alasan: 'Uji alur: link lama dianggap bocor.' });
    expect(r).toMatchObject({ lamaranId: k.id });
    expect((r as { link?: string }).link).toBeUndefined();
    expect((await tabDari(k.id)).keadaan).toBe('LINK_BARU_BELUM_DIKIRIM');
    const lama = await anon.post(`/api/candidate/${tokenDari(linkLama)}/attempt/x/start`);
    expect([401, 403, 404]).toContain(lama.status());

    const linkBaru = await kirimPsikotesEmail(admin, k, { ulang: true });
    expect(linkBaru).not.toBe(linkLama);
    expect((await prisma.testSession.findUniqueOrThrow({ where: { id: sesiId } })).linkBaruSejak).toBeNull();
    expect((await tabDari(k.id)).keadaan).not.toBe('LINK_BARU_BELUM_DIKIRIM');
  });

  // K1 — temuan audit 8 / N2 (22 Oktober 2026).
  test('izin "Terima …" dicabut — tautan /u/ yang sudah terbit ikut menyempit, lalu dicabut', async ({ admin, anon }) => {
    const L = await buatLowonganUji(admin, { nama: 'Cabut Izin', tes: ['PAPI'] });
    const email = `user.izin.${Date.now()}@contoh.test`;
    await aksiLowongan(admin.api, L.id, { action: 'USER_TAMBAH', nama: 'Contoh User Izin', email, terimaPrescreening: true, terimaPsikotes: true, terimaUjian: true });
    const user = await prisma.positionUser.findFirstOrThrow({ where: { positionId: L.id, email }, select: { id: true } });
    const k = await buatKandidat(admin, L.id, 'Cabut Izin');
    await lolosCv(admin, k);
    const { link } = await buatLinkTes(admin, k);
    await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
    const sesiId = await sesiDari(k.id);
    await kirim(admin.api, `/api/hrd/sessions/${sesiId}/kirim-hasil`, { userIds: [user.id] });
    const tautanU = tautanTerakhir(email, '/u/');
    // Sejak 9i centang "Terima hasil tes" SATU untuk psikotes + tes teknis
    // (satukanTerima/terimaHasilTes, src/lib/hasil-user.ts:216–225): mencabut
    // terimaPsikotes ikut mencabut UJIAN. Yang tersisa untuk diuji menyempit:
    // prescreening. Disesuaikan 16 November 2026 — dulu sisa yang diharapkan UJIAN.
    await prisma.resultLink.updateMany({ where: { positionUserId: user.id }, data: { bagian: ['PRESCREENING', 'PSIKOTES', 'UJIAN'] } });

    const r1 = await aksiLowongan(admin.api, L.id, { action: 'USER_ATUR', userId: user.id, terimaPsikotes: false });
    expect(r1).toMatchObject({ disempitkan: 1, dicabut: 0 });
    let t = await prisma.resultLink.findFirstOrThrow({ where: { positionUserId: user.id } });
    expect(t.bagian, 'psikotes & tes teknis hilang bersama, prescreening tersisa').toEqual(['PRESCREENING']);
    expect(t.revokedAt).toBeNull();
    expect((await anon.get(new URL(tautanU).pathname)).status()).toBe(200);

    // Mencentang kembali TIDAK melebarkan tautan lama.
    await aksiLowongan(admin.api, L.id, { action: 'USER_ATUR', userId: user.id, terimaPsikotes: true });
    t = await prisma.resultLink.findFirstOrThrow({ where: { positionUserId: user.id } });
    expect(t.bagian).toEqual(['PRESCREENING']);

    // Bagian terakhir dicabut → tautannya dicabut, bukan disimpan kosong.
    const r2 = await aksiLowongan(admin.api, L.id, { action: 'USER_ATUR', userId: user.id, terimaPrescreening: false });
    expect(r2).toMatchObject({ disempitkan: 0, dicabut: 1 });
    t = await prisma.resultLink.findFirstOrThrow({ where: { positionUserId: user.id } });
    expect(t.revokedAt).not.toBeNull();
  });
});
