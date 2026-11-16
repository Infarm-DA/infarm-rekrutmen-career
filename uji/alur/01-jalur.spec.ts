/**
 * Jalur pelamar sampai hasil psikotes muncul — satu `describe` per jalur
 * pemetaan lowongan (peta-dampak §1).
 */
import {
  test,
  expect,
  prisma,
  aksiLamaran,
  aksiSesi,
  buatKandidat,
  buatLinkTes,
  ditolak,
  harapTab,
  hasilSesi,
  jawabTesTeknis,
  kerjakanTes,
  kirim,
  kirimPsikotesEmail,
  lolosCv,
  lowonganContoh,
  sesiDari,
  suratUntuk,
  tabDari,
  tautanTerakhir,
} from '../bantu/uji';
import { CONTOH_PRESCREENING_WA, naskahBawaan } from '../../src/lib/template-kiriman';

test.describe('1. Jalur lengkap tanpa prescreening (lowongan C)', () => {
  test('Inbox → Lolos CV melompat ke Psikotes → 5 tes → hasil → tes teknis (link sama) → Interview', async ({ admin, anon }) => {
    const C = await lowonganContoh('C');
    const k = await buatKandidat(admin, C.id, 'Jalur Lengkap');
    await harapTab(k.id, 'BELUM_SCREENING');

    await lolosCv(admin, k);
    await harapTab(k.id, 'PSIKOTES', 'tanpa prescreening, Lolos CV langsung ke Psikotes');

    const link = await kirimPsikotesEmail(admin, k);
    expect(suratUntuk(k.email).length, 'undangan tes tertahan, tidak berangkat').toBeGreaterThan(0);

    await kerjakanTes(anon, link, { nama: k.nama, email: k.email });
    const sesiId = await sesiDari(k.id);
    await expect
      .poll(async () => (await hasilSesi(sesiId)).filter((h) => h.status === 'CALCULATED').length, {
        timeout: 180_000,
        message: 'kelima hasil terhitung',
      })
      .toBe(5);

    // Layar: tab Psikotes memuat kandidatnya, jendela "Tinjau hasil" menampilkan kelima tes.
    await admin.page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${C.id}`);
    const baris = admin.page.getByRole('row', { name: new RegExp(k.nama) });
    await expect(baris).toBeVisible();
    await baris.getByRole('button', { name: /Tinjau hasil/ }).click();
    for (const nama of ['PAPI', 'DISC', 'Belbin', 'Kraepelin', 'CFIT']) {
      await expect(admin.page.getByRole('dialog').getByText(new RegExp(nama)).first()).toBeVisible();
    }

    // Alur gabung (9i, disesuaikan 16 November 2026): tes teknis ikut di link yang
    // SAMA. "Lanjut interview" ditolak sebelum tes teknisnya dijawab
    // (src/lib/sessions.ts, PESAN_TES_TEKNIS_BELUM); sesudah dijawab baru boleh.
    await ditolak(admin.api, `/api/hrd/sessions/${sesiId}`, { action: 'DECIDE', decision: 'INTERVIEW', note: 'Terlalu dini (uji)' }, [409]);
    await jawabTesTeknis(anon, link, sesiId);
    await aksiSesi(admin.api, sesiId, { action: 'DECIDE', decision: 'INTERVIEW', note: 'Lolos psikotes & tes teknis (uji)' });
    await harapTab(k.id, 'INTERVIEW', 'psikotes & tes teknis selesai, lanjut interview');
  });
});

test.describe('2. Prescreening lewat WhatsApp (lowongan A)', () => {
  test('gerbang psikotes tertutup sampai "Lanjut" dicatat', async ({ admin }) => {
    const A = await lowonganContoh('A');
    const k = await buatKandidat(admin, A.id, 'Prescreening WA');
    await lolosCv(admin, k);
    await harapTab(k.id, 'LOLOS_CV');

    // Gerbang: tanpa keputusan "Lanjut", link psikotes ditolak server.
    await buatLinkTes(admin, k, 409);

    const r = await kirim<{ wa: { kirimanId: string } }>(admin.api, '/api/hrd/kiriman', {
      action: 'KIRIM',
      jenis: 'PRESCREENING_WA',
      lamaranId: k.id,
      saluran: 'WHATSAPP',
      isi: CONTOH_PRESCREENING_WA,
    });
    await kirim(admin.api, '/api/hrd/kiriman', { action: 'DIBUKA_WA', kirimanId: r.wa.kirimanId });
    expect((await tabDari(k.id)).keadaan).toBe('MENUNGGU_WA');
    await buatLinkTes(admin, k, 409);

    await aksiLamaran(admin.api, k.id, { action: 'PINDAH_PSIKOTES' });
    await harapTab(k.id, 'PSIKOTES');
    const link = await buatLinkTes(admin, k);
    expect(link.link).toContain('/t/');
  });
});

test.describe('3. Prescreening lewat aplikasi + SoW (lowongan B)', () => {
  async function jawabPrescreening(anon: Parameters<typeof kerjakanTes>[0], lamaranId: string, link: string, aksi: 'SETUJU' | 'TOLAK') {
    const sub = await prisma.screeningSubmission.findFirstOrThrow({
      where: { applicationId: lamaranId, jenis: 'PRESCREENING' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, forms: { select: { form: { select: { pertanyaan: { select: { id: true, bentuk: true, pilihan: true } } } } } } },
    });
    const pos = await prisma.application.findUniqueOrThrow({
      where: { id: lamaranId },
      select: { applicantName: true, applicantEmail: true, position: { select: { jabatan: true, posisi: true } } },
    });
    const jawaban = sub.forms
      .flatMap((f) => f.form.pertanyaan)
      .filter((p) => p.bentuk !== 'JUDUL_BAGIAN')
      .map((p) => ({ questionId: p.id, nilai: p.pilihan.length ? p.pilihan[0] : 'Jawaban contoh dari uji alur.' }));
    const isian = {
      nama: pos.applicantName ?? 'Contoh',
      email: pos.applicantEmail,
      jabatan: pos.position?.jabatan ?? '',
      posisi: pos.position?.posisi ?? '',
      jawaban,
    };
    const token = link.split('/s/')[1];
    expect((await anon.get(`/s/${token}`)).status(), 'halaman prescreening kandidat').toBe(200);
    await kirim(anon, `/api/screening/${token}`, aksi === 'SETUJU' ? { aksi, ...isian } : { aksi, alasan: 'Uji', isian });
    return sub.id;
  }

  async function kirimPrescreening(admin: Parameters<typeof lolosCv>[0], k: Awaited<ReturnType<typeof buatKandidat>>) {
    const n = naskahBawaan({ jenis: 'PRESCREENING', saluran: 'EMAIL', adaSow: true });
    await kirim(admin.api, '/api/hrd/kiriman', {
      action: 'KIRIM',
      jenis: 'PRESCREENING',
      lamaranId: k.id,
      saluran: 'EMAIL',
      perihal: n.perihal,
      isi: n.isi,
    });
    return tautanTerakhir(k.email, '/s/');
  }

  test('setuju SoW → tinjau "benar X dari Y" → Lanjut → paket sebagian dinilai', async ({ admin, anon }) => {
    const B = await lowonganContoh('B');
    const k = await buatKandidat(admin, B.id, 'Prescreening App');
    await lolosCv(admin, k);
    await harapTab(k.id, 'LOLOS_CV');
    await buatLinkTes(admin, k, 409);

    const tautan = await kirimPrescreening(admin, k);
    const subId = await jawabPrescreening(anon, k.id, tautan, 'SETUJU');
    expect((await tabDari(k.id)).keadaan).toBe('SIAP_DITINJAU');

    const baca = await (await admin.api.get(`/api/hrd/screening/jawaban/${subId}`)).text();
    expect(baca, 'tinjauan memuat nilai pilihan ganda').toMatch(/benar|kunci/i);

    await kirim(admin.api, `/api/hrd/screening/jawaban/${subId}`, { hasil: 'LANJUT', catatan: 'Cocok (uji)' });
    await harapTab(k.id, 'PSIKOTES');
    const link = await buatLinkTes(admin, k);
    await kerjakanTes(anon, link.link!, { nama: k.nama, email: k.email });
    const hasil = await hasilSesi(await sesiDari(k.id));
    expect(hasil.map((h) => h.testAttempt.testDefinition.code).sort()).toEqual(['DISC', 'PAPI']);
  });

  test('tidak bersedia SoW → jawaban tetap tersimpan → Tidak lolos wajib catatan', async ({ admin, anon }) => {
    const B = await lowonganContoh('B');
    const k = await buatKandidat(admin, B.id, 'SoW Ditolak');
    await lolosCv(admin, k);
    const tautan = await kirimPrescreening(admin, k);
    await jawabPrescreening(anon, k.id, tautan, 'TOLAK');
    expect((await tabDari(k.id)).tab, 'SoW ditolak = keterangan, bukan gugur otomatis').toBe('LOLOS_CV');

    await aksiLamaran(admin.api, k.id, { action: 'TOLAK_PRESCREENING', note: '', kabar: 'TIDAK' }, 400);
    // Alasan = kode dropdown, wajib sejak 26 Oktober 2026 (alasan-tidak-lolos.ts;
    // route lamaran `kabarPenolakan.alasanKode`). Tanpa kode → 400.
    await aksiLamaran(admin.api, k.id, { action: 'TOLAK_PRESCREENING', note: 'Tidak bersedia dengan SoW', kabar: 'EMAIL', alasanKode: 'TEKNIS_BELUM_SESUAI' });
    await harapTab(k.id, 'TIDAK_LOLOS');
    expect(suratUntuk(k.email).some((s) => /prescreening|Seleksi|lamaran/i.test(s.perihal))).toBe(true);
  });
});

test.describe('4. Lowongan tanpa psikotes', () => {
  // Alur gabung (9i butir 4 & 5): lowongan TES TEKNIS SAJA berangkat dari tab
  // "Psikotes & Tes teknis" (kunci PSIKOTES) — src/lib/tahap.ts:724–728.
  test('D: Lolos CV melompat ke tab Psikotes & Tes teknis (link gabung)', async ({ admin }) => {
    const D = await lowonganContoh('D');
    const k = await buatKandidat(admin, D.id, 'Tanpa Psikotes');
    await lolosCv(admin, k);
    await harapTab(k.id, 'PSIKOTES');
  });

  test('E: Lolos CV melompat ke Interview, dijadwalkan langsung', async ({ admin }) => {
    const E = await lowonganContoh('E');
    const k = await buatKandidat(admin, E.id, 'Langsung Interview');
    await lolosCv(admin, k);
    await harapTab(k.id, 'INTERVIEW');
    const users = await prisma.positionUser.findMany({ where: { positionId: E.id }, select: { id: true, email: true } });
    const besok = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    await aksiLamaran(admin.api, k.id, {
      action: 'INTERVIEW_LANGSUNG',
      mulai: `${besok}T09:00`,
      menit: 60,
      lokasi: 'Kantor contoh',
      userIds: users.map((u) => u.id),
    });
    await harapTab(k.id, 'INTERVIEW');
    expect(suratUntuk(users[0].email).length, 'surat internal ke user tertahan').toBeGreaterThan(0);
  });
});
