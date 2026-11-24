/**
 * Sesi gabungan terakhir (24 Oktober 2026) — uji ujung ke ujung ke dev:staging.
 *
 * Data berawalan "UJI-AKHIR —" (lowongan, kandidat, form), alamat
 * `uji-akhir.*@contoh.test`. Semua lewat route yang sama dengan layar; kandidat
 * menjawab lewat API kandidat. Tidak ada pesan ke kandidat sungguhan: surat
 * ditahan dev:staging, WhatsApp tidak pernah dibuka.
 */
import { test, expect, prisma, kirim, ditolak, aksiLamaran, aksiSesi, aksiLowongan, harapTab, kerjakanTes, isiProfil, tokenDari, hasilSesi, tautanTerakhir, buatLinkTes } from '../bantu/uji';
import { AWALAN, buatKandidat, buatLowongan, kode, lolosCv, tambahUser, tindakanBaris, bukaLamaran } from '../f1f2/bantu';
import { naskahBawaan } from '../../src/lib/template-kiriman';
import { lolosCvTanpaJejak } from '../../src/lib/lowongan-berjalan';
import { bacaRingkasanKandidat } from '../../src/lib/ringkasan-kandidat';
import { bacaCorongRingkas, KOTAK_MASUK, ringkasTabCorong } from '../../src/lib/hitung-tab';
import { ringkasSemuaLowongan } from '../../src/lib/screening-paket';

const k = kode();
const surel = (x: string) => `uji-akhir.${k}${x}@contoh.test`;
const ctx: Record<string, string> = {};

const tokenS = (link: string) => link.split('/s/')[1].split(/[?#]/)[0];
/** Teks HTML tanpa penanda komentar SSR React di antara potongan teks. */
const bersih = (h: string) => h.replace(/<!-- -->/g, '');

test.describe.serial('Sesi akhir', () => {
  // ------------------------------------------------------------------ G1
  test('G1. CANCEL/REACTIVATE & DECIDE mencatat tahap keluar/cadangan dari tab sebelum aksi', async ({ admin, anon }) => {
    test.setTimeout(15 * 60_000);
    const low = await buatLowongan(admin, { nama: 'Gerbang PAPI Kraepelin', tes: ['PAPI', 'KRAEPELIN_KOTAK'], mode: 'APLIKASI' });
    ctx.lowG1 = low.id;
    const c = await buatKandidat(admin, low.id, 'G1 Kandidat', surel('g1'));
    ctx.lamG1 = c.id;
    await lolosCv(admin, c);
    await harapTab(c.id, 'PSIKOTES', 'lowongan tanpa prescreening → Psikotes');
    const { link, sessionId } = await buatLinkTes(admin, c);
    ctx.sesiG1 = sessionId!;

    await aksiSesi(admin.api, sessionId!, { action: 'CANCEL', note: 'uji G1' });
    let a = await prisma.application.findUniqueOrThrow({ where: { id: c.id } });
    expect(a.tahapKeluar, 'CANCEL menulis tahap keluar').toBe('PSIKOTES');
    await aksiSesi(admin.api, sessionId!, { action: 'REACTIVATE' });
    a = await prisma.application.findUniqueOrThrow({ where: { id: c.id } });
    expect(a.tahapKeluar, 'REACTIVATE membersihkan').toBeNull();

    await kerjakanTes(anon, link!, { nama: c.nama, email: c.email });
    await hasilSesi(sessionId!);

    await aksiSesi(admin.api, sessionId!, { action: 'DECIDE', decision: 'RESERVE', note: 'uji cadangan' });
    a = await prisma.application.findUniqueOrThrow({ where: { id: c.id } });
    expect([a.status, a.tahapCadangan], 'RESERVE: status tetap LINKED, tahap cadangan tercatat').toEqual(['LINKED', 'PSIKOTES']);
    await harapTab(c.id, 'CADANGAN');

    // BUG-006 (29 Okt 2026): keputusan atas hasil tes hanya di tab Psikotes/Tes teknis —
    // dari Cadangan ditolak 409 (uji ulang 18/11: harapan lama "INTERVIEW lolos" usang).
    await aksiSesi(admin.api, sessionId!, { action: 'DECIDE', decision: 'INTERVIEW', note: '' }, 409);
    await harapTab(c.id, 'CADANGAN');

    // Tidak lolos dari Cadangan: tahap keluar = tab SEBELUM aksi, bukan selalu PSIKOTES.
    await aksiLamaran(admin.api, c.id, { action: 'ABAIKAN', kabar: 'TIDAK', alasanKode: 'TEKNIS_BELUM_SESUAI' });
    a = await prisma.application.findUniqueOrThrow({ where: { id: c.id } });
    expect(a.tahapKeluar, 'Tidak lolos memakai tab sebenarnya, bukan selalu PSIKOTES').toBe('CADANGAN');
    const r = await prisma.riwayatTahap.findMany({ where: { applicationId: c.id, sumber: 'aksi' }, select: { keadaan: true } });
    expect(r.map((x) => x.keadaan)).toEqual(expect.arrayContaining(['sesi_dibatalkan', 'dibuka_lagi', 'cadangan', 'tidak_lolos']));
  });

  // ------------------------------------------------------------------ M3b
  test('M3b. cetak gabungan memakai ProfilHasil; 9 pola HRD saja, 4 hal di HRD & /u', async ({ admin, anon }) => {
    const html = bersih(await (await admin.api.get(`/hrd/sessions/${ctx.sesiG1}/hasil`)).text());
    expect(html).toContain('Rahasia');
    expect(html, 'ringkasan PAPI buatan sendiri dibuang').not.toContain('Lima faktor tertinggi');
    expect(html, 'Kraepelin ikut tampil').toContain('Hasil Kraepelin (bentuk kotak)');
    expect(html).toContain('Hal yang perlu dihindari saat membaca hasil');
    expect(html).toContain('pola Ketelitian × Kecepatan');

    const u = await tambahUser(admin, ctx.lowG1, 'Pembaca hasil', surel('user'), { terimaPsikotes: true });
    await kirim(admin.api, `/api/hrd/sessions/${ctx.sesiG1}/kirim-hasil`, { userIds: [u.id] });
    const linkU = tautanTerakhir(u.email, '/u/');
    const uHtml = bersih(await (await anon.get(new URL(linkU).pathname)).text());
    expect(uHtml, '/u: 4 hal tampil').toContain('Hal yang perlu dihindari saat membaca hasil');
    expect(uHtml, '/u: 9 pola TIDAK').not.toContain('pola Ketelitian × Kecepatan');
  });

  // ------------------------------------------------------------------ G2 + K-M
  test('G2. route jawaban menolak Tidak lolos & menimpa keputusan; prescreening /s/ bernomor', async ({ admin, anon }) => {
    const low = await buatLowongan(admin, { nama: 'Gerbang Prescreening', tes: ['PAPI'], mode: 'APLIKASI', form: true });
    const c = await buatKandidat(admin, low.id, 'G2 Kandidat', surel('g2'));
    await lolosCv(admin, c);
    await harapTab(c.id, 'LOLOS_CV');
    const n = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL' });
    await kirim(admin.api, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PRESCREENING', lamaranId: c.id, saluran: 'EMAIL', perihal: n.perihal, isi: n.isi });
    const link = tautanTerakhir(c.email, '/s/');
    const halaman = bersih(await (await anon.get(new URL(link).pathname)).text());
    expect(halaman, 'K-M: soal prescreening bernomor').toContain('1. Berapa lama pengalaman Anda?');

    const sub = await prisma.screeningSubmission.findFirstOrThrow({
      where: { applicationId: c.id, jenis: 'PRESCREENING' },
      include: { forms: { include: { form: { include: { pertanyaan: { orderBy: { sequence: 'asc' } } } } } }, position: true },
    });
    const soal = sub.forms.flatMap((f) => f.form.pertanyaan);
    await kirim(anon, `/api/screening/${tokenS(link)}`, {
      aksi: 'SETUJU',
      nama: c.nama,
      email: c.email,
      jabatan: sub.position?.jabatan ?? '',
      posisi: sub.position?.posisi ?? '',
      jawaban: soal.map((q) => ({ questionId: q.id, nilai: q.bentuk === 'YA_TIDAK' ? 'YA' : '2 tahun' })),
    });
    await ditolak(admin.api, `/api/hrd/screening/jawaban/${sub.id}`, { hasil: 'TIDAK_LOLOS', catatan: 'uji G2' }, [409]);
    await kirim(admin.api, `/api/hrd/screening/jawaban/${sub.id}`, { hasil: 'CADANGAN', catatan: 'uji G2' });
    await ditolak(admin.api, `/api/hrd/screening/jawaban/${sub.id}`, { hasil: 'LANJUT' }, [409]);
    await harapTab(c.id, 'CADANGAN');
  });

  // ------------------------------------------------------------------ G3, G4, G5, P15
  test('G3/G4/G5/P15. tautan hanya dari tab penerbitnya; lamaran keluar tidak ditarik "Pakai lamaran ini"', async ({ admin }) => {
    const low = await buatLowongan(admin, { nama: 'Gerbang Tanpa Prescreening', tes: ['PAPI'], mode: 'APLIKASI' });
    const c = await buatKandidat(admin, low.id, 'G3 Kandidat', surel('g3'));
    await lolosCv(admin, c);
    await harapTab(c.id, 'PSIKOTES');
    // P15: kandidat Lolos CV tanpa jejak terbaca untuk penegasan pemetaan.
    expect((await lolosCvTanpaJejak(low.id)).nama).toContain(c.nama);

    const n = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL' });
    await ditolak(admin.api, '/api/hrd/kiriman', { action: 'KIRIM', jenis: 'PRESCREENING', lamaranId: c.id, saluran: 'EMAIL', perihal: n.perihal, isi: n.isi }, [400, 409]);
    await harapTab(c.id, 'PSIKOTES', 'G3: tidak ditarik kembali ke Lolos CV');

    await ditolak(admin.api, '/api/hrd/screening/tautan', { applicationId: c.id, jenis: 'UJIAN' }, [409]);
    await harapTab(c.id, 'PSIKOTES', 'G4: tidak dipindah ke Tes teknis');

    const t = await buatKandidat(admin, low.id, 'G5 Tidak lolos', surel('g5'));
    // Tidak lolos dari Inbox: alasan (kode)     await aksiLamaran(admin.api, t.id, { action: 'ABAIKAN', kabar: 'TIDAK' }); posisi wajib sejak 26 Okt 2026.
    await aksiLamaran(admin.api, t.id, { action: 'ABAIKAN', kabar: 'TIDAK', alasanKode: 'TEKNIS_BELUM_SESUAI', positionId: low.id });
    const r = await ditolak(
      admin.api,
      '/api/hrd/lamaran/manual',
      {
        source: 'REFERENSI',
        applicantName: t.nama,
        applicantEmail: t.email,
        phone: '081200000777',
        positionId: low.id,
        tahap: 'LOLOS_CV',
        receivedAt: new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10),
        pakaiLamaranId: t.id,
      },
      [409],
    );
    expect(r.teks).toContain('final'); // "Buka lagi" dihapus (9i, 30 Okt 2026)
    await harapTab(t.id, 'TIDAK_LOLOS', 'G5: tetap Tidak lolos');
  });

  // ------------------------------------------------------------------ I14 + putaran 3
  test('I14. kiriman ulang jawaban Kraepelin yang sama tidak memajukan answeredAt; putaran 3: Buat link baru…', async ({ admin, anon }) => {
    const low = await buatLowongan(admin, { nama: 'Gerbang Kraepelin', tes: ['KRAEPELIN_KOTAK'], mode: 'APLIKASI' });
    ctx.lowI14 = low.id;
    const c = await buatKandidat(admin, low.id, 'I14 Kandidat', surel('i14'));
    await lolosCv(admin, c);
    const { link, sessionId } = await buatLinkTes(admin, c);
    await isiProfil(anon, link!, c.nama, c.email);
    const a = await prisma.testAttempt.findFirstOrThrow({ where: { testSessionId: sessionId }, select: { id: true, testDefinitionId: true } });
    const item = await prisma.testItem.findFirstOrThrow({ where: { testDefinitionId: a.testDefinitionId }, orderBy: { itemNumber: 'asc' } });
    const api = `/api/candidate/${tokenDari(link!)}/attempt/${a.id}`;
    await kirim(anon, `${api}/start`, {});
    await kirim(anon, `${api}/answer`, { testItemId: item.id, answer: { angka: 3 }, timeSpentMs: 400 });
    const t0 = (await prisma.rawResponse.findFirstOrThrow({ where: { testAttemptId: a.id, testItemId: item.id } })).answeredAt;
    await new Promise((s) => setTimeout(s, 1500));
    await kirim(anon, `${api}/answer`, { testItemId: item.id, answer: { angka: 3 }, timeSpentMs: 900 });
    const t1 = (await prisma.rawResponse.findFirstOrThrow({ where: { testAttemptId: a.id, testItemId: item.id } })).answeredAt;
    expect(t1.getTime(), 'answeredAt tidak bergeser').toBe(t0.getTime());
    await ditolak(anon, `${api}/answer`, { testItemId: item.id, answer: { angka: 4 } }, [409]);

    // Putaran 3: jalur RELINK. Tombol "Buat link baru…" DIBUANG dari tab Psikotes
    // (Tahap 4 rencana 9i, 9h butir 2) — kode servernya tetap, diuji lewat API.
    await kirim(admin.api, `/api/hrd/sessions/${sessionId}`, { action: 'RELINK', alasan: 'Uji akhir: link lama dianggap bocor.' });
    await expect
      .poll(async () => (await prisma.testSession.findUniqueOrThrow({ where: { id: sessionId! } })).linkBaruSejak !== null)
      .toBe(true);
    expect(await prisma.riwayatTahap.count({ where: { applicationId: c.id, keadaan: 'link_diganti' } })).toBe(1);
  });

  // ------------------------------------------------------------------ M1b
  test('M1b. tes teknis pilihan ganda tanpa kunci; formulir data diri berlangkah, berulang, WhatsApp', async ({ admin, anon }) => {
    // K-H
    const u = await kirim<{ id: string }>(admin.api, '/api/hrd/screening/form', { action: 'BARU', judul: `${AWALAN} Tes teknis PG ${k}`, peran: 'UJIAN' });
    await kirim(admin.api, `/api/hrd/screening/form/${u.id}`, {
      action: 'SIMPAN',
      judul: `${AWALAN} Tes teknis PG ${k}`,
      jenisId: null,
      pertanyaan: [{ label: 'Pendekatan mana yang Anda pilih?', bentuk: 'PILIHAN_SATU', pilihan: ['A', 'B'], kunci: ['A'], wajib: true }],
    });
    await kirim(admin.api, `/api/hrd/screening/form/${u.id}`, { action: 'TERBITKAN', berlakukan: true });
    const pg = await prisma.screeningQuestion.findFirstOrThrow({ where: { form: { OR: [{ id: u.id }, { akarId: u.id }], publishedAt: { not: null } } } });
    expect([pg.bentuk, pg.kunci], 'pilihan ganda tersimpan TANPA kunci').toEqual(['PILIHAN_SATU', []]);

    // K-I/K-J/K-K
    const j = await kirim<{ id: string }>(admin.api, '/api/hrd/screening/jenis-form', { nama: `${AWALAN} Data diri ${k}`, keterangan: 'uji akhir' });
    const f = await kirim<{ id: string }>(admin.api, '/api/hrd/screening/form', { action: 'BARU', judul: `${AWALAN} Data diri ${k}`, peran: 'FORM', jenisId: j.id });
    await kirim(admin.api, `/api/hrd/screening/form/${f.id}`, {
      action: 'SIMPAN',
      judul: `${AWALAN} Data diri ${k}`,
      jenisId: j.id,
      pertanyaan: [
        { label: 'Tempat lahir', bentuk: 'TEKS_SINGKAT', pilihan: [], wajib: true },
        { label: 'Pengalaman kerja', bentuk: 'JUDUL_BAGIAN', pilihan: [], wajib: false, berulang: true, maksBaris: 2 },
        { label: 'Nama perusahaan', bentuk: 'TEKS_SINGKAT', pilihan: [], wajib: true },
      ],
    });
    await kirim(admin.api, `/api/hrd/screening/form/${f.id}`, { action: 'TERBITKAN', berlakukan: true });
    const low = await buatLowongan(admin, { nama: 'Data diri', tes: [], mode: 'APLIKASI' });
    await aksiLowongan(admin.api, low.id, { action: 'SCREENING', naskahId: null, formIds: [f.id], ujianIds: [], prescreeningIds: [], modePrescreening: 'APLIKASI' });
    const c = await buatKandidat(admin, low.id, 'M1b Kandidat', surel('m1b'));
    const t = await kirim<{ id: string; link: string }>(admin.api, '/api/hrd/screening/tautan', { applicationId: c.id, jenis: 'FORM' });
    const tok = tokenS(t.link);
    const soal = await prisma.screeningQuestion.findMany({
      where: { form: { OR: [{ id: f.id }, { akarId: f.id }], publishedAt: { not: null } } },
      orderBy: { sequence: 'asc' },
    });
    const [tempat, judul, pt] = soal;
    const asal = await prisma.application.findUniqueOrThrow({ where: { id: c.id }, select: { phone: true } });
    const isi = (baris: string[], telepon: string) => ({
      nama: c.nama,
      email: c.email,
      jabatan: 'Staff',
      posisi: low.posisi,
      telepon,
      jawaban: [
        { questionId: tempat.id, nilai: 'Malang' },
        { questionId: judul.id, nilai: null, baris: baris.map((b) => [{ questionId: pt.id, nilai: b }]) },
      ],
    });

    await kirim(anon, `/api/screening/${tok}`, { aksi: 'SIMPAN_SEMENTARA', langkah: 1, isian: isi([], asal.phone ?? '') });
    let s = await prisma.screeningSubmission.findUniqueOrThrow({ where: { id: t.id } });
    expect([s.status, s.namaDiisi, s.langkahTerakhir], 'simpan sementara BUKAN menjawab').toEqual(['MENUNGGU', null, 1]);
    expect(await prisma.riwayatTahap.count({ where: { applicationId: c.id, keadaan: 'menjawab' } })).toBe(0);
    const resume = bersih(await (await anon.get(`/s/${tok}`)).text());
    expect(resume, 'membuka lagi melanjutkan dari langkah terakhir').toContain('Langkah 2 dari 2');

    await ditolak(anon, `/api/screening/${tok}`, { aksi: 'SETUJU', ...isi(['A', 'B', 'C'], '081299990000') }, [409]);
    await kirim(anon, `/api/screening/${tok}`, { aksi: 'SETUJU', ...isi(['PT Satu', 'PT Dua'], '081299990000') });
    s = await prisma.screeningSubmission.findUniqueOrThrow({ where: { id: t.id } });
    expect(s.teleponDiisi).toBe('081299990000');
    expect(s.isianSementara).toBeNull();
    expect(JSON.stringify(s.jawaban)).toContain('PT Dua');
    expect((await prisma.application.findUniqueOrThrow({ where: { id: c.id } })).phone, 'nomor lamaran TIDAK berubah').toBe(asal.phone);
    const jw = await (await admin.api.get(`/api/hrd/screening/jawaban/${t.id}`)).json();
    expect(jw.baris.koreksiTelepon?.nomor, 'HRD melihat koreksi nomor').toBe('081299990000');
  });

  // ------------------------------------------------------------------ K-L
  test('K-L. kartu lowongan tanpa saklar; tutup dari Rincian dengan penegasan; pop-up Buka lowongan baru', async ({ admin }) => {
    const { page } = admin;
    const low = await buatLowongan(admin, { nama: 'Kartu Ringkas', tes: ['PAPI'], mode: 'APLIKASI' });
    await lolosCv(admin, await buatKandidat(admin, low.id, 'K-L Kandidat berjalan', surel('kl')));
    ctx.lowKL = low.id;
    await page.goto('/hrd/pengaturan-lowongan?tab=lowongan');
    // Kartu = div.rounded-xl TERDALAM yang memuat judulnya.
    const kartu = page.locator('div.rounded-xl').filter({ has: page.getByRole('heading', { name: new RegExp('Kartu Ringkas') }) }).last();
    await expect(kartu.getByRole('link', { name: 'Rincian lowongan' })).toBeVisible();
    await expect(kartu.getByRole('button', { name: 'Tutup lowongan' })).toHaveCount(0);

    await page.goto(`/hrd/pengaturan-lowongan/${ctx.lowKL}`);
    await page.getByRole('button', { name: 'Tutup lowongan' }).first().click();
    await expect(page.getByText('lowongan ini masih berjalan', { exact: false })).toBeVisible();
    await page.getByRole('button', { name: 'Tutup lowongan', exact: true }).last().click();
    await expect.poll(async () => (await prisma.position.findUniqueOrThrow({ where: { id: ctx.lowKL } })).isActive).toBe(false);
    // Membuka lagi juga ditegaskan (kotak "Buka lagi lowongan").
    await page.getByRole('button', { name: 'Buka lagi' }).first().click();
    await page.getByRole('button', { name: 'Buka lagi' }).last().click();
    await expect.poll(async () => (await prisma.position.findUniqueOrThrow({ where: { id: ctx.lowKL } })).isActive).toBe(true);

    await page.goto('/hrd/pengaturan-lowongan?tab=lowongan');
    await page.getByRole('button', { name: 'Buka lowongan baru' }).click();
    await page.getByPlaceholder('Internship / Magang').fill('Staff');
    await page.getByPlaceholder('Data Analyst').fill(`${AWALAN} Pop-up ${k}`);
    await page.getByRole('button', { name: 'Buka & atur rincian' }).click();
    await page.waitForURL(/\/hrd\/pengaturan-lowongan\/[a-z0-9]+$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Pop-up');
  });

  // ------------------------------------------------------------------ M2b
  // 24 November 2026: halaman Kandidat jadi dua tab — Pipeline (Alur rekrutmen; "Perlu tindakan"
  // & "Posisi" dilebur ke kartu tahap) dan Laporan (Lama proses per kandidat, Keluar dari proses).
  // "Waktu per tahap" & "Perjalanan per kandidat" dibuang.
  test('M2b. halaman Kandidat: tab Pipeline & Laporan', async ({ admin }) => {
    const html = bersih(await (await admin.api.get('/hrd')).text());
    for (const t of ['Alur rekrutmen', 'perlu ditinjau HRD', 'Pipeline', 'Laporan']) {
      expect(html, t).toContain(t);
    }
    expect(html).not.toContain('Kandidat hired');
    const laporan = bersih(await (await admin.api.get('/hrd?tampil=laporan')).text());
    for (const t of ['Lama proses per kandidat', 'Keluar dari proses']) expect(laporan, t).toContain(t);
    for (const t of ['Waktu per tahap', 'Perjalanan per kandidat']) expect(laporan, t).not.toContain(t);
    // Angka Posisi = fungsi hitung tab Progress rekrutmen (ringkasTabCorong + kotak masuk).
    const r = await bacaRingkasanKandidat({ periode: '90', positionId: null, departemenId: null });
    const corong = ringkasTabCorong(await bacaCorongRingkas({}), new Map((await ringkasSemuaLowongan()).map((l) => [l.id, l.memakai])), new Date());
    const kotakNew = await prisma.application.count({ where: { ...KOTAK_MASUK, status: 'NEW' } });
    expect(r.posisi.find((p) => p.tab === 'BELUM_SCREENING')?.jumlah).toBe((corong.jumlah.BELUM_SCREENING ?? 0) + kotakNew);
    expect(r.posisi.find((p) => p.tab === 'PSIKOTES')?.jumlah).toBe(corong.jumlah.PSIKOTES ?? 0);
    expect(r.berjalan).toBe(r.posisi.filter((p) => p.tab !== 'BERGABUNG').reduce((x, p) => x + p.jumlah, 0));
  });
});
