/**
 * Apakah data di database masih saling sepakat? HANYA MEMBACA.
 *
 *   npm run cek:konsistensi
 *
 * Tahap H7a (21 Oktober 2026). Pemeriksa `cek:*` lain menguji ATURAN tanpa
 * database; yang ini menguji DATA dengan aturan yang sama. Aturannya tidak
 * disalin: skrip ini memanggil fungsi yang sama dengan layar —
 * `bacaCorongRingkas()` + `ringkasTabCorong()` untuk tab, `bolehKirimPsikotes()`
 * untuk gerbang psikotes, `periksaTemplateKiriman()` untuk template,
 * `statusLowongan()` untuk lowongan ditutup. Aturan kedua dalam bentuk kueri
 * pasti menyimpang suatu hari, dan pemeriksa yang menyimpang melaporkan
 * "bersih" atas data yang salah.
 *
 * AMAN DIJALANKAN KE PRODUKSI, dengan dua lapis:
 *
 *  1. Client Prisma di skrip ini MENOLAK setiap operasi tulis (create, update,
 *     upsert, delete, *Many, $executeRaw) sebelum sampai ke database — termasuk
 *     yang dipanggil dari dalam fungsi pustaka. Dipasang sebagai
 *     `globalThis.prisma` SEBELUM pustaka diimpor, jadi `src/lib/prisma.ts`
 *     memakainya alih-alih membuat client sendiri.
 *  2. Kalau `KONSISTENSI_DATABASE_URL` diisi, itu yang dipakai — sebaiknya
 *     peran baca-saja. AWAS (CLAUDE.md, "Data API Supabase ditutup"): peran
 *     itu butuh BYPASSRLS atau policy SELECT, kalau tidak setiap kueri
 *     mengembalikan nol baris tanpa error dan skrip ini melaporkan "bersih"
 *     atas database yang tidak pernah dibacanya. Karena itu skrip MEMBATALKAN
 *     diri kalau peran koneksinya bukan pemilik tabel dan tanpa BYPASSRLS.
 *
 * Dari jaringan kantor, pooler Supabase sering menolak sambungan yang dibuka
 * BERSAMAAN (pemeriksaan ini memanggil beberapa kueri paralel), padahal TCP-nya
 * sehat. Kalau muncul "Can't reach database server", jalankan dengan satu
 * sambungan saja — isi KONSISTENSI_DATABASE_URL dengan DATABASE_URL yang sama
 * ditambah `&connection_limit=1&pool_timeout=60&connect_timeout=30`, lalu ulangi.
 *
 * Keluarannya ringkas: jumlah per jenis + paling banyak 5 contoh, dan tanpa
 * data pribadi selain NAMA DEPAN (tidak ada email, nomor, maupun id lengkap —
 * id dipotong 8 huruf supaya baris masih bisa dicari).
 *
 * Keluar dengan kode 1 kalau ada temuan bertanda ✗ (kesalahan). Temuan
 * bertanda · adalah informasi: keadaan yang sah tapi perlu dibaca orang.
 */
import { bacaTemplateSurat, jenisSuratInternal } from '../src/lib/surat-internal';
import { SURAT_TERTAHAN_SELECT, bukanGanda } from '../src/lib/hitung-tab';
import { PrismaClient } from '@prisma/client';

// ---------------------------------------------------------------------------
// Lapis 1: client yang tidak bisa menulis.
// ---------------------------------------------------------------------------

const OPERASI_TULIS = new Set([
  'create',
  'createMany',
  'createManyAndReturn',
  'update',
  'updateMany',
  'upsert',
  'delete',
  'deleteMany',
]);

class PenulisanDitolak extends Error {}

const url = process.env.KONSISTENSI_DATABASE_URL || undefined;
const dasarMentah = new PrismaClient({
  log: ['error'],
  ...(url ? { datasources: { db: { url } } } : {}),
});
// Hanya runner staging (`uji:alur`) yang mengisi KONSISTENSI_ULANG_SAMBUNGAN:
// dari laptop HRD pooler Supabase kerap menggantungkan sambungan baru, dan
// pemeriksaan ini membuka banyak. Yang diulang hanya sambungan yang gagal
// DIBUKA (lihat `_prisma-ulang.cjs`) — skrip ini tetap baca saja.
const dasar: PrismaClient =
  process.env.KONSISTENSI_ULANG_SAMBUNGAN === '1'
    ? (require('./_prisma-ulang.cjs') as { pasangUlang: (c: PrismaClient) => PrismaClient }).pasangUlang(dasarMentah)
    : dasarMentah;

const bacaSaja = dasar.$extends({
  name: 'baca-saja',
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        if (OPERASI_TULIS.has(operation)) {
          throw new PenulisanDitolak(`cek:konsistensi menolak ${model}.${operation} — skrip ini baca saja`);
        }
        return query(args);
      },
    },
  },
  client: {
    $executeRaw: () => {
      throw new PenulisanDitolak('cek:konsistensi menolak $executeRaw — skrip ini baca saja');
    },
    $executeRawUnsafe: () => {
      throw new PenulisanDitolak('cek:konsistensi menolak $executeRawUnsafe — skrip ini baca saja');
    },
  },
});

// `src/lib/prisma.ts` membaca `globalThis.prisma` lebih dulu. Dipasang SEBELUM
// pustaka diimpor (impor dinamis di `main()`), supaya fungsi pustaka yang
// dipanggil di bawah memakai client ini, bukan client yang bisa menulis.
(globalThis as unknown as { prisma: unknown }).prisma = bacaSaja;
const prisma = bacaSaja as unknown as PrismaClient;

// ---------------------------------------------------------------------------
// Pelapor
// ---------------------------------------------------------------------------

const CONTOH = 5;
let kesalahan = 0;

/** Nama depan saja — satu-satunya data pribadi yang boleh keluar. */
function depan(nama: string | null | undefined): string {
  const kata = (nama ?? '').trim().split(/\s+/)[0];
  return kata ? kata : '(tanpa nama)';
}
const pendek = (id: string | null | undefined) => (id ? id.slice(0, 8) : '—');

function lapor(jenis: 'salah' | 'info', judul: string, contoh: string[], jumlah = contoh.length) {
  if (jumlah === 0) {
    console.log(`  ✓ ${judul}: tidak ada`);
    return;
  }
  if (jenis === 'salah') kesalahan++;
  console.log(`  ${jenis === 'salah' ? '✗' : '·'} ${judul}: ${jumlah}`);
  for (const c of contoh.slice(0, CONTOH)) console.log(`      ${c}`);
  if (jumlah > CONTOH) console.log(`      … dan ${jumlah - CONTOH} lagi`);
}

async function bagian(judul: string, kerja: () => Promise<void>) {
  console.log(`\n${judul}`);
  try {
    await kerja();
  } catch (e) {
    // Satu pemeriksaan yang gagal tidak menghentikan yang lain. Penulisan yang
    // tertolak justru bukti lapis 1 bekerja — tapi juga tanda ada fungsi
    // pustaka yang menulis saat membaca, dan itu temuan tersendiri.
    kesalahan++;
    const pesan = e instanceof Error ? e.message : String(e);
    console.log(`  ✗ pemeriksaan ini gagal dijalankan: ${pesan}`);
  }
}

// ---------------------------------------------------------------------------

async function main() {
  // Impor SESUDAH globalThis.prisma dipasang.
  const { bacaCorongRingkas, ringkasTabCorong, untukTab, SELECT_TIDAK_HADIR } = await import('../src/lib/hitung-tab');
  const { ringkasSemuaLowongan } = await import('../src/lib/screening-paket');
  const { tahapLamaran, masihBerjalan, bolehKirimPsikotes } = await import('../src/lib/tahap');
  const { periksaTemplateKiriman } = await import('../src/lib/template-kiriman');
  const { namaTesDisebut } = await import('../src/lib/nama-tes');
  const { statusLowongan } = await import('../src/lib/lowongan');
  const { alasanMundur } = await import('../src/lib/alasan-mundur');
  const { PENANDA_DITERUSKAN_AWAL } = await import('../src/lib/masuk-tahap');

  const sekarang = new Date();

  // --- Koneksi: jangan sampai melaporkan "bersih" atas database yang tidak terbaca.
  console.log('Koneksi');
  const [peran] = await prisma.$queryRaw<{ peran: string; bypass: boolean }[]>`
    SELECT current_user AS peran, r.rolbypassrls AS bypass
    FROM pg_roles r WHERE r.rolname = current_user`;
  const [milik] = await prisma.$queryRaw<{ bukan_milik: bigint }[]>`
    SELECT count(*) AS bukan_milik FROM pg_tables
    WHERE schemaname = 'public' AND tableowner <> current_user`;
  console.log(
    `  peran ${peran.peran} · BYPASSRLS ${peran.bypass ? 'ya' : 'tidak'} · ` +
      `${Number(milik.bukan_milik)} tabel public bukan miliknya` +
      (url ? ' · memakai KONSISTENSI_DATABASE_URL' : ' · memakai DATABASE_URL'),
  );
  if (Number(milik.bukan_milik) > 0 && !peran.bypass) {
    console.log(
      '  ✗ BATAL: peran ini bukan pemilik tabel dan tidak BYPASSRLS — RLS akan membuat setiap\n' +
        '    kueri kembali KOSONG tanpa error, lalu laporan ini terbaca "bersih". Beri peran\n' +
        '    baca-saja ini BYPASSRLS (atau policy SELECT) dulu.',
    );
    process.exit(1);
  }

  const lowongan = await ringkasSemuaLowongan();
  const paketPer = new Map(lowongan.map((l) => [l.id, l.memakai]));
  const lowonganPer = new Map(lowongan.map((l) => [l.id, l]));

  // -------------------------------------------------------------------------
  await bagian('1. Setiap lamaran tepat di satu tab', async () => {
    const [corong, kotakMasuk, total] = await Promise.all([
      bacaCorongRingkas(),
      // Kebalikan tepat SUDAH_MASUK_CORONG — sama dengan KOTAK_MASUK di page.tsx.
      prisma.application.count({
        where: {
          testSessionId: null,
          screenings: { none: {} },
          status: { in: ['NEW', 'IGNORED'] },
        },
      }),
      // Lamaran GANDA (27 Nov 2026) sengaja tidak punya tab — tidak ikut jumlah, sama dengan
      // total di halaman Progress rekrutmen.
      prisma.application.count({ where: { status: { not: 'GANDA' } } }),
    ]);
    const ringkas = ringkasTabCorong(corong, paketPer, sekarang);
    const jumlahTab = Object.values(ringkas.jumlah).reduce((a, b) => a + b, 0);

    // Setiap id corong muncul di tepat satu daftar tab.
    const muncul = new Map<string, number>();
    for (const ids of Object.values(ringkas.idPerTab)) {
      for (const id of ids) muncul.set(id, (muncul.get(id) ?? 0) + 1);
    }
    const ganda = [...muncul.entries()].filter(([, n]) => n > 1).map(([id, n]) => `lamaran ${pendek(id)} di ${n} tab`);
    const hilang = corong.filter((a) => !muncul.has(a.id)).map((a) => `lamaran ${pendek(a.id)} tidak di tab mana pun`);
    lapor('salah', 'lamaran yang muncul di lebih dari satu tab', ganda);
    lapor('salah', 'lamaran corong yang tidak masuk tab mana pun', hilang);

    const selisih = total - (jumlahTab + kotakMasuk);
    lapor(
      'salah',
      'selisih jumlah seluruh tab (corong + kotak masuk) terhadap jumlah lamaran',
      selisih === 0 ? [] : [`${total} lamaran, ${jumlahTab} di corong + ${kotakMasuk} di kotak masuk`],
    );

    // Dua lamaran menunjuk SATU sesi tes: orang yang sama tergambar dua kali.
    const sesiGanda = await prisma.application.groupBy({
      by: ['testSessionId'],
      where: { testSessionId: { not: null } },
      _count: { _all: true },
      having: { testSessionId: { _count: { gt: 1 } } },
    });
    lapor(
      'salah',
      'sesi tes yang dirujuk lebih dari satu lamaran',
      sesiGanda.map((g) => `sesi ${pendek(g.testSessionId)} · ${g._count._all} lamaran`),
    );

    // Orang yang sama (email sama) dua kali BERJALAN pada lowongan yang sama.
    const tabPer = new Map<string, string>();
    for (const [tab, ids] of Object.entries(ringkas.idPerTab)) for (const id of ids) tabPer.set(id, tab);
    const jalan = corong.filter((a) => {
      const t = tabPer.get(a.id);
      return a.positionId && t && masihBerjalan(t as Parameters<typeof masihBerjalan>[0]);
    });
    const kontak = await prisma.application.findMany({
      where: { id: { in: jalan.map((a) => a.id) } },
      select: { id: true, applicantEmail: true, applicantName: true, positionId: true },
    });
    const kelompok = new Map<string, typeof kontak>();
    for (const k of kontak) {
      const kunci = `${k.positionId}|${k.applicantEmail.trim().toLowerCase()}`;
      kelompok.set(kunci, [...(kelompok.get(kunci) ?? []), k]);
    }
    const dobel = [...kelompok.values()].filter((g) => g.length > 1);
    lapor(
      'info',
      'orang yang sama berjalan dua kali pada satu lowongan (email sama)',
      dobel.map((g) => `${depan(g[0].applicantName)} · ${lowonganPer.get(g[0].positionId!)?.name ?? '?'} · ${g.length} lamaran`),
    );

    // Status NEW tapi tabnya bukan Inbox: bekas "Batalkan lolos CV" sebelum
    // BUKA_LAGI dijaga status (keputusan 9h, 30 Oktober 2026) — statusnya
    // kembali NEW sementara tabnya tetap dihitung dari jejak. Tidak merusak
    // tab, tapi status & tab berselisih.
    lapor(
      'info',
      'lamaran berstatus NEW yang terbaca di tab selain Inbox (bekas "Batalkan lolos CV")',
      corong
        .filter((a) => a.status === 'NEW' && tabPer.get(a.id) && tabPer.get(a.id) !== 'BELUM_SCREENING')
        .map((a) => `lamaran ${pendek(a.id)} · tab ${tabPer.get(a.id)}`),
    );
  });

  // -------------------------------------------------------------------------
  // Alasan Mengundurkan diri (keputusan 9h, 30 Oktober 2026)
  // -------------------------------------------------------------------------
  await bagian('12. Alasan Mengundurkan diri', async () => {
    let mundur: { id: string; alasanMundur: string | null }[];
    try {
      mundur = await prisma.application.findMany({
        where: { status: 'MENGUNDURKAN_DIRI' },
        select: { id: true, alasanMundur: true },
      });
    } catch {
      lapor('info', 'kolom alasan_mundur belum ada — migrasi 20261110090000_alasan_mundur belum dipasang', ['lewati']);
      return;
    }
    // Kode yang tidak ada di prisma/data/alasan-mundur.json: daftarnya disunting
    // tanpa memperhatikan baris lama — tampil sebagai kode mentah.
    lapor(
      'salah',
      'alasan mundur berkode yang tidak ada di prisma/data/alasan-mundur.json',
      mundur.filter((a) => a.alasanMundur && !alasanMundur(a.alasanMundur)).map((a) => `lamaran ${pendek(a.id)} · ${a.alasanMundur}`),
    );
    const lama = mundur.filter((a) => !a.alasanMundur).length;
    lapor('info', 'mengundurkan diri tanpa kode alasan (data lama — teks bebas tampil apa adanya)', lama ? [`${lama} lamaran`] : []);
  });

  // -------------------------------------------------------------------------
  await bagian('2. Link psikotes tanpa keputusan prescreening "Lanjut"', async () => {
    const baris = await prisma.application.findMany({
      where: {
        positionId: { not: null },
        testSession: { simulasi: false, attempts: { some: {} } },
      },
      select: {
        id: true,
        applicantName: true,
        positionId: true,
        note: true,
        status: true,
        tahapCadangan: true,
        deliveries: SURAT_TERTAHAN_SELECT,
        screenings: {
          orderBy: { createdAt: 'desc' },
          take: 8,
          select: { jenis: true, status: true, expiresAt: true, hasilTinjauan: true },
        },
        testSession: {
          select: {
            deliveries: SURAT_TERTAHAN_SELECT,
            createdAt: true,
            status: true,
            expiresAt: true,
            hiringDecision: true,
            attempts: { select: { status: true } },
            interviewAt: true,
            interviewMinutes: true,
            ujianSaatLolos: true,
            alur: true,
            candidateId: true,
            linkBaruSejak: true,
            progress: { select: { interviewOutcome: true, offerStatus: true, onboardingStatus: true } },
            ...SELECT_TIDAK_HADIR,
          },
        },
      },
    });
    // Penanda formulir Input lamaran tahap Psikotes (`catatanMasuk()`), satu-satunya
    // jalan yang SAH melewati gerbang.
    const LEWAT_GERBANG = 'tahap sebelumnya diproses di luar aplikasi';
    const temuan = baris.filter(bukanGanda).filter((a) => {
      if (a.note?.includes(LEWAT_GERBANG) || a.note?.includes(PENANDA_DITERUSKAN_AWAL)) return false;
      const l = untukTab(a, paketPer);
      return !bolehKirimPsikotes({ paket: l.paket, prescreening: l.prescreening, formKandidat: l.formKandidat });
    });
    lapor(
      'info',
      'sesi psikotes tanpa keputusan prescreening "Lanjut" — lowongan berprescreening, atau prescreening sudah dikirim lalu dilepas (P6, terlanjur sebelum 22 Okt 2026); bisa sah kalau prescreening dipasang SESUDAH link terbit',
      temuan.map(
        (a) =>
          `${depan(a.applicantName)} · ${lowonganPer.get(a.positionId!)?.name ?? '?'} · link ${a.testSession!.createdAt.toISOString().slice(0, 10)}`,
      ),
    );
  });

  // -------------------------------------------------------------------------
  await bagian('3. Tes nonaktif di paket lowongan yang masih dibuka', async () => {
    const baris = await prisma.positionTest.findMany({
      where: { test: { isActive: false } },
      select: {
        testCode: true,
        position: { select: { name: true, isActive: true, openAt: true, closeAt: true } },
      },
    });
    const buka = baris.filter(
      (b) => statusLowongan({ aktif: b.position.isActive, openAt: b.position.openAt, closeAt: b.position.closeAt }, sekarang) === 'BUKA',
    );
    lapor('salah', 'tes yang dimatikan tapi masih di paket lowongan dibuka', buka.map((b) => `${b.position.name} · ${b.testCode}`));
  });

  // -------------------------------------------------------------------------
  await bagian('4. Lowongan bermode WhatsApp tanpa template prescreening', async () => {
    const wa = await prisma.position.findMany({
      where: { modePrescreening: 'WHATSAPP', templateKiriman: { none: { jenis: 'PRESCREENING_WA', aktif: true } } },
      select: {
        id: true,
        name: true,
        isActive: true,
        openAt: true,
        closeAt: true,
        screeningForms: { where: { form: { peran: 'PRESCREENING' } }, select: { formId: true }, take: 1 },
      },
    });
    const dibuka = wa.filter((p) => statusLowongan({ aktif: p.isActive, openAt: p.openAt, closeAt: p.closeAt }, sekarang) === 'BUKA');
    // Sejak H7b (21 Oktober 2026, P7) lowongan yang MEMASANG form prescreening
    // tetap memakai prescreening walau templatenya belum ada: kandidat barunya
    // TERTAHAN di Lolos CV (berlencana), tidak lagi melompat. Jadi ini informasi —
    // pekerjaan yang menunggu HRD menulis templatenya — bukan kesalahan data.
    lapor(
      'info',
      'lowongan dibuka, mode WhatsApp, memasang form prescreening tapi belum punya template (kandidatnya tertahan di Lolos CV sampai template ditulis)',
      dibuka.filter((p) => p.screeningForms.length > 0).map((p) => p.name),
    );

    // Yang TERLANJUR melompat sebelum H7b: sudah memegang link psikotes di
    // lowongan semacam itu tanpa keputusan prescreening "Lanjut". Jejak menang —
    // mereka tetap di Psikotes dan linknya tidak dimatikan — jadi HRD yang
    // memutuskan nasibnya; di sini mereka dinamai.
    const idLowongan = wa.filter((p) => p.screeningForms.length > 0).map((p) => p.id);
    const melompat =
      idLowongan.length === 0
        ? []
        : await prisma.application.findMany({
            where: {
              positionId: { in: idLowongan },
              testSession: { simulasi: false },
              NOT: { note: { contains: 'tahap sebelumnya diproses di luar aplikasi' } },
              screenings: {
                none: { jenis: { in: ['PRESCREENING', 'PRESCREENING_WA', 'FORM'] }, hasilTinjauan: 'LANJUT' },
              },
            },
            select: { applicantName: true, position: { select: { name: true } } },
          });
    lapor(
      'salah',
      'kandidat yang TERLANJUR melompati prescreening (link psikotes terbit tanpa keputusan "Lanjut") di lowongan WA bersoal tanpa template',
      melompat.map((a) => `${depan(a.applicantName)} · ${a.position?.name ?? '?'}`),
    );
    lapor(
      'info',
      'lowongan dibuka, mode WhatsApp tanpa template dan tanpa form (= tanpa prescreening, sah)',
      dibuka.filter((p) => p.screeningForms.length === 0).map((p) => p.name),
    );
  });

  // -------------------------------------------------------------------------
  await bagian('5. Template pesan', async () => {
    const [kiriman, namaDb, wa] = await Promise.all([
      prisma.templateKiriman.findMany({
        select: {
          jenis: true,
          saluran: true,
          perihal: true,
          isi: true,
          position: { select: { name: true, sowUrl: true } },
        },
      }),
      prisma.testDefinition.findMany({ select: { name: true } }),
      prisma.templateWa.findMany({ select: { judul: true, isi: true } }),
    ]);
    const namaTes = namaDb.map((n) => n.name);
    const ditolak: string[] = [];
    const sowTanpaTautan: string[] = [];
    for (const t of kiriman) {
      const sumber = `${t.jenis}/${t.saluran} · ${t.position?.name ?? 'umum'}`;
      // Surat internal (3 Desember 2026): JSON bidang template, pemeriksa sendiri.
      if (jenisSuratInternal(t.jenis)) {
        if (!bacaTemplateSurat(t.jenis, t.isi)) ditolak.push(`${sumber} — template surat internal rusak (surat memakai bunyi bawaan)`);
        continue;
      }
      // Pemeriksa yang SAMA dengan simpan & kirim. Template tersimpan yang
      // sekarang ditolak = tidak bisa dikirim, atau tersimpan sebelum aturannya.
      const hasil = periksaTemplateKiriman(
        { jenis: t.jenis, saluran: t.saluran, perihal: t.perihal, isi: t.isi },
        {
          namaTesTambahan: namaTes,
          ...(t.jenis === 'PRESCREENING_WA' ? { tautanSow: t.position?.sowUrl ?? null } : {}),
        },
      );
      for (const alasan of hasil.tolak) ditolak.push(`${sumber} — ${alasan}`);
      if (t.jenis === 'PRESCREENING_WA' && t.isi.includes('{{sow}}') && !t.position?.sowUrl) {
        sowTanpaTautan.push(sumber);
      }
    }
    lapor('salah', 'template tersimpan yang DITOLAK pemeriksa sekarang (nama asli tes, {{link}} hilang, dst.)', ditolak);
    // D4 (keputusan pemilik 18 November 2026): sah — baris {{sow}} dibuang saat pesan disusun.
    lapor('info', 'template prescreening WA memakai {{sow}} tapi lowongannya tanpa tautan SoW (baris {{sow}} tidak ikut terkirim)', sowTanpaTautan);

    // Pemeriksa interview sengaja TIDAK menolak nama tes (CLAUDE.md, Tahap H3) —
    // dilaporkan sebagai informasi saja.
    lapor(
      'info',
      'template WA undangan interview yang menyebut nama asli tes',
      wa
        .map((t) => ({ t, nama: namaTesDisebut(t.isi, namaTes) }))
        .filter((x) => x.nama.length > 0)
        .map((x) => `"${x.t.judul}" — ${x.nama.join(', ')}`),
    );
  });

  // -------------------------------------------------------------------------
  await bagian('6. User peminta yang dinonaktifkan', async () => {
    const nonaktif = await prisma.positionUser.findMany({
      where: { isActive: false },
      select: { id: true, nama: true, email: true, positionId: true, position: { select: { name: true } } },
    });
    const aktif = await prisma.positionUser.findMany({
      where: { isActive: true },
      select: { email: true, positionId: true },
    });
    const masihAktif = new Set(aktif.map((u) => `${u.positionId}|${u.email.toLowerCase()}`));
    const emailNonaktif = new Map(
      nonaktif
        .filter((u) => !masihAktif.has(`${u.positionId}|${u.email.toLowerCase()}`))
        .map((u) => [u.email.toLowerCase(), u]),
    );

    const mendatang = await prisma.testSession.findMany({
      where: { interviewAt: { gt: sekarang }, simulasi: false, NOT: { interviewGuests: { isEmpty: true } } },
      select: { interviewAt: true, interviewGuests: true, positionId: true, candidate: { select: { fullName: true } }, applications: { select: { applicantName: true }, take: 1 } },
    });
    const tamu: string[] = [];
    for (const s of mendatang) {
      for (const g of s.interviewGuests) {
        const u = emailNonaktif.get(g.trim().toLowerCase());
        if (u && u.positionId === s.positionId) {
          tamu.push(
            `${depan(u.nama)} (nonaktif) · tamu interview ${depan(s.candidate?.fullName ?? s.applications[0]?.applicantName)} ${s.interviewAt!.toISOString().slice(0, 10)}`,
          );
        }
      }
    }
    lapor('salah', 'user nonaktif yang masih tamu interview mendatang', tamu);

    const tautan = await prisma.resultLink.findMany({
      where: {
        positionUser: { isActive: false },
        revokedAt: null,
      },
      select: { nama: true, testSession: { select: { position: { select: { name: true } } } } },
    });
    // Sejak H7b (P1) menonaktifkan mencabut tautan dalam transaksi yang sama, dan
    // migrasi 20261030120000 mencabut yang terlanjur — jadi angkanya HARUS 0.
    // Yang kedaluwarsa ikut dihitung: kirim ulang memperpanjang `expiresAt`.
    lapor(
      'salah',
      'tautan hasil milik user nonaktif yang belum dicabut (/u/ tetap menolaknya, tapi kirim ulang akan menghidupkannya)',
      tautan.map((t) => `${depan(t.nama)} · ${t.testSession.position?.name ?? '—'}`),
    );
  });

  // -------------------------------------------------------------------------
  await bagian('7. Departemen lowongan', async () => {
    const tanpa = await prisma.position.findMany({
      where: { departemenId: null },
      select: { name: true, isActive: true, openAt: true, closeAt: true },
    });
    lapor(
      'info',
      'lowongan dibuka tanpa departemen',
      tanpa.filter((p) => statusLowongan({ aktif: p.isActive, openAt: p.openAt, closeAt: p.closeAt }, sekarang) === 'BUKA').map((p) => p.name),
    );
    const yatim = await prisma.$queryRaw<{ name: string }[]>`
      SELECT p.name FROM positions p
      LEFT JOIN departments d ON d.id = p.departemen_id
      WHERE p.departemen_id IS NOT NULL AND d.id IS NULL`;
    lapor('salah', 'lowongan yang merujuk departemen yang sudah tidak ada', yatim.map((p) => p.name));
  });

  // -------------------------------------------------------------------------
  await bagian('8. Norma & hasil', async () => {
    const yatim = await prisma.$queryRaw<{ id: string }[]>`
      SELECT r.id FROM test_results r
      LEFT JOIN norm_tables n ON n.id = r.norm_table_id
      WHERE r.norm_table_id IS NOT NULL AND n.id IS NULL`;
    lapor('salah', 'hasil yang merujuk versi norma yang tidak ada', yatim.map((r) => `hasil ${pendek(r.id)}`));

    const salahTes = await prisma.$queryRaw<{ id: string; kode: string }[]>`
      SELECT r.id, d.code AS kode FROM test_results r
      JOIN test_attempts a ON a.id = r.test_attempt_id
      JOIN test_definitions d ON d.id = a.test_definition_id
      JOIN norm_tables n ON n.id = r.norm_table_id
      WHERE n.test_definition_id <> a.test_definition_id`;
    lapor('salah', 'hasil yang memakai norma milik tes LAIN', salahTes.map((r) => `hasil ${pendek(r.id)} · ${r.kode}`));

    const tanpaNorma = await prisma.$queryRaw<{ kode: string; jumlah: bigint }[]>`
      SELECT d.code AS kode, count(*) AS jumlah FROM test_results r
      JOIN test_attempts a ON a.id = r.test_attempt_id
      JOIN test_definitions d ON d.id = a.test_definition_id
      WHERE r.status IN ('CALCULATED', 'CONFIRMED', 'FLAGGED_FOR_PSYCHOLOGIST') AND r.norm_table_id IS NULL
        AND EXISTS (SELECT 1 FROM norm_tables n WHERE n.test_definition_id = d.id)
      GROUP BY d.code`;
    lapor(
      'info',
      'hasil terhitung tanpa norma pada tes yang punya tabel norma',
      tanpaNorma.map((r) => `${r.kode} · ${Number(r.jumlah)} hasil`),
      tanpaNorma.reduce((a, r) => a + Number(r.jumlah), 0),
    );

    const aktifGanda = await prisma.normTable.groupBy({
      by: ['testDefinitionId'],
      where: { isActive: true },
      _count: { _all: true },
      having: { testDefinitionId: { _count: { gt: 1 } } },
    });
    lapor('salah', 'tes dengan lebih dari satu norma berlaku', aktifGanda.map((g) => `tes ${pendek(g.testDefinitionId)} · ${g._count._all} norma aktif`));
  });

  // -------------------------------------------------------------------------
  await bagian('9. Hasil yang sudah dikirim ke user', async () => {
    const belumBeku = await prisma.resultLink.count({
      where: { lastSentAt: { not: null }, dibekukanPada: null },
    });
    lapor(
      'salah',
      'tautan hasil yang pernah terkirim tapi belum dibekukan (/u membaca hasil TERKINI — jalankan bekukan:hasil-terkirim)',
      belumBeku ? [`${belumBeku} tautan`] : [],
      belumBeku,
    );

    const bekuTanpaTanda = await prisma.hasilTerkirim.count({ where: { resultLink: { dibekukanPada: null } } });
    lapor(
      'salah',
      'salinan hasil beku pada tautan yang tidak bertanda dibekukan (salinannya tidak dibaca /u)',
      bekuTanpaTanda ? [`${bekuTanpaTanda} salinan`] : [],
      bekuTanpaTanda,
    );

    const bekuNormaHilang = await prisma.$queryRaw<{ id: string }[]>`
      SELECT h.id FROM hasil_terkirim h
      LEFT JOIN norm_tables n ON n.id = h.norm_table_id
      WHERE h.norm_table_id IS NOT NULL AND n.id IS NULL`;
    lapor('salah', 'salinan hasil beku yang merujuk norma yang tidak ada', bekuNormaHilang.map((r) => `salinan ${pendek(r.id)}`));
  });

  // -------------------------------------------------------------------------
  await bagian('10. Kandidat berjalan pada lowongan yang sudah ditutup (informasi)', async () => {
    const corong = await bacaCorongRingkas();
    const nama = await prisma.application.findMany({
      where: { id: { in: corong.map((a) => a.id) } },
      select: { id: true, applicantName: true },
    });
    const namaPer = new Map(nama.map((n) => [n.id, n.applicantName]));
    const temuan: string[] = [];
    for (const a of corong) {
      if (!a.positionId) continue;
      const l = lowonganPer.get(a.positionId);
      if (!l || l.status === 'BUKA' || l.status === 'BELUM_BUKA') continue;
      const tab = tahapLamaran(untukTab(a, paketPer), sekarang);
      if (masihBerjalan(tab)) temuan.push(`${depan(namaPer.get(a.id))} · ${l.name} (${l.status}) · tab ${tab}`);
    }
    lapor('info', 'kandidat yang masih berjalan pada lowongan ditutup / lewat tanggal', temuan);
  });

  // -------------------------------------------------------------------------
  await bagian('11. Riwayat tahap (M2a)', async () => {
    const { perpindahanKarenaWaktu } = await import('../src/lib/riwayat-aturan');
    // Tabel & tanggal pemasangan dibaca dari database, tidak ditulis mati:
    // sebelum migrasinya terpasang, bagian ini cuma memberi tahu.
    const [tabel] = await prisma.$queryRaw<{ ada: boolean }[]>`
      SELECT to_regclass('public.riwayat_tahap') IS NOT NULL AS ada`;
    if (!tabel.ada) {
      lapor('info', 'tabel riwayat_tahap belum terpasang di database ini (migrasi 20261102090000)', ['—'], 1);
      return;
    }
    const [pasang] = await prisma.$queryRaw<{ pada: Date | null }[]>`
      SELECT finished_at AS pada FROM _prisma_migrations
      WHERE migration_name = '20261102090000_riwayat_tahap' AND rolled_back_at IS NULL
      ORDER BY finished_at DESC LIMIT 1`;
    const T = pasang?.pada ?? null;
    console.log(`  · terpasang ${T ? T.toISOString() : '(tidak tercatat di _prisma_migrations)'}`);

    // (a) Baris riwayat `aksi` TERAKHIR tiap lamaran vs tab hasil hitungan.
    //     "Terakhir" = dicatat paling akhir; baris satu transaksi punya
    //     dicatat_pada yang sama (jam awal transaksi), dan di sana yang terjadi
    //     paling akhir yang menang (`menjawab` dicatat mundur).
    const terakhir = await prisma.$queryRaw<{ application_id: string; tahap_tujuan: string | null; keadaan: string }[]>`
      SELECT DISTINCT ON (application_id) application_id, tahap_tujuan, keadaan
      FROM riwayat_tahap WHERE sumber = 'aksi'
      ORDER BY application_id, dicatat_pada DESC, terjadi_pada DESC, id DESC`;
    const ids = terakhir.map((r) => r.application_id);
    const corong = ids.length ? await bacaCorongRingkas({ id: { in: ids } }) : [];
    const tabPer = new Map<string, string>(corong.map((a) => [a.id, tahapLamaran(untukTab(a, paketPer), sekarang)]));
    const luarCorong = ids.filter((id) => !tabPer.has(id));
    if (luarCorong.length) {
      // Di luar corong = tanpa sesi, tanpa tautan, NEW/IGNORED: tabnya pasti
      // Inbox / Tidak lolos (jaminan yang dikunci cek:tahap).
      const st = await prisma.application.findMany({ where: { id: { in: luarCorong } }, select: { id: true, status: true } });
      for (const a of st) tabPer.set(a.id, a.status === 'IGNORED' ? 'TIDAK_LOLOS' : 'BELUM_SCREENING');
    }
    const selisih: string[] = [];
    for (const r of terakhir) {
      const tab = tabPer.get(r.application_id);
      if (!tab || !r.tahap_tujuan) continue;
      if (!perpindahanKarenaWaktu(r.tahap_tujuan, tab)) {
        selisih.push(`lamaran ${pendek(r.application_id)} · riwayat terakhir ${r.keadaan} → ${r.tahap_tujuan}, tab sekarang ${tab}`);
      }
    }
    lapor('salah', 'riwayat terakhir tidak sama dengan tab hasil hitungan', selisih);

    // (b) Selang negatif: baris `aksi` satu lamaran yang terjadi LEBIH AWAL
    //     dari baris sebelumnya (urut dicatat). `menjawab` diperiksa
    //     tersendiri; `diterima` membawa tanggal surat.
    const mundur = await prisma.$queryRaw<{ application_id: string; keadaan: string; selisih_menit: number }[]>`
      SELECT application_id, keadaan, selisih_menit FROM (
        SELECT application_id, keadaan,
          EXTRACT(EPOCH FROM (terjadi_pada - lag(terjadi_pada) OVER w)) / 60 AS selisih_menit
        FROM riwayat_tahap
        WHERE sumber = 'aksi' AND keadaan NOT IN ('menjawab', 'diterima')
        WINDOW w AS (PARTITION BY application_id ORDER BY dicatat_pada, terjadi_pada, id)
      ) x WHERE selisih_menit < -1`;
    lapor(
      'salah',
      'selang negatif (kejadian lebih awal dari yang sebelumnya)',
      mundur.map((r) => `lamaran ${pendek(r.application_id)} · ${r.keadaan} · ${Math.round(Number(r.selisih_menit))} menit`),
    );
    const jawabSalah = await prisma.$queryRaw<{ application_id: string }[]>`
      SELECT j.application_id FROM riwayat_tahap j
      WHERE j.keadaan = 'menjawab' AND j.sumber = 'aksi' AND (
        j.terjadi_pada > j.dicatat_pada + interval '1 minute'
        OR EXISTS (SELECT 1 FROM riwayat_tahap w WHERE w.application_id = j.application_id
                   AND w.keadaan IN ('wa_dibuka', 'link_terbit') AND w.terjadi_pada > j.terjadi_pada + interval '5 minutes'
                   AND w.dicatat_pada <= j.dicatat_pada))`;
    lapor(
      'salah',
      'jam "kandidat menjawab" sesudah dicatat atau sebelum tautannya dikirim',
      jawabSalah.map((r) => `lamaran ${pendek(r.application_id)}`),
    );
    const depanWaktu = await prisma.$queryRaw<{ application_id: string; keadaan: string }[]>`
      SELECT application_id, keadaan FROM riwayat_tahap WHERE terjadi_pada > now() + interval '5 minutes'`;
    lapor('salah', 'kejadian bertanggal di masa depan', depanWaktu.map((r) => `lamaran ${pendek(r.application_id)} · ${r.keadaan}`));

    // (c) Aksi SESUDAH pemasangan yang tidak punya baris riwayat. Jejaknya
    //     dibaca dari kolom jam yang ditulis aksinya sendiri; padanannya baris
    //     riwayat lamaran yang sama dalam ±2 menit.
    if (T) {
      const tanpa = await prisma.$queryRaw<{ application_id: string; asal: string; pada: Date }[]>`
        WITH jejak AS (
          SELECT a.id AS application_id, 'lamaran masuk' AS asal, a.created_at AS pada FROM applications a WHERE a.created_at > ${T}
          UNION ALL SELECT a.id, 'link/sesi dibuat', s.created_at FROM applications a JOIN test_sessions s ON s.id = a.test_session_id WHERE s.created_at > ${T}
          UNION ALL SELECT a.id, 'tes mulai', s.started_at FROM applications a JOIN test_sessions s ON s.id = a.test_session_id WHERE s.started_at > ${T}
          UNION ALL SELECT a.id, 'tes selesai', s.completed_at FROM applications a JOIN test_sessions s ON s.id = a.test_session_id WHERE s.completed_at > ${T}
          UNION ALL SELECT a.id, 'keputusan hasil tes', s.decided_at FROM applications a JOIN test_sessions s ON s.id = a.test_session_id WHERE s.decided_at > ${T}
          UNION ALL SELECT p.application_id, 'tautan prescreening/ujian / WA dibuka', p.created_at FROM screening_submissions p WHERE p.application_id IS NOT NULL AND p.jenis <> 'FORM' AND p.created_at > ${T}
          UNION ALL SELECT p.application_id, 'kandidat menjawab', COALESCE(p.agreed_at, p.declined_at) FROM screening_submissions p WHERE p.application_id IS NOT NULL AND COALESCE(p.agreed_at, p.declined_at) > ${T}
          UNION ALL SELECT p.application_id, 'keputusan prescreening/ujian', p.reviewed_at FROM screening_submissions p WHERE p.application_id IS NOT NULL AND p.reviewed_at > ${T}
          UNION ALL SELECT a.id, 'keluar (tidak lolos/mundur)', a.keluar_pada FROM applications a WHERE a.keluar_pada > ${T}
          UNION ALL SELECT a.id, 'cadangan', a.cadangan_pada FROM applications a WHERE a.cadangan_pada > ${T}
          UNION ALL SELECT a.id, 'hasil interview', h.interview_outcome_at FROM applications a JOIN hiring_progress h ON h.test_session_id = a.test_session_id WHERE h.interview_outcome_at > ${T}
          UNION ALL SELECT a.id, 'penawaran dikirim', h.offer_sent_at FROM applications a JOIN hiring_progress h ON h.test_session_id = a.test_session_id WHERE h.offer_sent_at > ${T}
          UNION ALL SELECT a.id, 'penawaran dijawab', h.offer_responded_at FROM applications a JOIN hiring_progress h ON h.test_session_id = a.test_session_id WHERE h.offer_responded_at > ${T}
        )
        SELECT j.application_id, j.asal, j.pada FROM jejak j
        WHERE NOT EXISTS (
          SELECT 1 FROM riwayat_tahap r WHERE r.application_id = j.application_id
            AND r.sumber = 'aksi'
            AND (r.terjadi_pada BETWEEN j.pada - interval '2 minutes' AND j.pada + interval '2 minutes'
              OR r.dicatat_pada BETWEEN j.pada - interval '2 minutes' AND j.pada + interval '2 minutes'))`;
      lapor(
        'salah',
        'aksi sesudah pemasangan tanpa baris riwayat',
        tanpa.map((r) => `lamaran ${pendek(r.application_id)} · ${r.asal} · ${r.pada.toISOString()}`),
      );
    }

    // (d) Lamaran BERJALAN tanpa satu pun baris riwayat. Yang masuk sesudah
    //     pemasangan = salah; yang lebih lama menunggu isi awal = informasi.
    const adaRiwayat = new Set(
      (await prisma.$queryRaw<{ application_id: string }[]>`SELECT DISTINCT application_id FROM riwayat_tahap`).map(
        (r) => r.application_id,
      ),
    );
    const semuaCorong = await bacaCorongRingkas();
    const berjalan = semuaCorong.filter((a) => masihBerjalan(tahapLamaran(untukTab(a, paketPer), sekarang))).map((a) => a.id);
    const inbox = await prisma.application.findMany({
      where: { status: 'NEW', testSessionId: null, screenings: { none: {} } },
      select: { id: true },
    });
    const tanpaRiwayat = [...berjalan, ...inbox.map((a) => a.id)].filter((id) => !adaRiwayat.has(id));
    const masuk = tanpaRiwayat.length
      ? await prisma.application.findMany({ where: { id: { in: tanpaRiwayat } }, select: { id: true, createdAt: true } })
      : [];
    const sesudahPasang = (d: Date) => T !== null && d > T;
    lapor(
      'salah',
      'lamaran berjalan tanpa riwayat, masuk sesudah pemasangan',
      masuk.filter((a) => sesudahPasang(a.createdAt)).map((a) => `lamaran ${pendek(a.id)}`),
    );
    lapor(
      'info',
      'lamaran berjalan tanpa riwayat, masuk sebelum pemasangan (menunggu isi awal)',
      [],
      masuk.filter((a) => !sesudahPasang(a.createdAt)).length,
    );
  });

  await bagian('13. Tes teknis alur gabung (9i Tahap 10)', async () => {
    // Sebelum migrasi alur_gabung terpasang, kolomnya belum ada — cukup diberi tahu.
    const [kolom] = await prisma.$queryRaw<{ ada: boolean }[]>`
      SELECT EXISTS (SELECT 1 FROM information_schema.columns
        WHERE table_name = 'test_sessions' AND column_name = 'alur') AS ada`;
    if (!kolom.ada) {
      lapor('info', 'kolom test_sessions.alur belum terpasang (migrasi 20261111090000_alur_gabung)', ['—'], 1);
      return;
    }
    const [jumlah] = await prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM test_sessions WHERE alur = 'GABUNG' AND simulasi = false`;
    console.log(`  · sesi alur gabung: ${jumlah.n}`);

    // (a) Masa berlaku tes teknis bersesi = masa berlaku sesinya (satu masa berlaku, 9i butir 3).
    const masa = await prisma.$queryRaw<{ id: string; sesi: string }[]>`
      SELECT p.id, s.id AS sesi FROM screening_submissions p JOIN test_sessions s ON s.id = p.test_session_id
      WHERE p.jenis = 'UJIAN' AND abs(EXTRACT(EPOCH FROM (p.expires_at - s.expires_at))) > 1`;
    lapor('salah', 'tes teknis bersesi yang masa berlakunya berbeda dari sesinya', masa.map((r) => `tautan ${pendek(r.id)} · sesi ${pendek(r.sesi)}`));

    // (b) Sesi gabung tidak pernah punya tautan ujian BERTOKEN (jalur /s/ lama).
    const bertoken = await prisma.$queryRaw<{ id: string; sesi: string }[]>`
      SELECT p.id, s.id AS sesi FROM screening_submissions p
      JOIN applications a ON a.id = p.application_id
      JOIN test_sessions s ON s.id = a.test_session_id
      WHERE p.jenis = 'UJIAN' AND p.token_hash IS NOT NULL AND s.alur = 'GABUNG'
        AND (p.test_session_id = s.id OR p.created_at >= s.created_at)`;
    lapor('salah', 'sesi gabung yang punya tautan tes teknis bertoken (/s/)', bertoken.map((r) => `tautan ${pendek(r.id)} · sesi ${pendek(r.sesi)}`));

    // (c) Tes teknis bersesi milik lamaran yang SAMA dengan sesinya.
    const lain = await prisma.$queryRaw<{ id: string; sesi: string }[]>`
      SELECT p.id, p.test_session_id AS sesi FROM screening_submissions p
      WHERE p.jenis = 'UJIAN' AND p.test_session_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM applications a
                        WHERE a.id = p.application_id AND a.test_session_id = p.test_session_id)`;
    lapor('salah', 'tes teknis bersesi yang lamarannya bukan lamaran sesi itu', lain.map((r) => `tautan ${pendek(r.id)} · sesi ${pendek(r.sesi)}`));

    // (d) Sesi gabung SELESAI padahal tes teknisnya belum dijawab (`sesiSelesai()`).
    const terlalu = await prisma.$queryRaw<{ sesi: string }[]>`
      SELECT DISTINCT s.id AS sesi FROM test_sessions s JOIN screening_submissions p ON p.test_session_id = s.id
      WHERE s.alur = 'GABUNG' AND s.status = 'COMPLETED' AND p.jenis = 'UJIAN' AND p.status = 'MENUNGGU'`;
    lapor('salah', 'sesi gabung selesai padahal tes teknisnya belum dijawab', terlalu.map((r) => `sesi ${pendek(r.sesi)}`));
  });

  console.log(
    kesalahan === 0
      ? '\nBERES — tidak ada temuan bertanda ✗.'
      : `\n${kesalahan} jenis temuan bertanda ✗. Baca contohnya di atas sebelum memperbaiki apa pun.`,
  );
  await dasar.$disconnect();
  process.exit(kesalahan === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error(e instanceof PenulisanDitolak ? `Dihentikan: ${e.message}` : e);
  await dasar.$disconnect();
  process.exit(1);
});
