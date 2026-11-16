/**
 * Penegasan sebelum keputusan (27 Oktober 2026, permintaan HRD).
 *
 * Tiap tombol yang kini bertanya lebih dulu diklik di layar, penegasannya
 * dipotret, lalu dibatalkan atau diteruskan. Aturan alasan wajib (Perpanjang,
 * Tambah waktu pada tes yang sudah tertutup) juga diperiksa lewat route
 * langsung — layar bukan yang menjaga.
 */
import { mkdirSync } from 'node:fs';
import type { Page } from '@playwright/test';
import {
  test,
  expect,
  prisma,
  kirim,
  ditolak,
  aksiLamaran,
  aksiSesi,
  aksiLowongan,
  buatKandidat,
  lolosCv,
  buatLinkTes,
  kerjakanTes,
  tokenDari,
  type Hrd,
} from '../bantu/uji';
import { diLari } from '../bantu/keluaran';

// Folder lari ini (uji/bantu/keluaran.ts) — dulu selalu uji/hasil/peringatan, ditimpa tiap lari.
const KELUAR = diLari('tangkap', 'uji/hasil/peringatan');
mkdirSync(KELUAR, { recursive: true });
const foto = (page: Page, nama: string) => page.screenshot({ path: `${KELUAR}/${nama}.png` });
const dialog = (page: Page, judul: string | RegExp) =>
  page.getByRole('dialog').filter({ has: page.getByText(judul) }).last();

async function lowongan(admin: Hrd, nama: string, tes: string[], templateWa = false) {
  // Berawalan UJI_AWALAN supaya uji/f1f2/bersihkan.ts menemukannya (dan lamarannya).
  const posisi = `${process.env.UJI_AWALAN ?? 'UJI-PR —'} ${nama} ${Date.now().toString(36)}`;
  const r = await kirim<{ posisi: { id: string } }>(admin.api, '/api/hrd/lowongan', { jabatan: 'Staff', posisi });
  const id = r.posisi.id;
  await aksiLowongan(admin.api, id, { action: 'PAKET', testCodes: tes });
  if (templateWa) {
    await kirim(admin.api, '/api/hrd/kiriman', {
      action: 'TEMPLATE',
      jenis: 'PRESCREENING_WA',
      saluran: 'WHATSAPP',
      positionId: id,
      isi: 'Halo {{nama}}, ini prescreening {{posisi}}. Balas pesan ini ya.',
    });
  }
  return { id, posisi };
}

test('halaman sesi: Tambah waktu, Perpanjang, Cabut, Aktifkan kembali', async ({ admin, anon }) => {
  test.setTimeout(20 * 60_000);
  const { page } = admin;
  const low = await lowongan(admin, 'Penegasan sesi', ['PAPI', 'DISC']);
  const k = await buatKandidat(admin, low.id, 'Penegasan');
  await lolosCv(admin, k);
  const { link, sessionId } = await buatLinkTes(admin, k);
  await kerjakanTes(anon, link!, { nama: k.nama, email: k.email });
  const attempts = await prisma.testAttempt.findMany({
    where: { testSessionId: sessionId },
    orderBy: { sequence: 'asc' },
    select: { id: true, status: true },
  });
  expect(attempts.every((a) => ['SUBMITTED', 'AUTO_SUBMITTED', 'EXPIRED'].includes(a.status))).toBe(true);

  // Server: EXTRA_TIME pada tes tertutup tanpa alasan → 400; EXTEND tanpa alasan → 400.
  await ditolak(admin.api, `/api/hrd/sessions/${sessionId}`, { action: 'EXTRA_TIME', attemptId: attempts[1].id, minutes: 5 }, [400]);
  await ditolak(admin.api, `/api/hrd/sessions/${sessionId}`, { action: 'EXTEND', days: 3 }, [400]);
  await ditolak(admin.api, `/api/hrd/sessions/${sessionId}`, { action: 'EXTEND', days: 3, alasan: 'pendek' }, [400]);

  await page.goto(`/hrd/sessions/${sessionId}`);
  await foto(page, '01-sesi-awal');

  // Tambah waktu — tes tertutup: penegasan bahaya + alasan wajib.
  await page.getByRole('button', { name: 'Tambah waktu' }).first().click();
  const tw = dialog(page, 'Buka lagi tes yang sudah tertutup?');
  await expect(tw).toBeVisible();
  const lanjutTw = tw.getByRole('button', { name: 'Ya, buka lagi & tambah waktu' });
  await expect(lanjutTw).toBeDisabled();
  await foto(page, '02-tambah-waktu-tertutup-kosong');
  await tw.getByRole('textbox').fill('Uji penegasan — listrik padam di tengah tes');
  await expect(lanjutTw).toBeEnabled();
  await foto(page, '03-tambah-waktu-tertutup-terisi');
  await lanjutTw.click();
  await expect(tw).toBeHidden();
  const log = await prisma.reviewLog.findFirst({
    where: { testSessionId: sessionId, note: { contains: 'listrik padam' } },
    select: { note: true },
  });
  expect(log?.note, 'alasan tercatat di riwayat').toContain('Alasan:');

  // "Perpanjang masa berlaku" dihapus dari halaman sesi (9i, 30 Okt 2026) —
  // satu-satunya jalan "Perpanjang link" di tab Progress rekrutmen.
  await expect(page.getByRole('button', { name: 'Perpanjang masa berlaku' })).toHaveCount(0);

  // Batalkan lalu Aktifkan kembali — selagi tes yang dibuka lagi masih berjalan
  // (sesi yang semua tesnya selesai tidak bisa dibatalkan).
  await aksiSesi(admin.api, sessionId!, { action: 'CANCEL', note: 'uji penegasan' });
  await page.reload();
  await page.getByRole('button', { name: 'Aktifkan kembali' }).click();
  const akt = dialog(page, 'Aktifkan kembali sesi ini?');
  await expect(akt).toBeVisible();
  await foto(page, '07-aktifkan-kembali');
  await akt.getByRole('button', { name: 'Ya, aktifkan kembali' }).click();
  await expect(akt).toBeHidden();
  await expect
    .poll(async () => (await prisma.testSession.findUniqueOrThrow({ where: { id: sessionId! }, select: { status: true } })).status)
    .not.toBe('CANCELLED');

  // Cabut keputusan. Tes yang barusan dibuka lagi dikirim ulang kandidat dulu —
  // sejak 9i keputusan baru boleh diambil kalau SEMUA psikotes beres (sessions.ts).
  const terbuka = await prisma.testAttempt.findMany({
    where: { testSessionId: sessionId, status: 'IN_PROGRESS' },
    select: { id: true },
  });
  expect(terbuka.length, 'satu tes dibuka lagi oleh Tambah waktu').toBe(1);
  for (const a of terbuka) await kirim(anon, `/api/candidate/${tokenDari(link!)}/attempt/${a.id}/submit`, {});
  await aksiSesi(admin.api, sessionId!, { action: 'DECIDE', decision: 'INTERVIEW' });
  await page.reload();
  // Sejak BUG-006 (29 Oktober 2026) keputusan atas hasil tes hanya bisa diubah selama
  // kandidat di tab Psikotes/Tes teknis; "lanjut interview" memindahkannya ke Interview,
  // jadi Cabut sengaja tidak ada lagi di sini (dikunci uji/audit/keputusan-tahap.ts).
  await expect(page.getByRole('button', { name: 'Cabut', exact: true })).toHaveCount(0);
  await expect(page.getByText(/kandidat ini sudah di tahap Interview/)).toBeVisible();
  await foto(page, '06-cabut-tidak-ada');

  // Halaman hasil: Tandai untuk review SPV HRD — jendela, bukan window.prompt.
  const hasil = await prisma.testResult.findFirstOrThrow({ where: { testAttemptId: attempts[0].id }, select: { id: true } });
  await page.goto(`/hrd/results/${hasil.id}`);
  await page.getByRole('button', { name: 'Tandai untuk review SPV HRD' }).click();
  const spv = dialog(page, 'Tandai untuk review SPV HRD?');
  await expect(spv).toBeVisible();
  await spv.getByRole('textbox').fill('Uji penegasan — mohon dicek');
  await foto(page, '08-tandai-spv');
  await spv.getByRole('button', { name: 'Ya, tandai' }).click();
  await expect(spv).toBeHidden();
  await expect
    .poll(async () => (await prisma.testResult.findUniqueOrThrow({ where: { id: hasil.id }, select: { status: true } })).status)
    .toBe('FLAGGED_FOR_PSYCHOLOGIST');

  // Tinjau hasil: "Pindahkan ke …" bertanya dulu (9g, 31 Okt 2026 — dulu "Lolos, lanjut …"); Kirim hasil ke user bertanya dulu.
  await kirim(admin.api, `/api/hrd/lowongan/${low.id}`, {
    action: 'USER_TAMBAH',
    nama: 'Contoh Manajer Uji',
    email: `uji-pr.manajer.${Date.now().toString(36)}@contoh.test`,
    terimaPsikotes: true,
  });
  // Kandidat pertama sudah di Interview (keputusannya tidak bisa dicabut, BUG-006) —
  // Tinjau hasil memakai kandidat kedua yang tesnya selesai dan belum diputuskan.
  const k2 = await buatKandidat(admin, low.id, 'Penegasan Dua');
  await lolosCv(admin, k2);
  const { link: link2 } = await buatLinkTes(admin, k2);
  await kerjakanTes(anon, link2!, { nama: k2.nama, email: k2.email });
  await page.goto(`/hrd/lamaran?tab=PSIKOTES&posisi=${low.id}`);
  await page.getByRole('row').filter({ hasText: k2.nama }).getByRole('button', { name: 'Tinjau hasil' }).click();
  await page.getByRole('button', { name: /^Pindahkan ke / }).click();
  const lolos = dialog(page, 'Pindahkan ke Interview?');
  await expect(lolos).toBeVisible();
  await foto(page, '09-tinjau-hasil-lolos');
  await lolos.getByRole('button', { name: 'Batal' }).click();
  await expect(lolos).toBeHidden();

  await page.getByRole('button', { name: 'Kirim hasil ke user' }).first().click();
  await page.getByRole('button', { name: /^Kirim ke \d+ user/ }).click();
  const kh = dialog(page, /^Kirim hasil .*\?$/);
  await expect(kh).toBeVisible();
  await foto(page, '10-kirim-hasil-user');
  await kh.getByRole('button', { name: 'Batal' }).click();
  await expect(kh).toBeHidden();
});

test('Pengguna, lowongan, departemen, user peminta, jenis form, simulasi', async ({ admin }) => {
  test.setTimeout(15 * 60_000);
  const { page } = admin;

  // Nonaktifkan akun HRD → penegasan, dibatalkan.
  await page.goto('/hrd/pengguna');
  await page.getByRole('row').filter({ hasText: 'uji.hrd2@contoh.test' }).getByRole('button', { name: 'Nonaktifkan' }).click();
  const non = dialog(page, 'Nonaktifkan akun ini?');
  await expect(non).toBeVisible();
  await foto(page, '11-nonaktifkan-akun');
  await non.getByRole('button', { name: 'Batal' }).click();
  await expect(non).toBeHidden();

  // Saklar lowongan: tutup (tanpa kandidat) & buka lagi sama-sama ditegaskan.
  const low = await lowongan(admin, 'Penegasan lowongan', ['PAPI']);
  await page.goto(`/hrd/pengaturan-lowongan/${low.id}`);
  await page.getByRole('button', { name: 'Tutup lowongan' }).first().click();
  await expect(page.getByText(/Tutup lowongan .*\?/)).toBeVisible();
  await foto(page, '12-tutup-lowongan');
  await page.getByRole('button', { name: 'Tutup lowongan', exact: true }).last().click();
  await expect(page.getByText('Lowongan ditutup. Proses kandidat yang berjalan tetap jalan.')).toBeVisible();
  await page.getByRole('button', { name: 'Buka lagi' }).first().click();
  await expect(page.getByText(/Buka lagi lowongan .*\?/)).toBeVisible();
  await foto(page, '13-buka-lagi-lowongan');
  await page.getByRole('button', { name: 'Buka lagi', exact: true }).last().click();
  await expect(page.getByText('Lowongan dibuka lagi.')).toBeVisible();

  // User peminta nonaktif → "Aktifkan lagi" ditegaskan.
  const u = await kirim<{ user?: { id: string }; id?: string }>(admin.api, `/api/hrd/lowongan/${low.id}`, {
    action: 'USER_TAMBAH',
    nama: 'Contoh User Penegasan',
    email: `uji-pr.user.${Date.now().toString(36)}@contoh.test`,
  });
  const userRow = await prisma.positionUser.findFirstOrThrow({
    where: { positionId: low.id, nama: 'Contoh User Penegasan' },
    select: { id: true },
  });
  void u;
  await kirim(admin.api, `/api/hrd/lowongan/${low.id}`, { action: 'USER_AKTIF', userId: userRow.id, aktif: false });
  await page.reload();
  await page.getByRole('row').filter({ hasText: 'Contoh User Penegasan' }).getByRole('button', { name: 'Aktifkan lagi' }).click();
  await expect(page.getByText('Link hasil lamanya tidak pulih')).toBeVisible();
  await foto(page, '14-aktifkan-lagi-user');
  await page.getByRole('button', { name: 'Ya, aktifkan' }).click();
  await expect
    .poll(async () => (await prisma.positionUser.findUniqueOrThrow({ where: { id: userRow.id }, select: { isActive: true } })).isActive)
    .toBe(true);

  // Departemen: hapus dua langkah.
  const namaDept = `UJI-PR — Dept ${Date.now().toString(36)}`;
  await kirim(admin.api, '/api/hrd/departemen', { nama: namaDept });
  await page.reload();
  await page.getByRole('button', { name: 'Kelola', exact: true }).first().click();
  const kel = dialog(page, 'Kelola departemen');
  await kel.getByRole('listitem').filter({ hasText: namaDept }).getByRole('button', { name: 'Hapus' }).click();
  await expect(kel.getByText(`Hapus “${namaDept}”?`)).toBeVisible();
  await foto(page, '15-hapus-departemen');
  await kel.getByRole('button', { name: 'Ya, hapus' }).click();
  await expect(kel.getByText(`Hapus “${namaDept}”?`)).toBeHidden();
  // Daftar di jendela ini TIDAK ikut diperbarui sampai halaman dimuat ulang
  // (perilaku lama, di luar lingkup penegasan) — yang diperiksa database-nya.
  await expect.poll(() => prisma.departemen.count({ where: { nama: namaDept } })).toBe(0);

  // Jenis form: hapus dua langkah.
  const namaJenis = `UJI-PR — Jenis ${Date.now().toString(36)}`;
  await page.goto('/hrd/pengaturan-lowongan?tab=dokumen&jenis=data-diri');
  await page.getByRole('button', { name: /^Jenis form \(/ }).click();
  const kj = page.getByRole('dialog').last();
  await kj.locator('#nama-jenis').fill(namaJenis);
  await kj.getByRole('button', { name: /Tambah/ }).last().click();
  await kj.getByRole('listitem').filter({ hasText: namaJenis }).getByRole('button', { name: `Hapus jenis ${namaJenis}` }).click();
  await expect(kj.getByText('Hapus jenis ini?')).toBeVisible();
  await foto(page, '16-hapus-jenis-form');
  await kj.getByRole('button', { name: 'Ya, hapus' }).click();
  await expect(kj.getByText('Hapus jenis ini?')).toBeHidden();
  await expect.poll(() => prisma.jenisFormScreening.count({ where: { nama: namaJenis } })).toBe(0);

  // Simulasi: hapus ditegaskan.
  await kirim(admin.api, '/api/hrd/simulasi', { action: 'MULAI', testCodes: ['PAPI'], isiFormulir: false });
  await page.goto('/hrd/psikotes?tab=simulasi');
  await page.getByRole('button', { name: 'Hapus', exact: true }).first().click();
  const hs = dialog(page, 'Hapus simulasi ini?');
  await expect(hs).toBeVisible();
  await foto(page, '17-hapus-simulasi');
  await hs.getByRole('button', { name: 'Ya, hapus' }).click();
  await expect(hs).toBeHidden();
});

test('Progress rekrutmen: Pindahkan ke Psikotes (WA) & Cadangkan massal — penegasan berdaftar nama', async ({ admin }) => {
  test.setTimeout(10 * 60_000);
  const { page } = admin;
  const low = await lowongan(admin, 'Penegasan WA', ['PAPI'], true);

  // Pindahkan ke Psikotes (keputusan 9g): penegasan menyebut nama & tujuannya.
  const k = await buatKandidat(admin, low.id, 'WA');
  await lolosCv(admin, k);
  await page.goto(`/hrd/lamaran?tab=LOLOS_CV&posisi=${low.id}`);
  await page.getByRole('row').filter({ hasText: k.nama }).getByRole('button', { name: /^Tindakan lain untuk/ }).click();
  await page.getByRole('menu').getByRole('button', { name: /^Pindahkan ke / }).click();
  const lj = dialog(page, /^Pindahkan ke .*\?$/);
  await expect(lj).toBeVisible();
  await expect(lj.getByText(k.nama, { exact: false })).toBeVisible();
  await foto(page, '18-pindahkan-psikotes');
  await lj.getByRole('button', { name: 'Batal' }).click();
  await expect(lj).toBeHidden();

  // Cadangkan massal di Inbox.
  const a = await buatKandidat(admin, low.id, 'Inbox A');
  const b = await buatKandidat(admin, low.id, 'Inbox B');
  await page.goto(`/hrd/lamaran?tab=BELUM_SCREENING&posisi=${low.id}`);
  for (const x of [a, b]) await page.getByRole('row').filter({ hasText: x.nama }).getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Cadangkan…', exact: true }).click();
  const cd = dialog(page, 'Cadangkan 2 kandidat?');
  await expect(cd).toBeVisible();
  for (const x of [a, b]) await expect(cd.getByText(x.nama, { exact: false })).toBeVisible();
  await foto(page, '19-cadangan-massal');
  await cd.getByRole('button', { name: 'Ya, cadangkan' }).click();
  await expect(cd).toBeHidden();
  await expect
    .poll(async () => (await prisma.application.findUniqueOrThrow({ where: { id: a.id }, select: { status: true } })).status)
    .toBe('ON_HOLD');
  void aksiLamaran;
});

test('Penyunting dokumen: "Simpan sebagai versi N" mati kalau isinya sama dengan versi berlaku', async ({ admin }) => {
  test.setTimeout(5 * 60_000);
  const { page } = admin;
  const dok = await prisma.screeningForm.findFirst({
    where: { isActive: true, arsipPada: null, version: { not: null } },
    select: { id: true, akarId: true },
  });
  test.skip(!dok, 'staging belum punya dokumen yang terbit');
  await page.goto(`/hrd/pengaturan-lowongan/dokumen/${dok!.akarId ?? dok!.id}`);
  const versi = page.getByRole('button', { name: /^Simpan sebagai versi \d+/ });
  await expect(versi).toBeDisabled();
  await foto(page, '20-penyunting-versi-sama');
  // Satu perubahan kecil menghidupkannya; tidak disimpan.
  const judul = page.locator('input').first();
  await judul.fill((await judul.inputValue()) + ' (uji)');
  await expect(versi).toBeEnabled();
});
