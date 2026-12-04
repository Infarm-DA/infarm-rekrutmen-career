/**
 * Tidak lolos di SETIAP tahap, Mengundurkan diri, dan Cadangan — aturan
 * `tidak-lolos.ts` dari sisi server: jalur yang salah ditolak, alasan wajib
 * ditagih, dan tab tujuannya benar.
 *
 * Sejak 26 Oktober 2026 (keputusan HRD) alasan Tidak lolos = KODE dropdown
 * (`alasanKode`), WAJIB di semua jalur termasuk Inbox; `note` cuma catatan
 * tambahan. Penolakan tanpa kode = 400.
 */
import {
  test,
  expect,
  prisma,
  aksiLamaran,

  buatKandidat,
  buatLinkTes,
  ditolak,
  harapTab,
  kerjakanTes,
  lolosCv,
  lowonganContoh,
  sesiDari,
  suratUntuk,
} from '../bantu/uji';

const ALASAN = { alasanKode: 'TEKNIS_BELUM_SESUAI' } as const;

test.describe('5. Tidak lolos di setiap tahap', () => {
  test('Inbox — alasan (kode) wajib', async ({ admin }) => {
    const C = await lowonganContoh('C');
    const k = await buatKandidat(admin, C.id, 'Gugur Inbox');
    await ditolak(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'ABAIKAN', kabar: 'TIDAK' }, [400]);
    // Catatan diisi: alasan yang wajib catatan (Pengaturan → Alasan) ditolak tanpa catatan —
    // di staging semua alasan Tidak lolos sedang wajib catatan (disesuaikan 4 Desember 2026).
    await aksiLamaran(admin.api, k.id, { action: 'ABAIKAN', kabar: 'TIDAK', note: 'Berkas kurang (uji)', ...ALASAN });
    await harapTab(k.id, 'TIDAK_LOLOS');
    // "Buka lagi" dihapus (9i, 30 Okt 2026): Tidak lolos final — server menolak.
    await aksiLamaran(admin.api, k.id, { action: 'BUKA_LAGI' }, 409);
    await harapTab(k.id, 'TIDAK_LOLOS');
  });

  test('Lolos CV, prescreening belum dikirim — alasan (kode) wajib', async ({ admin }) => {
    const A = await lowonganContoh('A');
    const k = await buatKandidat(admin, A.id, 'Gugur Lolos CV');
    await lolosCv(admin, k);
    await harapTab(k.id, 'LOLOS_CV');
    await ditolak(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'ABAIKAN', kabar: 'EMAIL' }, [400]);
    await aksiLamaran(admin.api, k.id, { action: 'ABAIKAN', kabar: 'EMAIL', note: 'Berkas kurang (uji)', ...ALASAN });
    await harapTab(k.id, 'TIDAK_LOLOS');
    expect(suratUntuk(k.email).length, 'surat penolakan tertahan').toBe(1);
  });

  test('Psikotes belum mulai — jalur TOLAK_SEBELUM_TES, sesi dibatalkan', async ({ admin }) => {
    const C = await lowonganContoh('C');
    const k = await buatKandidat(admin, C.id, 'Gugur Sebelum Tes');
    await lolosCv(admin, k);
    await buatLinkTes(admin, k);
    // Jalur yang salah (ABAIKAN) ditolak walau alasannya lengkap.
    await ditolak(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'ABAIKAN', kabar: 'TIDAK', ...ALASAN });
    await ditolak(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'TOLAK_SEBELUM_TES', note: '', kabar: 'TIDAK' }, [400]);
    await aksiLamaran(admin.api, k.id, { action: 'TOLAK_SEBELUM_TES', note: 'Posisi sudah terisi (uji)', kabar: 'TIDAK', ...ALASAN });
    await harapTab(k.id, 'TIDAK_LOLOS');
    const sesi = await prisma.testSession.findUniqueOrThrow({ where: { id: await sesiDari(k.id) }, select: { status: true } });
    expect(sesi.status).toBe('CANCELLED');
  });

  test('Psikotes SEDANG dikerjakan — ditolak, tunggu selesai', async ({ admin, anon }) => {
    const C = await lowonganContoh('C');
    const k = await buatKandidat(admin, C.id, 'Sedang Tes');
    await lolosCv(admin, k);
    const { link } = await buatLinkTes(admin, k);
    await kerjakanTes(anon, link!, { nama: k.nama, email: k.email, berhentiSetelahMulai: true });
    for (const action of ['ABAIKAN', 'TOLAK_SEBELUM_TES', 'TOLAK_HASIL_TES']) {
      await ditolak(admin.api, `/api/hrd/lamaran/${k.id}`, { action, note: 'Coba hentikan (uji)', kabar: 'TIDAK', ...ALASAN });
    }
    await harapTab(k.id, 'PSIKOTES');
  });

  test('Hasil psikotes — Tidak lolos lewat Tinjau hasil, surat penolakan tertahan', async ({ admin, anon }) => {
    const F = await lowonganContoh('F'); // F: PAPI + DISC, paket pendek
    const k = await buatKandidat(admin, F.id, 'Gugur Hasil');
    // F memakai prescreening WA tanpa template: kandidatnya TERTAHAN di Lolos CV (P7).
    await lolosCv(admin, k);
    await harapTab(k.id, 'LOLOS_CV', 'P7: lowongan WA bersoal tanpa template menahan di Lolos CV');
    await aksiLamaran(admin.api, k.id, { action: 'PINDAH_PSIKOTES' });
    const { link } = await buatLinkTes(admin, k);
    await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
    await harapTab(k.id, 'PSIKOTES');
    await ditolak(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'TOLAK_HASIL_TES', note: '', kabar: 'TIDAK' }, [400]);
    await aksiLamaran(admin.api, k.id, { action: 'TOLAK_HASIL_TES', note: 'Profil kurang cocok (uji)', kabar: 'EMAIL', ...ALASAN });
    await harapTab(k.id, 'TIDAK_LOLOS');
    expect(suratUntuk(k.email).some((s) => !s.teks.includes('{{'))).toBe(true);
  });

  test('Tes teknis & Interview — alasan (kode) wajib', async ({ admin }) => {
    const D = await lowonganContoh('D');
    const kt = await buatKandidat(admin, D.id, 'Gugur Tes Teknis');
    await lolosCv(admin, kt);
    // Alur gabung (9i): lowongan tes teknis saja berangkat dari tab Psikotes & Tes
    // teknis (kunci PSIKOTES, src/lib/tahap.ts:724–728) — disesuaikan 16 November 2026.
    await harapTab(kt.id, 'PSIKOTES');
    await ditolak(admin.api, `/api/hrd/lamaran/${kt.id}`, { action: 'ABAIKAN', note: 'Tes teknis kurang (uji)', kabar: 'TIDAK' }, [400]);
    await aksiLamaran(admin.api, kt.id, { action: 'ABAIKAN', note: 'Tes teknis kurang (uji)', kabar: 'TIDAK', ...ALASAN });
    await harapTab(kt.id, 'TIDAK_LOLOS');

    const E = await lowonganContoh('E');
    const ki = await buatKandidat(admin, E.id, 'Gugur Interview');
    await lolosCv(admin, ki);
    await harapTab(ki.id, 'INTERVIEW');
    await ditolak(admin.api, `/api/hrd/lamaran/${ki.id}`, { action: 'ABAIKAN', note: 'Interview kurang (uji)', kabar: 'TIDAK' }, [400]);
    await aksiLamaran(admin.api, ki.id, { action: 'ABAIKAN', note: 'Interview kurang (uji)', kabar: 'TIDAK', ...ALASAN });
    await harapTab(ki.id, 'TIDAK_LOLOS');
  });

  test('Mengundurkan diri di tab Psikotes → pembatal ditutup (9i), link tetap hidup', async ({ admin }) => {
    const C = await lowonganContoh('C');
    const k = await buatKandidat(admin, C.id, 'Mundur');
    await lolosCv(admin, k);
    await buatLinkTes(admin, k);
    await aksiLamaran(admin.api, k.id, { action: 'MUNDUR', alasanKode: 'TAWARAN_LAIN', alasan: 'Diterima di tempat lain (uji)' });
    await harapTab(k.id, 'MENGUNDURKAN_DIRI');
    const sesi = await prisma.testSession.findUniqueOrThrow({ where: { id: await sesiDari(k.id) }, select: { status: true } });
    expect(sesi.status, 'link yang masih hidup tidak disentuh').toBe('PENDING');
    await ditolak(admin.api, `/api/hrd/lamaran/${k.id}`, { action: 'ABAIKAN', note: 'x', kabar: 'TIDAK', ...ALASAN });
    // 9i (30 Okt 2026): mundur dari tahap tes tidak bisa dibatalkan.
    await aksiLamaran(admin.api, k.id, { action: 'BATAL_MUNDUR' }, 409);
    await harapTab(k.id, 'MENGUNDURKAN_DIRI');
  });

  test('Cadangan di Interview → batal → kembali', async ({ admin }) => {
    const E = await lowonganContoh('E');
    const k = await buatKandidat(admin, E.id, 'Cadangan');
    await lolosCv(admin, k);
    await aksiLamaran(admin.api, k.id, { action: 'CADANGAN', alasan: 'Pembanding lebih dulu (uji)' });
    await harapTab(k.id, 'CADANGAN');
    await aksiLamaran(admin.api, k.id, { action: 'BATAL_CADANGAN' });
    await harapTab(k.id, 'INTERVIEW');
  });

  test('Keputusan dari halaman sesi ditolak sebelum ada tes yang selesai', async ({ admin }) => {
    const C = await lowonganContoh('C');
    const k = await buatKandidat(admin, C.id, 'Keputusan Dini');
    await lolosCv(admin, k);
    const { sessionId } = await buatLinkTes(admin, k);
    await ditolak(admin.api, `/api/hrd/sessions/${sessionId}`, { action: 'DECIDE', decision: 'INTERVIEW', note: 'Terlalu dini (uji)' });
    await harapTab(k.id, 'PSIKOTES');
  });
});
