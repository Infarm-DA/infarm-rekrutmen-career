/**
 * Mengisi "Formulir Data Diri Kandidat" ke database (26 November 2026,
 * keputusan pemilik) — supaya HRD tidak menyusun ±150 isian dengan tangan.
 *
 *   npx tsx scripts/isi-formulir-data-diri.ts --target staging              # uji coba: cetak rencana
 *   npx tsx scripts/isi-formulir-data-diri.ts --target staging --jalankan   # menulis
 *   npx tsx scripts/isi-formulir-data-diri.ts --target lokal --jalankan     # DATABASE_URL harus localhost
 *   npx tsx scripts/isi-formulir-data-diri.ts --target produksi --saya-pemilik-setuju --produksi --jalankan
 *
 * Yang dikerjakan: SATU dokumen peran FORM berjudul "Formulir Data Diri
 * Lengkap" (jenis "Data diri lengkap", dibuat kalau belum ada), lalu versinya
 * DITERBITKAN lewat `simpanDokumen()` — jalan tulis yang sama dengan tombol
 * "Simpan sebagai versi" di layar, jadi `periksaFormTerbit()` ikut menjaga.
 *
 * Yang TIDAK dikerjakan: memasang formulir ke lowongan mana pun, menyentuh
 * formulir lain (termasuk contoh "Data Diri Kandidat"), atau menghapus apa pun.
 *
 * Bisa diulang tanpa dobel: dokumen berjudul sama yang sudah ada TIDAK dibuat
 * ulang. Isinya beda dari berkas ini → dilaporkan saja; `--perbarui` menerbitkan
 * versi baru dari berkas ini.
 *
 * Bawaan = UJI COBA (hanya mencetak). Menulis hanya dengan `--jalankan`.
 * Target WAJIB disebut. Produksi ditolak kecuali `--saya-pemilik-setuju`, lalu
 * pengaman umum (`--produksi` + ketik ref proyek) tetap berlaku.
 */

const argv = process.argv.slice(2);
const nilaiArg = (nama: string) => {
  const i = argv.indexOf(nama);
  return i >= 0 ? (argv[i + 1] ?? '') : '';
};
const target = nilaiArg('--target');
const jalankan = argv.includes('--jalankan');
const perbarui = argv.includes('--perbarui');

function berhenti(pesan: string): never {
  console.error(`\n${pesan}\nTidak dijalankan.\n`);
  process.exit(2);
}

async function siapkanSasaran() {
  if (!['lokal', 'staging', 'produksi'].includes(target)) {
    berhenti('Sebutkan --target lokal | staging | produksi.');
  }
  const { PRODUKSI_REF, refSupabase } = await import('../src/lib/lingkungan');
  if (target === 'staging') {
    // Memuat .env.staging dan BERHENTI kalau isinya produksi (pengaman bersama).
    await import('./_staging-env');
    return;
  }
  if (target === 'lokal') {
    const url = process.env.DATABASE_URL ?? '';
    let host = '';
    try {
      host = new URL(url).hostname;
    } catch {
      /* dibiarkan kosong */
    }
    if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
      berhenti('--target lokal: DATABASE_URL harus menunjuk Postgres di localhost. Isi DATABASE_URL di terminal dulu.');
    }
    if (refSupabase(url) === PRODUKSI_REF) berhenti('--target lokal menunjuk PRODUKSI.');
    process.env.DIRECT_URL ??= url;
    return;
  }
  // produksi
  if (!argv.includes('--saya-pemilik-setuju')) {
    berhenti(
      'Target PRODUKSI butuh --saya-pemilik-setuju (izin tertulis pemilik), lalu --produksi dan ref proyek yang diketik.',
    );
  }
  const { pastikanSasaran } = await import('./_sasaran');
  // Membaca .env (produksi) + menuntut --produksi & ketik ref — pengaman umum skrip penulis.
  pastikanSasaran({ menulis: true });
  if (refSupabase(process.env.DATABASE_URL) !== PRODUKSI_REF) {
    berhenti('--target produksi, tetapi DATABASE_URL bukan proyek produksi.');
  }
}

async function utama() {
  await siapkanSasaran();
  const { isiFormulirDataDiri, JUDUL_FORMULIR, JUDUL_LAMA, NAMA_JENIS, NAMA_JENIS_LAMA } = await import('./_formulir-data-diri-isi');
  const { periksaFormTerbit, slugJenisForm, adalahJudul, nomorPertanyaan } = await import('../src/lib/screening');

  const pertanyaan = isiFormulirDataDiri();
  const langkah = pertanyaan.filter((p) => adalahJudul(p.bentuk) && !p.subBagian).length;
  const nomor = nomorPertanyaan(pertanyaan);
  console.log(`\nTarget: ${target.toUpperCase()} · mode: ${jalankan ? 'MENULIS' : 'UJI COBA (tidak menulis)'}`);
  console.log(`"${JUDUL_FORMULIR}": ${pertanyaan.length} baris, ${langkah} langkah, ${nomor.filter((n) => n !== null).length} isian.`);

  // Pemeriksa penerbitan yang SAMA dengan layar & server — sebelum menyambung.
  const masalah = periksaFormTerbit({ judul: JUDUL_FORMULIR, jenisId: 'x', peran: 'FORM', petunjuk: null, pertanyaan });
  if (masalah.length > 0) {
    console.error(masalah.map((m) => `  ✗ ${m.pertanyaan ?? '-'}: ${m.pesan}`).join('\n'));
    berhenti('Isi formulir tidak lolos periksaFormTerbit().');
  }
  console.log('✓ Lolos periksaFormTerbit().');

  const { prisma } = await import('../src/lib/prisma');
  const { bacaTata } = await import('../src/lib/tata-isian');
  const { bacaSyarat } = await import('../src/lib/syarat-tampil');
  // Idempoten atas SELURUH isi yang ditulis berkas ini — bukan cuma label & bentuk:
  // tata letak, syarat tampil, wajib, petunjuk, pilihan, kelompok berulang.
  const urutKunci = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(urutKunci) : v && typeof v === 'object'
      ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, urutKunci((v as Record<string, unknown>)[k])]))
      : v;
  const sidikBaris = (p: { label: string; bentuk: string; wajib: boolean; hint?: string | null; pilihan: string[]; subBagian?: boolean | null; berulang?: boolean | null; maksBaris?: number | null; syarat?: unknown; tata?: unknown }) =>
    JSON.stringify(urutKunci({
      label: p.label, bentuk: p.bentuk, wajib: p.wajib, hint: p.hint ?? null, pilihan: p.pilihan,
      subBagian: p.subBagian ?? false, berulang: p.berulang ?? false, maksBaris: p.berulang ? (p.maksBaris ?? null) : null,
      syarat: bacaSyarat(p.syarat ?? null), tata: bacaTata(p.tata ?? null),
    }));
  const store = await import('../src/lib/screening-store');

  const pengubah = nilaiArg('--oleh');
  const oleh = await prisma.hrdUser.findFirst({
    where: pengubah ? { email: pengubah } : { role: 'ADMIN', isActive: true },
    orderBy: { createdAt: 'asc' },
    select: { id: true, email: true },
  });
  if (!oleh) berhenti(pengubah ? `Akun HRD ${pengubah} tidak ditemukan.` : 'Tidak ada akun ADMIN aktif — sebutkan --oleh <email>.');

  // Jenis dicari lewat nama baru ATAU nama lama: yang lama diganti namanya (baris yang sama),
  // supaya form tetap di jenisnya dan tidak muncul jenis kedua.
  const jenis = await prisma.jenisFormScreening.findFirst({
    where: { slug: { in: [NAMA_JENIS, ...NAMA_JENIS_LAMA].map(slugJenisForm) } },
    orderBy: { createdAt: 'asc' },
    select: { id: true, nama: true },
  });
  const gantiNamaJenis = jenis !== null && jenis.nama !== NAMA_JENIS;
  const ada = await prisma.screeningForm.findFirst({
    // Judul lama ikut dikenali: dokumen yang sama diberi versi baru berjudul baru, bukan dokumen kedua.
    where: { judul: { in: [JUDUL_FORMULIR, ...JUDUL_LAMA] }, peran: 'FORM', akarId: null, arsipPada: null },
    select: { id: true },
  });
  const berlaku = ada
    ? await prisma.screeningForm.findFirst({
        where: { OR: [{ id: ada.id }, { akarId: ada.id }], isActive: true, publishedAt: { not: null } },
        select: { id: true, version: true, judul: true, pertanyaan: { orderBy: { sequence: 'asc' }, select: { label: true, bentuk: true, wajib: true, hint: true, pilihan: true, subBagian: true, berulang: true, maksBaris: true, syarat: true, tata: true } } },
      })
    : null;
  const draf = ada
    ? await prisma.screeningForm.findFirst({ where: { OR: [{ id: ada.id }, { akarId: ada.id }], publishedAt: null }, select: { updatedAt: true } })
    : null;

  console.log(`Jenis "${NAMA_JENIS}": ${!jenis ? 'akan dibuat' : gantiNamaJenis ? `ada sebagai "${jenis.nama}" — akan diganti namanya` : 'sudah ada'}.`);
  let isiSama = false;
  if (ada) {
    const sama =
      berlaku !== null &&
      berlaku.judul === JUDUL_FORMULIR &&
      berlaku.pertanyaan.length === pertanyaan.length &&
      berlaku.pertanyaan.every((p, i) => sidikBaris(p) === sidikBaris(pertanyaan[i]));
    isiSama = sama;
    console.log(
      `Dokumen sudah ada (${ada.id}), versi berlaku: ${berlaku?.version ?? 'belum ada'} — isi ${sama ? 'SAMA dengan berkas' : 'BERBEDA dari berkas'}.`,
    );
    if ((sama && !gantiNamaJenis) || !perbarui) {
      console.log(sama && !gantiNamaJenis ? 'Tidak ada yang perlu ditulis.' : 'Tidak ditulis. Pakai --perbarui untuk menerbitkan versi baru dari berkas.');
      await prisma.$disconnect();
      return;
    }
  } else {
    console.log('Dokumen belum ada — akan dibuat lalu diterbitkan (versi 1, berlaku).');
  }
  console.log('Tidak ada lowongan yang dipasangi formulir ini.');

  if (!jalankan) {
    console.log('\nUJI COBA selesai — tidak ada yang ditulis. Ulangi dengan --jalankan untuk menulis.\n');
    await prisma.$disconnect();
    return;
  }

  if (jenis && gantiNamaJenis) {
    await prisma.jenisFormScreening.update({ where: { id: jenis.id }, data: { nama: NAMA_JENIS, slug: slugJenisForm(NAMA_JENIS) } });
    console.log(`✓ Jenis "${jenis.nama}" diganti namanya jadi "${NAMA_JENIS}".`);
  }
  if (isiSama) {
    console.log('Isi formulir sudah sama dengan berkas — tidak ada versi baru.');
    await prisma.$disconnect();
    return;
  }
  const jenisId = jenis?.id ?? (await store.buatJenisForm(NAMA_JENIS, 'Formulir Data Diri Kandidat untuk kandidat interview.')).id;
  const akar = ada ?? (await store.buatForm(oleh.id, { jenisId, judul: JUDUL_FORMULIR, peran: 'FORM' }));
  const drafSekarang = ada ? draf : await prisma.screeningForm.findUnique({ where: { id: akar.id }, select: { updatedAt: true } });
  const hasil = await store.simpanDokumen(akar.id, oleh.id, {
    draf: { judul: JUDUL_FORMULIR, jenisId, petunjuk: null, pertanyaan },
    dariVersiId: berlaku?.id ?? null,
    drafDiubahPada: drafSekarang ? drafSekarang.updatedAt.getTime() : null,
    terbitkan: true,
  });
  console.log(`\n✓ Diterbitkan: dokumen ${akar.id}, versi ${'versi' in hasil ? String(hasil.versi) : '?'}, oleh ${oleh.email}.`);
  console.log('  Belum dipasang ke lowongan mana pun — HRD memilihnya di Rincian lowongan.\n');
  await prisma.$disconnect();
}

utama().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
