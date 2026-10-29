/**
 * Reproduksi & pengunci BUG-020 — STAGING SAJA, surat DITAHAN. Fungsi aplikasi
 * dipanggil langsung (proses skrip, kunci database sungguhan).
 *   STAGING_ENV_BERKAS=.env.staging.audit npx tsx uji/audit/penilaian-ganda.ts
 *
 * A. Dua penilaian PERTAMA serentak untuk satu tautan penilai: keduanya harus
 *    berhasil (yang kedua jadi perubahan), bukan satu galat P2002 → 500.
 * B. Lamaran yang sudah keluar proses TANPA baris riwayat tahap (data lama,
 *    terakhir ditangani 10 hari lalu): tautan "ikut proses" harus sudah mati,
 *    bukan hidup selamanya.
 * Semua data berawalan UJI-AUDIT / uji-audit.*; dibuang bersihkan.ts --hapus.
 */
import { pastikanStaging } from './_pengaman';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { prisma } from '../../src/lib/prisma';
import { createManualApplication } from '../../src/lib/applications';
import { createTestSession } from '../../src/lib/sessions';
import { keadaanProsesSesi, simpanPenilaian } from '../../src/lib/lembar-kandidat';
import { tautanIkutProsesHidup } from '../../src/lib/hasil-user';
import { REKOMENDASI_INTERVIEW } from '../../src/lib/penilaian-interview';

const BERKAS_ID = 'uji/hasil/audit-ids.json';
type Id = { lamaran: string[]; sesi: string[]; kandidat?: string[]; hrd?: string[]; penilai?: string[] };
const id: Id = existsSync(BERKAS_ID) ? JSON.parse(readFileSync(BERKAS_ID, 'utf8')) : { lamaran: [], sesi: [] };
id.penilai ??= [];
const simpanId = () => {
  mkdirSync('uji/hasil', { recursive: true });
  writeFileSync(BERKAS_ID, JSON.stringify(id, null, 2));
};
let tidakSesuai = 0;
const hasil = (nama: string, ok: boolean, rinci: string) => {
  if (!ok) tidakSesuai++;
  console.log(`  ${ok ? 'sesuai ' : 'TIDAK  '} ${nama} — ${rinci}`);
};

async function tautanPenilai(adminId: string, label: string) {
  const stamp = `${Date.now()}.${label}`;
  const lowongan = await prisma.position.findFirstOrThrow({ where: { name: { contains: 'Contoh' }, isActive: true }, select: { id: true } });
  const { session } = await createTestSession({ testCodes: ['PAPI'], invitedEmail: `uji-audit.${stamp}@contoh.test`, validForDays: 7, createdById: adminId });
  id.sesi.push(session.id);
  const lamaran = await createManualApplication(
    { source: 'REFERENSI', applicantEmail: `uji-audit.${stamp}@contoh.test`, applicantName: `UJI-AUDIT — Penilaian ${label}`, positionId: lowongan.id },
    { olehId: adminId },
  );
  id.lamaran.push(lamaran.id);
  // milik skrip ini: lamaran & sesi yang barusan dibuat dihubungkan.
  await prisma.application.update({ where: { id: lamaran.id }, data: { testSessionId: session.id, status: 'LINKED' } });
  const penilai = await prisma.positionUser.create({
    data: { positionId: lowongan.id, nama: 'UJI-AUDIT — Penilai', email: `uji-audit.${stamp}.penilai@contoh.test` },
  });
  id.penilai!.push(penilai.id);
  simpanId();
  const tautan = await prisma.resultLink.create({
    data: {
      testSessionId: session.id, positionUserId: penilai.id, email: penilai.email, nama: penilai.nama,
      tokenId: randomBytes(12).toString('hex'), tokenHash: randomBytes(32).toString('hex'),
      expiresAt: new Date(Date.now() + 30 * 86_400_000), bagian: ['INTERVIEW'], berlakuIkutProses: true,
    },
  });
  return { session, lamaran, penilai, tautan };
}

async function main() {
  await pastikanStaging();
  const admin = await prisma.hrdUser.findFirstOrThrow({ where: { email: 'uji.admin@contoh.test' } });

  console.log('A. dua penilaian pertama serentak');
  {
    let galat = 0;
    let baris = 0;
    const N = Number(process.env.PERCOBAAN ?? 5);
    for (let i = 0; i < N; i++) {
      const t = await tautanPenilai(admin.id, `a${i}`);
      const kirim = (r: number) =>
        simpanPenilaian({ resultLinkId: t.tautan.id, sessionId: t.session.id, positionUserId: t.penilai.id, rekomendasi: REKOMENDASI_INTERVIEW[r], catatan: `UJI-AUDIT ${r}` });
      const r = await Promise.allSettled([kirim(0), kirim(1)]);
      galat += r.filter((x) => x.status === 'rejected').length;
      baris += await prisma.penilaianInterview.count({ where: { resultLinkId: t.tautan.id } });
    }
    hasil('tidak ada penilaian yang gagal', galat === 0, `${galat} dari ${N * 2} permintaan galat (P2002)`);
    hasil('satu penilaian per tautan', baris === N, `${baris} baris untuk ${N} tautan`);
  }

  console.log('\nB. lamaran keluar proses tanpa riwayat tahap (data lama)');
  {
    const t = await tautanPenilai(admin.id, 'b');
    const sepuluhHari = new Date(Date.now() - 10 * 86_400_000);
    // milik skrip ini: lamaran uji dijadikan "Tidak lolos" lama tanpa riwayat.
    await prisma.application.update({ where: { id: t.lamaran.id }, data: { status: 'IGNORED', handledAt: sepuluhHari } });
    await prisma.riwayatTahap.deleteMany({ where: { applicationId: t.lamaran.id } });
    const keadaan = await keadaanProsesSesi(t.session.id);
    const hidup = tautanIkutProsesHidup({ ...keadaan, sekarang: new Date() });
    hasil('tautan ikut proses sudah mati', !keadaan.berjalan && !hidup, `berjalan=${keadaan.berjalan} keluarPada=${keadaan.keluarPada?.toISOString() ?? null} hidup=${hidup}`);
  }

  console.log(tidakSesuai ? `\n${tidakSesuai} TIDAK SESUAI.` : '\nSemua sesuai.');
  await prisma.$disconnect();
  process.exit(tidakSesuai ? 1 : 0);
}
main().catch(async (e) => {
  console.error(e);
  simpanId();
  await prisma.$disconnect();
  process.exit(2);
});
