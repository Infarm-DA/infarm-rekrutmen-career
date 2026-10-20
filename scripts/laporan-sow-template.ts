import { prisma } from '../src/lib/prisma';

/**
 * Laporan sekali jalan: template pesan yang MASIH memuat tautan Google Docs
 * yang diketik tangan.
 *
 *   npm run laporan:sow-template
 *
 * HANYA MEMBACA — tidak ada satu baris pun yang ditulis, dan itu disengaja.
 *
 * Sejak 20 Oktober 2026 tautan SoW disimpan di Rincian lowongan
 * (`positions.sow_url`) dan masuk ke pesan lewat `{{sow}}`. Sebelumnya HRD
 * mengetik tautannya langsung di template prescreening WhatsApp. Template
 * lama itu tetap berjalan — tautan ketikannya terkirim apa adanya — tapi
 * kalau SoW-nya diganti di Rincian lowongan, pesan dari template lama tetap
 * mengirim tautan LAMA tanpa satu error pun.
 *
 * Kenapa tidak dipindahkan otomatis: satu template bisa memuat lebih dari satu
 * tautan Google Docs (SoW, contoh tugas, formulir), dan hanya HRD yang tahu
 * mana yang SoW. Tautan yang salah pindah masuk ke pesan setiap pelamar
 * lowongan itu.
 *
 * Yang dibaca: `template_kiriman` (semua jenis — prescreening WhatsApp yang
 * paling mungkin, tapi tautan bisa saja diketik di template lain) dan
 * `wa_templates` (undangan interview). Isi dan perihal.
 */

const POLA_TAUTAN = /https?:\/\/docs\.google\.com\/\S+|docs\.google\.com\/\S+/gi;

function tautanDi(teks: string | null): string[] {
  if (!teks) return [];
  return [...new Set(teks.match(POLA_TAUTAN) ?? [])];
}

function waktu(d: Date): string {
  return d.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }) + ' WIB';
}

async function main() {
  const kiriman = await prisma.templateKiriman.findMany({
    where: {
      OR: [
        { isi: { contains: 'docs.google.com', mode: 'insensitive' } },
        { perihal: { contains: 'docs.google.com', mode: 'insensitive' } },
      ],
    },
    orderBy: [{ jenis: 'asc' }, { updatedAt: 'desc' }],
    select: {
      id: true,
      jenis: true,
      saluran: true,
      positionId: true,
      perihal: true,
      isi: true,
      diubahOlehId: true,
      updatedAt: true,
      position: { select: { name: true } },
    },
  });

  const wa = await prisma.templateWa.findMany({
    where: { isi: { contains: 'docs.google.com', mode: 'insensitive' } },
    orderBy: { updatedAt: 'desc' },
    select: { id: true, jenis: true, judul: true, isi: true, createdById: true, updatedAt: true },
  });

  const idOrang = [...new Set([...kiriman.map((k) => k.diubahOlehId), ...wa.map((w) => w.createdById)])].filter(
    (x): x is string => Boolean(x),
  );
  const orang = new Map(
    (await prisma.hrdUser.findMany({ where: { id: { in: idOrang } }, select: { id: true, name: true } })).map((u) => [
      u.id,
      u.name,
    ]),
  );

  // Kolom sow_url baru ada setelah migrasi 20261022120000 dijalankan. Kalau
  // belum, laporannya tetap jalan — hanya tanpa keterangan tautan lowongan.
  let sowLowongan: Map<string, string | null> | null = null;
  const idLowongan = kiriman.map((k) => k.positionId).filter((x): x is string => Boolean(x));
  if (idLowongan.length > 0) {
    try {
      sowLowongan = new Map(
        (
          await prisma.position.findMany({ where: { id: { in: idLowongan } }, select: { id: true, sowUrl: true } })
        ).map((p) => [p.id, p.sowUrl]),
      );
    } catch {
      sowLowongan = null;
    }
  }

  console.log('\nTemplate yang memuat tautan docs.google.com yang diketik tangan');
  console.log('(hanya membaca — tidak ada yang diubah)\n');

  if (kiriman.length === 0 && wa.length === 0) {
    console.log('  Tidak ada. Tidak ada template yang perlu dipindahkan tautannya.\n');
    return;
  }

  let nomor = 0;
  for (const k of kiriman) {
    nomor += 1;
    const tautan = [...tautanDi(k.perihal), ...tautanDi(k.isi)];
    console.log(`${nomor}. ${k.jenis} · ${k.saluran} · ${k.position ? `lowongan "${k.position.name}"` : 'TEMPLATE UMUM'}`);
    for (const t of tautan) console.log(`     tautan        : ${t}`);
    console.log(`     terakhir ubah : ${waktu(k.updatedAt)}${k.diubahOlehId ? ` oleh ${orang.get(k.diubahOlehId) ?? '(akun terhapus)'}` : ''}`);
    if (k.positionId) {
      const sow = sowLowongan === null ? '(kolom belum ada — migrasi belum dijalankan)' : sowLowongan.get(k.positionId) ?? '(kosong)';
      console.log(`     SoW lowongan  : ${sow}`);
    }
    console.log(`     memakai {{sow}}: ${/\{\{\s*sow\s*\}\}/.test(k.isi) ? 'ya' : 'belum'}`);
    console.log(`     id template   : ${k.id}\n`);
  }
  for (const w of wa) {
    nomor += 1;
    console.log(`${nomor}. Template WA ${w.jenis} · "${w.judul}"`);
    for (const t of tautanDi(w.isi)) console.log(`     tautan        : ${t}`);
    console.log(`     terakhir ubah : ${waktu(w.updatedAt)}${w.createdById ? ` (dibuat ${orang.get(w.createdById) ?? '(akun terhapus)'})` : ''}`);
    console.log('     catatan       : template undangan interview tidak mengenal {{sow}} — biarkan, atau periksa apakah memang perlu');
    console.log(`     id template   : ${w.id}\n`);
  }

  console.log(`${nomor} template. Langkah HRD untuk tiap template prescreening:`);
  console.log('  1. Tempel tautan SoW-nya di Pengaturan lowongan → Rincian lowongan → "Tautan SoW (Google Docs)".');
  console.log('  2. Ganti tautan ketikan di template dengan {{sow}} (lewat jendela kirim → "Perbarui template default").\n');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
