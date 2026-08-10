import { ApplicationSource, Prisma } from '@prisma/client';
import { prisma } from './prisma';

/**
 * Memasukkan lamaran dari sumber yang TIDAK bisa ditarik otomatis.
 *
 * Glints tidak menyediakan API employer, jadi jalur satu-satunya adalah ekspor
 * CSV dari dashboard mereka (Kelola Kandidat -> Export CSV) lalu diunggah ke
 * sini. Karena susunan kolom CSV-nya bisa berubah sewaktu-waktu dan berbeda
 * antar paket langganan, pemetaan kolom dilakukan HRD di layar — bukan ditebak
 * program. Tebakan yang salah di sini berarti nama dan email kandidat tertukar.
 */

export class ImportError extends Error {}

/** Kolom tujuan. Hanya `applicantEmail` yang wajib ada. */
export type Pemetaan = {
  applicantEmail: string;
  applicantName?: string;
  phone?: string;
  positionApplied?: string;
  receivedAt?: string;
  /** Kolom id lamaran, kalau CSV-nya punya. */
  externalId?: string;
  sourceUrl?: string;
};

export type HasilImpor = {
  masuk: number;
  dilewati: number;
  ditolak: { baris: number; alasan: string }[];
};

const MAX_BARIS = 2000;

/**
 * Tanggal pada CSV Indonesia lazimnya HARI/BULAN/TAHUN — kebalikan dari
 * tafsiran bawaan JavaScript. Salah tafsir di sini membuat 3 April jadi
 * 4 Maret tanpa ada yang sadar, jadi urutannya ditentukan eksplisit.
 */
function bacaTanggal(nilai: string | undefined): Date | null {
  const teks = (nilai ?? '').trim();
  if (!teks) return null;

  const dmy = teks.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmy) {
    const [, d, m, y] = dmy;
    const tgl = new Date(Number(y), Number(m) - 1, Number(d));
    return Number.isNaN(tgl.getTime()) ? null : tgl;
  }

  const iso = new Date(teks);
  return Number.isNaN(iso.getTime()) ? null : iso;
}

/**
 * Penanda unik satu lamaran di dalam sumbernya.
 *
 * Kalau CSV punya kolom id, itu yang dipakai. Kalau tidak, penandanya disusun
 * dari email + posisi + tanggal — cukup untuk mencegah baris yang sama masuk
 * dua kali saat HRD mengunggah ulang CSV yang beririsan. Konsekuensinya: satu
 * orang melamar posisi berbeda tetap terhitung dua lamaran, dan itu memang
 * yang diinginkan.
 */
function susunExternalId(baris: Record<string, string>, map: Pemetaan): string {
  const dariKolom = map.externalId ? baris[map.externalId]?.trim() : '';
  if (dariKolom) return dariKolom.slice(0, 300);

  const email = (baris[map.applicantEmail] ?? '').toLowerCase().trim();
  const posisi = map.positionApplied ? (baris[map.positionApplied] ?? '').trim() : '';
  const tgl = map.receivedAt ? (baris[map.receivedAt] ?? '').trim() : '';
  return `${email}|${posisi}|${tgl}`.toLowerCase().slice(0, 300);
}

export async function importApplications(args: {
  source: ApplicationSource;
  rows: Record<string, string>[];
  mapping: Pemetaan;
}): Promise<HasilImpor> {
  const { source, rows, mapping } = args;

  if (source === ApplicationSource.EMAIL) {
    throw new ImportError('Lamaran email ditarik otomatis, tidak lewat impor CSV.');
  }
  if (!mapping.applicantEmail) {
    throw new ImportError('Kolom email belum dipetakan. Tanpa email, link test tidak bisa dikirim.');
  }
  if (rows.length === 0) throw new ImportError('Tidak ada baris untuk diimpor.');
  if (rows.length > MAX_BARIS) {
    throw new ImportError(`Terlalu banyak baris (${rows.length}). Maksimal ${MAX_BARIS} per unggahan.`);
  }

  const hasil: HasilImpor = { masuk: 0, dilewati: 0, ditolak: [] };

  for (const [i, baris] of rows.entries()) {
    // +2 supaya nomornya cocok dengan yang dilihat HRD di aplikasi spreadsheet
    // (baris 1 adalah judul kolom).
    const nomor = i + 2;

    const email = (baris[mapping.applicantEmail] ?? '').toLowerCase().trim();
    if (!email) {
      hasil.ditolak.push({ baris: nomor, alasan: 'kolom email kosong' });
      continue;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      hasil.ditolak.push({ baris: nomor, alasan: `email tidak valid: ${email}` });
      continue;
    }

    const externalId = susunExternalId(baris, mapping);
    const sudahAda = await prisma.application.findUnique({
      where: { source_externalId: { source, externalId } },
      select: { id: true },
    });
    if (sudahAda) {
      hasil.dilewati += 1;
      continue;
    }

    const ambil = (kolom?: string) => {
      const nilai = kolom ? baris[kolom]?.trim() : '';
      return nilai || null;
    };

    await prisma.application.create({
      data: {
        source,
        externalId,
        applicantEmail: email,
        applicantName: ambil(mapping.applicantName),
        phone: ambil(mapping.phone),
        positionApplied: ambil(mapping.positionApplied),
        sourceUrl: ambil(mapping.sourceUrl),
        // Tanggal yang tidak terbaca TIDAK dikarang jadi hari ini secara diam-diam;
        // dicatat sebagai waktu impor dan barisnya tetap masuk, karena kehilangan
        // lamaran lebih buruk daripada tanggal yang meleset.
        receivedAt: bacaTanggal(mapping.receivedAt ? baris[mapping.receivedAt] : undefined) ?? new Date(),
        // Baris asli disimpan supaya kekeliruan pemetaan kolom bisa ditelusuri
        // tanpa mengunduh ulang dari sumbernya.
        rawData: baris as Prisma.InputJsonValue,
      },
    });
    hasil.masuk += 1;
  }

  return hasil;
}
