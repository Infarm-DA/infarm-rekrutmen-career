/**
 * Uji kirim jendela jadwal 9j (Tahap 5–6) — STAGING SAJA, surat DITAHAN.
 * Lewat route yang sama dengan layar; memeriksa database dan berkas surat
 * tertahan (`uji/hasil/surat-dev-staging.jsonl`).
 *
 *   UJI_BASE=http://localhost:3500 UJI_BASE_URL=http://localhost:3500 \
 *   SURAT_UJI_BERKAS=uji/hasil/surat-dev-staging.jsonl STAGING_ENV_BERKAS=.env.staging.audit \
 *   npx tsx uji/mockup-banding/uji-kirim-jadwal.ts
 */
import { mulai, selesai } from '../screenshot/_bersama';
import { existsSync, readFileSync } from 'node:fs';
import { request } from '@playwright/test';
import { masuk, prisma } from '../bantu/uji';
import { bacaTabSatuLamaran } from '../../src/lib/hitung-tab';

const data = JSON.parse(readFileSync('uji/hasil/mockup-banding/_data.json', 'utf8')) as {
  users: { email: string; nama: string }[];
  kandidat: Record<string, { lamaranId: string; sessionId?: string }>;
};
const SURAT = 'uji/hasil/surat-dev-staging.jsonl';
let gagal = 0;
const cek = (judul: string, ok: boolean, rinci = '') => {
  if (!ok) gagal++;
  console.log(`  ${ok ? '✓' : '✗'} ${judul}${rinci ? ` — ${rinci}` : ''}`);
};
const jamWib = (hariLagi: number, jam: string) =>
  `${new Date(Date.now() + 7 * 3600_000 + hariLagi * 86_400_000).toISOString().slice(0, 10)}T${jam}`;
const baris = () => (existsSync(SURAT) ? readFileSync(SURAT, 'utf8').trim().split('\n').filter(Boolean) : []);

async function main() {
  await mulai();
  const api = await request.newContext({ baseURL: process.env.UJI_BASE_URL });
  await masuk(api, 'uji.admin@contoh.test');
  const post = async (url: string, body: unknown) => {
    const r = await api.post(url, { data: body as Record<string, unknown> });
    return { status: r.status(), json: (await r.json().catch(() => ({}))) as Record<string, unknown> };
  };
  const sesi = (k: string) => data.kandidat[k].sessionId!;
  const penilai = data.users.filter((u) => !u.nama.includes('Dimas')).map((u) => u.email);
  // Putaran ulang: Fajar harus BERTANDA tidak hadir lagi sebelum jadwal ulang
  // (putaran pertama menghapus tandanya). Jadwal dimundurkan ke masa lalu di
  // staging lalu ditandai lewat route yang sama dengan layar.
  {
    const id = sesi('fajar');
    const s = await prisma.testSession.findUniqueOrThrow({ where: { id }, select: { tidakHadirPada: true } });
    if (!s.tidakHadirPada) {
      await prisma.testSession.update({ where: { id }, data: { interviewAt: new Date(Date.now() - 2 * 86_400_000) } });
      const t = await post(`/api/hrd/sessions/${id}`, { action: 'TANDAI_TIDAK_HADIR' });
      console.log(`  (persiapan) Fajar ditandai tidak hadir lagi: ${t.status}`);
    }
  }
  const jatahAwal = ((await (await api.get('/api/hrd/jatah-email')).json()) as { sisa: number }).sisa;
  const suratAwal = baris().length;

  // 1. Massal lewat EMAIL, Online — eko & gita (satu permintaan per kandidat, seperti jendelanya).
  for (const [k, jam] of [['eko', '09:00'], ['gita', '10:00']] as const) {
    const r = await post(`/api/hrd/sessions/${sesi(k)}`, {
      action: 'SCHEDULE_INTERVIEW', mulai: jamWib(5, jam), menit: 60, jenis: 'ONLINE', lokasi: 'meet.google.com/abc-defg-hij',
      catatan: 'Uji tertahan (contoh).', tamu: penilai, kabar: 'EMAIL', sertakanForm: true, formValidForDays: 14, kirim: true,
    });
    cek(`jadwal + email ${k}`, r.status === 200, String(r.json.message ?? ''));
  }
  for (const k of ['eko', 'gita']) {
    const s = await prisma.testSession.findUniqueOrThrow({ where: { id: sesi(k) }, select: { undanganSaluran: true, interviewJenis: true, interviewLocation: true } });
    cek(`${k}: saluran EMAIL, jenis ONLINE, link dilengkapi https`, s.undanganSaluran === 'EMAIL' && s.interviewJenis === 'ONLINE' && s.interviewLocation === 'https://meet.google.com/abc-defg-hij', JSON.stringify(s));
  }
  const suratBaru = baris().slice(suratAwal);
  cek('surat tertahan tercatat (kandidat + penilai, tidak terkirim sungguhan)', suratBaru.length >= 2 * (1 + penilai.length), `${suratBaru.length} baris`);

  // 2. Online dengan "link" yang bukan link → ditolak sebelum apa pun ditulis.
  const salah = await post(`/api/hrd/sessions/${sesi('hana')}`, {
    action: 'SCHEDULE_INTERVIEW', mulai: jamWib(5, '11:00'), menit: 60, jenis: 'ONLINE', lokasi: 'Ruang Rapat 2', tamu: penilai, kabar: 'EMAIL', kirim: true,
  });
  cek('Online tanpa link sah ditolak (400)', salah.status === 400, String(salah.json.message ?? ''));

  // 3. WhatsApp — hana: tersimpan tanpa saluran; WA dibuka → "Undangan dibuka · WhatsApp".
  const wa = await post(`/api/hrd/sessions/${sesi('hana')}`, {
    action: 'SCHEDULE_INTERVIEW', mulai: jamWib(5, '11:00'), menit: 45, jenis: 'OFFLINE', lokasi: 'Kantor Infarm Bogor, Ruang Rapat 2', tamu: penilai, kabar: 'WHATSAPP', sertakanForm: true, kirim: true,
  });
  let s3 = await prisma.testSession.findUniqueOrThrow({ where: { id: sesi('hana') }, select: { undanganSaluran: true } });
  cek('WhatsApp: tersimpan, saluran belum tercatat sebelum WA dibuka', wa.status === 200 && s3.undanganSaluran === null);
  // Keputusan 5 November 2026: antrean WhatsApp interview DISIMPAN di server.
  const butirWa = await prisma.kirimanKandidat.findFirst({
    where: { testSessionId: sesi('hana'), jenis: 'UNDANGAN_INTERVIEW', status: 'DISIAPKAN_WA' },
    orderBy: { pada: 'desc' },
    select: { id: true },
  });
  cek('WhatsApp: butir antrean tersimpan di server (DISIAPKAN_WA)', Boolean(butirWa));
  const buka = await post(`/api/hrd/sessions/${sesi('hana')}/wa-interview`, { templateJudul: 'Uji', nomor: '+62 812-3456-7890' });
  s3 = await prisma.testSession.findUniqueOrThrow({ where: { id: sesi('hana') }, select: { undanganSaluran: true } });
  cek('WhatsApp dibuka → saluran WHATSAPP', buka.status === 200 && s3.undanganSaluran === 'WHATSAPP');

  // 4. Sudah dikabari di luar aplikasi — indra.
  const luar = await post(`/api/hrd/sessions/${sesi('indra')}`, {
    action: 'SCHEDULE_INTERVIEW', mulai: jamWib(5, '13:00'), menit: 60, jenis: 'OFFLINE', lokasi: 'Kantor Infarm Bogor', tamu: penilai, kabar: 'LUAR',
    keteranganLuar: 'ditelepon (uji)', formLewat: 'WHATSAPP', sertakanForm: true, kirim: true,
  });
  const s4 = await prisma.testSession.findUniqueOrThrow({ where: { id: sesi('indra') }, select: { undanganSaluran: true } });
  cek('Di luar aplikasi → saluran LUAR', luar.status === 200 && s4.undanganSaluran === 'LUAR', String(luar.json.message ?? ''));

  // 5. JADWALKAN ULANG — Fajar (bertanda tidak hadir dari penilai), alasan opsional.
  const fajar = data.kandidat.fajar;
  const ulang = await post(`/api/hrd/sessions/${sesi('fajar')}`, {
    action: 'SCHEDULE_INTERVIEW', mulai: jamWib(6, '10:00'), menit: 60, jenis: 'OFFLINE', lokasi: 'Kantor Infarm Bogor, Ruang Rapat 2', tamu: penilai,
    kabar: 'EMAIL', alasanUlang: 'Kandidat tidak hadir, minta dijadwalkan ulang (uji).', sertakanForm: true, kirim: true,
  });
  const rw = await prisma.jadwalInterviewRiwayat.findFirst({ where: { testSessionId: sesi('fajar') }, orderBy: { dibuatPada: 'desc' } });
  cek('jadwal ulang: jadwal lama di riwayat, bertanda tidak hadir, beserta alasan', ulang.status === 200 && rw?.tidakHadir === true && (rw?.alasan ?? '').includes('tidak hadir'), JSON.stringify({ status: ulang.status, msg: ulang.json.message, rw: rw && { tidakHadir: rw.tidakHadir, alasan: rw.alasan } }));
  const sf = await prisma.testSession.findUniqueOrThrow({ where: { id: sesi('fajar') }, select: { tidakHadirPada: true, tidakHadirDihapusPada: true, undanganSaluran: true, interviewRevision: true } });
  cek('jadwal ulang: tanda tidak hadir dihapus, revisi kalender naik, email tercatat', sf.tidakHadirPada === null && sf.tidakHadirDihapusPada !== null && sf.undanganSaluran === 'EMAIL' && sf.interviewRevision > 0, JSON.stringify(sf));
  const pos = await bacaTabSatuLamaran(fajar.lamaranId, new Date());
  cek('jadwal ulang: Fajar kembali Terjadwal', pos?.keadaan === 'TERJADWAL', String(pos?.keadaan));
  const perubahan = baris().slice(suratAwal).filter((b) => b.includes('Perubahan'));
  cek('surat "Perubahan jadwal" tertahan untuk kandidat/penilai', perubahan.length >= 1, `${perubahan.length} baris`);

  // 6. Kirim ulang undangan lewat di luar aplikasi — eko (sebelumnya EMAIL).
  const cl = await post(`/api/hrd/sessions/${sesi('eko')}`, { action: 'CATAT_LUAR', keteranganLuar: 'ditelepon ulang (uji)' });
  const s6 = await prisma.testSession.findUniqueOrThrow({ where: { id: sesi('eko') }, select: { undanganSaluran: true } });
  cek('Kirim ulang di luar aplikasi → LUAR', cl.status === 200 && s6.undanganSaluran === 'LUAR');

  // 7. Jatah: surat interview ikut terhitung.
  const jatahAkhir = ((await (await api.get('/api/hrd/jatah-email')).json()) as { sisa: number }).sisa;
  cek('jatah email berkurang oleh surat interview', jatahAkhir < jatahAwal, `${jatahAwal} → ${jatahAkhir}`);

  // 8. ANTREAN WHATSAPP INTERVIEW disimpan server (keputusan 5 November 2026).
  console.log('\n— antrean WhatsApp interview —');
  const antrean = async (kenal: string[] = []) =>
    (await post('/api/hrd/kiriman', { action: 'ANTREAN', kenal })).json as {
      butir?: { kirimanId: string; lamaranId: string; jenis: string }[];
      dilewati?: { kirimanId: string; alasan: string }[];
    };
  const butirDari = async (k: string) =>
    prisma.kirimanKandidat.findFirst({
      where: { testSessionId: sesi(k), jenis: 'UNDANGAN_INTERVIEW', status: 'DISIAPKAN_WA' },
      orderBy: { pada: 'desc' },
      select: { id: true, tujuan: true },
    });
  const saluranDari = async (k: string) =>
    (await prisma.testSession.findUniqueOrThrow({ where: { id: sesi(k) }, select: { undanganSaluran: true } })).undanganSaluran;
  const jadwalWa = (k: string, jam: string, tambahan: Record<string, unknown> = {}) =>
    post(`/api/hrd/sessions/${sesi(k)}`, {
      action: 'SCHEDULE_INTERVIEW', mulai: jamWib(7, jam), menit: 60, jenis: 'OFFLINE', lokasi: 'Kantor Infarm Bogor, Ruang Rapat 2',
      tamu: penilai, kabar: 'WHATSAPP', sertakanForm: true, formValidForDays: 14, kirim: true, ...tambahan,
    });

  // a. Jadwal SATUAN lewat WhatsApp (bayu).
  const a1 = await jadwalWa('bayu', '09:00');
  const bBayu = await butirDari('bayu');
  cek('satuan: jadwal tersimpan & masuk antrean (DISIAPKAN_WA)', a1.status === 200 && Boolean(bBayu), JSON.stringify(a1.json.antrean ?? a1.json.message));
  cek('satuan: saluran belum tercatat (belum dibuka)', (await saluranDari('bayu')) === null);
  // b. MASSAL (citra & rina — satu permintaan per kandidat, seperti jendelanya).
  const m1 = await jadwalWa('citra', '10:00');
  const m2 = await jadwalWa('rina', '11:00');
  const [bCitra, bRina] = [await butirDari('citra'), await butirDari('rina')];
  cek('massal: kedua kandidat masuk antrean', m1.status === 200 && m2.status === 200 && Boolean(bCitra && bRina));
  // c. JADWALKAN ULANG lewat WhatsApp (gita — sudah pernah dapat email di langkah 1).
  const u1 = await jadwalWa('gita', '13:00', { alasanUlang: 'Bentrok jadwal (uji antrean).' });
  const bGita = await butirDari('gita');
  cek('jadwal ulang: masuk antrean', u1.status === 200 && Boolean(bGita));
  cek('jadwal ulang: saluran lama (EMAIL) dikosongkan sampai dibuka', (await saluranDari('gita')) === null);
  // d. KIRIM ULANG lewat WhatsApp (indra — sebelumnya "di luar aplikasi").
  const k1 = await post(`/api/hrd/sessions/${sesi('indra')}`, { action: 'SIAPKAN_WA_INTERVIEW' });
  const bIndra = await butirDari('indra');
  cek('kirim ulang: masuk antrean', k1.status === 200 && Boolean(bIndra), String(k1.json.message ?? ''));

  // e. BERTAHAN setelah muat ulang = antrean dibaca ulang dari server (yang dipanggil halaman saat dibuka).
  const semua = await antrean();
  const idAntrean = new Set((semua.butir ?? []).map((b) => b.kirimanId));
  const harus = [bBayu, bCitra, bRina, bGita, bIndra].filter((b): b is NonNullable<typeof b> => Boolean(b));
  const nomorSah = harus.filter((b) => b.tujuan);
  cek(
    'muat ulang: antrean server memuat semua butir bernomor',
    nomorSah.every((b) => idAntrean.has(b.id)),
    `${nomorSah.filter((b) => idAntrean.has(b.id)).length}/${nomorSah.length} (tanpa nomor: ${harus.length - nomorSah.length})`,
  );

  // f. "Siapkan pesan" → teks berisi jadwal; saluran BELUM berubah. "Dibuka" → baru berubah.
  if (bBayu && idAntrean.has(bBayu.id)) {
    const t = await post('/api/hrd/kiriman', { action: 'TAUTAN_WA', kirimanId: bBayu.id });
    const teks = String(t.json.teks ?? '');
    cek('siapkan pesan: teks tersusun dari template + jadwal', t.status === 200 && teks.length > 20, t.status === 200 ? teks.slice(0, 80).replace(/\n/g, ' ') : String(t.json.message));
    cek('siapkan pesan: saluran tetap kosong', (await saluranDari('bayu')) === null);
    const d = await post('/api/hrd/kiriman', { action: 'DIBUKA_WA', kirimanId: bBayu.id, judul: String(t.json.judul ?? 'Uji') });
    cek('dibuka: saluran jadi WHATSAPP ("Undangan dibuka · WhatsApp")', d.status === 200 && (await saluranDari('bayu')) === 'WHATSAPP');
    const sesudah = await antrean([bBayu.id]);
    cek('dibuka: butir keluar dari antrean', !(sesudah.butir ?? []).some((b) => b.kirimanId === bBayu.id));
  } else cek('siapkan pesan (bayu tidak di antrean — nomor?)', false);

  // g. Jadwal HILANG → keluar dari antrean (citra; jadwalnya dikosongkan langsung di staging —
  // tidak ada tombol yang menghapus jadwal).
  if (bCitra) {
    await prisma.testSession.update({ where: { id: sesi('citra') }, data: { interviewAt: null } });
    const r = await antrean([bCitra.id]);
    const alasan = (r.dilewati ?? []).find((d) => d.kirimanId === bCitra.id)?.alasan ?? '';
    cek('jadwal hilang: keluar dari antrean beserta alasannya', !(r.butir ?? []).some((b) => b.kirimanId === bCitra.id) && alasan.includes('Jadwal'), alasan);
  }
  // h. Undangan terkirim lewat EMAIL sesudahnya → keluar dari antrean (rina).
  if (bRina) {
    const e = await post(`/api/hrd/sessions/${sesi('rina')}`, { action: 'KIRIM_UNDANGAN', sertakanForm: true, formValidForDays: 14 });
    const r = await antrean([bRina.id]);
    const alasan = (r.dilewati ?? []).find((d) => d.kirimanId === bRina.id)?.alasan ?? '';
    cek('email sesudahnya: keluar dari antrean beserta alasannya', e.status === 200 && !(r.butir ?? []).some((b) => b.kirimanId === bRina.id) && alasan.includes('email'), alasan || String(e.json.message ?? ''));
  }

  console.log(gagal ? `\n${gagal} GAGAL` : '\nSemua lolos.');
  await api.dispose();
  await selesai();
  await prisma.$disconnect();
  if (gagal) process.exit(1);
}

main().catch(async (e) => {
  console.error(e);
  await selesai();
  process.exit(1);
});
