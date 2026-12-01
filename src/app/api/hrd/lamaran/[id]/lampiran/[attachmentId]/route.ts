import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getApiHrdUser } from '@/lib/guards';
import { LampiranBesarError, MailboxError, ambilLampiran } from '@/lib/mailbox';
import { catatCvDibuka } from '@/lib/lamaran-dibuka';
import { PESAN_SESI_HABIS } from '@/lib/galat-klien';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Mengalirkan satu lampiran dari mailbox ke browser HRD.
 *
 * Berkas ini berasal dari orang luar, jadi diperlakukan sebagai data tidak
 * tepercaya. Bawaannya UNDUHAN — tipe isinya dipaksa octet-stream, tidak memakai
 * tipe yang diakui pengirim, dan nama berkasnya dibersihkan sebelum masuk header.
 *
 * PENGECUALIAN: dengan `?tampil=1`, PDF — dan HANYA PDF — dikirim inline supaya
 * bisa dibaca langsung di tab baru tanpa diunduh dulu. Screening CV berarti
 * membuka puluhan berkas; memaksa setiap satunya turun ke folder Downloads
 * membuat pekerjaan itu jauh lebih lambat, dan menumpuk data pelamar di komputer
 * yang tidak dijaga siapa pun.
 *
 * Kenapa hanya PDF yang boleh, sementara sisanya tetap unduhan:
 *
 *   - HTML dan SVG kiriman orang yang dibuka inline dari domain sendiri adalah
 *     lubang XSS — skripnya berjalan dengan hak sesi HRD yang sedang membukanya.
 *     Keduanya tidak akan pernah masuk jalur ini.
 *   - Tipe ditentukan server (`application/pdf` mati), bukan diambil dari yang
 *     diakui pengirim. Berkas HTML yang menyamar berlabel PDF akan gagal
 *     ditampilkan, bukan dijalankan.
 *   - `nosniff` menutup celah browser menebak-nebak isi berkas dan
 *     memperlakukannya sebagai HTML walau labelnya PDF.
 *   - Skrip di dalam PDF dijalankan penampil PDF browser yang terpisah: ia tidak
 *     bisa membaca cookie, tidak bisa menyentuh isi halaman aplikasi.
 */
export async function GET(
  req: Request,
  props: { params: Promise<{ id: string; attachmentId: string }> }
) {
  const params = await props.params;
  const user = await getApiHrdUser();
  if (!user) return NextResponse.json({ message: PESAN_SESI_HABIS }, { status: 401 });

  // Lampiran harus benar-benar milik lamaran di URL — id di path yang
  // menentukan, bukan sekadar id lampiran yang ditebak.
  const lampiran = await prisma.applicationAttachment.findFirst({
    where: { id: params.attachmentId, applicationId: params.id },
    select: { id: true },
  });
  if (!lampiran) {
    return NextResponse.json({ message: 'Lampiran tidak ditemukan.' }, { status: 404 });
  }

  const diminta = new URL(req.url).searchParams.get('tampil') === '1';

  try {
    const berkas = await ambilLampiran(lampiran.id);
    const aman = namaAman(berkas.filename);

    // Dicatat SETELAH berkasnya benar-benar didapat — CV yang gagal diambil dari
    // mailbox bukan CV yang sudah dibaca. `catatCvDibuka()` tidak pernah melempar:
    // pencatatan yang gagal tidak boleh menahan CV-nya terbuka.
    await catatCvDibuka(params.id, user.id);

    // Dua syarat sekaligus: pengirim menyebutnya PDF DAN namanya berakhiran
    // .pdf. Salah satu saja tidak cukup — keduanya berasal dari pengirim yang
    // sama, jadi ini bukan verifikasi, hanya penyempit sasaran.
    const pdf =
      berkas.mimeType.toLowerCase().startsWith('application/pdf') && /\.pdf$/i.test(aman.ascii);
    const inline = diminta && pdf;

    return new NextResponse(new Uint8Array(berkas.data), {
      headers: {
        'Content-Type': inline ? 'application/pdf' : 'application/octet-stream',
        'Content-Length': String(berkas.data.length),
        'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${aman.ascii}"; filename*=UTF-8''${aman.utf8}`,
        // Isinya diambil dari mailbox setiap kali; jangan sampai tersimpan di
        // cache bersama atau di proxy.
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    // Tautan CV dibuka di tab baru: kalimat polos terbaca di sana, JSON tidak.
    if (error instanceof LampiranBesarError) {
      return new NextResponse(error.message, { status: 413, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    if (error instanceof MailboxError) {
      return NextResponse.json({ message: error.message }, { status: 502 });
    }
    throw error;
  }
}

/**
 * Membersihkan nama berkas kiriman orang luar sebelum masuk header HTTP.
 * Membuang pemisah path, tanda kutip, dan karakter kendali — ketiganya bisa
 * dipakai memalsukan header atau menulis ke luar folder tujuan.
 */
function namaAman(nama: string) {
  const dasar = nama.split(/[/\\]/).pop() ?? 'lampiran';
  // eslint-disable-next-line no-control-regex
  const bersih = dasar.replace(/[\u0000-\u001f"\\]/g, '').trim() || 'lampiran';
  const ascii = bersih.replace(/[^\x20-\x7e]/g, '_');
  return { ascii, utf8: encodeURIComponent(bersih) };
}
