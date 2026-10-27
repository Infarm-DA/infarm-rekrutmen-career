/**
 * Prescreening lewat WhatsApp (keputusan HRD 20 Oktober 2026, siang).
 *
 * Prescreening dikirim sebagai TEKS WhatsApp dan dijawab kandidat di WhatsApp.
 * Jawabannya — termasuk setuju-tidaknya kandidat pada SoW di Google Docs —
 * TIDAK disimpan di aplikasi. Yang tersimpan:
 *
 *  - kapan & oleh siapa WA dibuka, dan template mana yang dipakai
 *    (`kiriman_kandidat`, `isi` selalu kosong);
 *  - satu baris `screening_submissions` jenis PRESCREENING_WA per kandidat —
 *    tanpa token, tanpa jawaban — yang memegang keputusan HRD di kolom tinjauan
 *    yang SAMA dengan mode aplikasi, ditambah sikap SoW yang dicatat HRD.
 *
 * Keputusan disimpan di tempat yang sama dengan mode aplikasi supaya `tahap.ts`
 * dan gerbang psikotes (`bolehKirimPsikotes()`) membaca SATU keputusan untuk
 * kedua mode. Mode aplikasi (tautan `/s/`) tetap ada dan tidak disentuh.
 */

import {
  HasilTinjauanScreening,
  JenisKiriman,
  Prisma,
  JenisTautan,
  SaluranKiriman,
  SikapSow,
  StatusKiriman,
  StatusScreening,
} from '@prisma/client';
import { prisma } from './prisma';
import { paketScreening, pisahPaket } from './screening-paket';
import { adalahJudul, teksPertanyaanWa } from './screening';
import { sebutanPosisi } from './lowongan';
import { bacaNomor } from './whatsapp';
import { bacaTabSatuLamaran, dasarTidakLolos } from './hitung-tab';
import { bolehCatatKeputusanWa } from './tidak-lolos';
import { modePrescreeningKandidat } from './tahap';
import { halanganPrescreeningWa, isiTemplateKiriman, judulTemplatePrescreeningWa } from './template-kiriman';
import { versiWaAktif, versiWaDipakai, type VersiWa } from './kiriman';
import { bukaRiwayat, type Pencatat } from './riwayat-tahap';
import { periksaJamMenjawab, TRANSAKSI_RIWAYAT } from './riwayat-aturan';

export class PrescreeningWaError extends Error {
  constructor(
    message: string,
    readonly status = 409,
  ) {
    super(message);
  }
}

/**
 * Soal prescreening lowongan (versi yang berlaku) — isi `{{pertanyaan}}`.
 * Dibaca lewat `paketScreening()`, pembaca paket yang SAMA dengan mode
 * aplikasi, jadi soal yang dikirim lewat WhatsApp adalah soal yang sama yang
 * akan dibekukan di tautan `/s/`.
 */
export async function soalPrescreeningWa(positionId: string | null) {
  if (!positionId) return [];
  const paket = await paketScreening(positionId);
  return pisahPaket(paket.forms).prescreening.flatMap((f) =>
    f.pertanyaan.map((p) => ({ label: p.label, bentuk: p.bentuk, pilihan: p.pilihan })),
  );
}

/**
 * Bahan pesan satu lowongan: template milik lowongan itu (bukan template umum
 * — mode WhatsApp tanpa template tidak bisa dikirimi prescreening), isi
 * `{{pertanyaan}}`, dan halangannya.
 */
export async function bahanPesanWa(positionId: string | null) {
  const [versi, soal, pos] = await Promise.all([
    positionId ? versiWaAktif({ jenis: 'PRESCREENING_WA', positionId }) : Promise.resolve([] as VersiWa[]),
    soalPrescreeningWa(positionId),
    positionId
      ? prisma.position.findUnique({ where: { id: positionId }, select: { sowUrl: true } })
      : Promise.resolve(null),
  ]);
  // Versi aktif pertama — yang dipakai pemanggil yang cuma butuh satu teks.
  const isi = versi[0]?.isi ?? null;
  const jumlahSoal = soal.filter((s) => !adalahJudul(s.bentuk)).length;
  return {
    isi,
    /** Seluruh versi aktif lowongan ini (27 Oktober 2026) — yang dirotasi. */
    versi,
    pertanyaan: teksPertanyaanWa(soal),
    jumlahSoal,
    /**
     * Isi `{{sow}}` (20 Oktober 2026) — tautan SoW Google Docs dari Rincian
     * lowongan, dibaca dari DATABASE setiap kali pesan disusun, tidak pernah
     * diterima dari browser. Null = lowongan tanpa SoW: penandanya jadi kosong,
     * dan jendela kirim memperingatkan (tidak menahan).
     */
    sow: pos?.sowUrl ?? null,
    halangan: halanganPrescreeningWa({ isi, jumlahSoal }),
  };
}

async function bacaLamaran(id: string) {
  return prisma.application.findUnique({
    where: { id },
    select: {
      id: true,
      applicantName: true,
      applicantEmail: true,
      phone: true,
      positionId: true,
      positionApplied: true,
      position: { select: { name: true, jabatan: true, posisi: true, modePrescreening: true } },
    },
  });
}

/**
 * Boleh dikirimi prescreening WhatsApp atau tidak — null kalau boleh. Dipakai
 * jendela kirim (per kandidat) dan saat butir antrean disiapkan/dilanjutkan.
 */
export async function halanganKirimWa(lamaranId: string): Promise<string | null> {
  const posisiTab = await bacaTabSatuLamaran(lamaranId);
  if (!posisiTab) return 'Lamaran tidak ditemukan.';
  if (posisiTab.tab !== 'LOLOS_CV') return 'Kandidat ini sudah tidak di tab Lolos CV.';
  const pre = posisiTab.lamaran.prescreening;
  if (pre && !pre.lewatWa) {
    return 'Kandidat ini sudah memegang tautan prescreening aplikasi — tinjau jawabannya lewat "Tinjau jawaban".';
  }
  // Jejak menang atas mode lowongan (K3, 22 Oktober 2026): yang sudah dikirimi
  // lewat WhatsApp tetap boleh "Buka lagi" walau lowongannya kini mode aplikasi.
  if (modePrescreeningKandidat(posisiTab.lamaran) !== 'WHATSAPP') {
    return 'Lowongan kandidat ini memakai prescreening lewat aplikasi, bukan WhatsApp.';
  }
  return null;
}

/**
 * Penolakan tautan prescreening APLIKASI (`/s/`) untuk satu lamaran — null kalau
 * boleh. Kandidat yang sudah dikirimi lewat WhatsApp ditolak walau lowongannya
 * kini mode aplikasi (K3, 22 Oktober 2026 — temuan P2): ia sudah menjawab, atau
 * sedang ditunggu jawabannya, di WhatsApp.
 */
export async function halanganKirimAplikasi(lamaranId: string): Promise<string | null> {
  const posisiTab = await bacaTabSatuLamaran(lamaranId);
  if (!posisiTab) return 'Lamaran tidak ditemukan.';
  const mode = modePrescreeningKandidat(posisiTab.lamaran);
  // G3: TAB, bukan status — sama dengan `halanganKirimWa()`.
  if (posisiTab.tab !== 'LOLOS_CV') return 'Kandidat ini sudah tidak di tab Lolos CV.';
  if (posisiTab.lamaran.prescreening?.lewatWa) {
    return 'Kandidat ini sudah dikirimi prescreening lewat WhatsApp — catat keputusannya lewat "Catat keputusan", bukan tautan aplikasi.';
  }
  if (mode === 'WHATSAPP') return 'Lowongannya memakai prescreening lewat WhatsApp — kirim terpisah.';
  return null;
}

/**
 * Pesan untuk SATU kandidat — disusun ulang setiap kali, tidak pernah disimpan.
 * `isiDisunting` = suntingan sekali pakai dari jendela kirim; kosong = template
 * lowongan.
 */
export async function pesanWaUntuk(lamaranId: string, isiDisunting?: string | null, templateId?: string | null) {
  const l = await bacaLamaran(lamaranId);
  if (!l) throw new PrescreeningWaError('Lamaran tidak ditemukan.', 404);
  const nomor = bacaNomor(l.phone);
  if (!nomor.ok) throw new PrescreeningWaError(`${nomor.alasan} Betulkan lewat "Ubah data & posisi".`);
  const bahan = await bahanPesanWa(l.positionId);
  // Versi yang dipilih rotasi (atau HRD) untuk kandidat ini — "Buka lagi" dan
  // antrean yang dilanjutkan memakai versi yang SAMA, lewat `templateId` yang
  // tercatat di butirnya.
  const versi = l.positionId ? await versiWaDipakai({ jenis: 'PRESCREENING_WA', positionId: l.positionId }, templateId) : null;
  const isi = isiDisunting?.trim() ? isiDisunting : (versi?.isi ?? bahan.isi);
  const halangan = halanganPrescreeningWa({ isi, jumlahSoal: bahan.jumlahSoal });
  if (halangan) throw new PrescreeningWaError(halangan);
  const posisi = sebutanPosisi(l.position, l.positionApplied).teks;
  const teks = isiTemplateKiriman(isi!, {
    nama: l.applicantName,
    posisi,
    pertanyaan: bahan.pertanyaan,
    sow: bahan.sow,
  }).teks;
  return {
    e164: nomor.e164,
    tampil: nomor.tampil,
    teks,
    judul: judulTemplatePrescreeningWa(
      posisi,
      Boolean(isiDisunting?.trim()) && isiDisunting !== (versi?.isi ?? bahan.isi),
      versi?.sebutan ?? null,
    ),
    templateId: versi?.id ?? null,
  };
}

/** Masuk antrean. Teks TIDAK disimpan — hanya judul template, versinya & nomor. */
export async function catatDisiapkanWa(a: {
  lamaranId: string;
  tujuan: string;
  judul: string;
  olehId: string;
  templateId?: string | null;
}): Promise<string> {
  // Id-nya dikembalikan: butir antrean dirujuk lewat id ini (H7b).
  const baris = await prisma.kirimanKandidat.create({
    select: { id: true },
    data: {
      applicationId: a.lamaranId,
      jenis: JenisKiriman.PRESCREENING_WA,
      saluran: SaluranKiriman.WHATSAPP,
      tujuan: a.tujuan,
      isi: '',
      judulTemplate: a.judul,
      templateId: a.templateId ?? null,
      status: StatusKiriman.DISIAPKAN_WA,
      olehId: a.olehId,
    },
  });
  return baris.id;
}

/**
 * HRD membuka WhatsApp. Dicatat jamnya dan judul templatenya, lalu baris
 * PRESCREENING_WA dibuat kalau belum ada yang terbuka — "Buka lagi" tidak
 * membuat baris kedua. `createdAt` baris itu = kapan WA PERTAMA kali dibuka,
 * dasar "diam N hari".
 */
export async function catatWaDibuka(a: { lamaranId: string; tujuan: string; judul: string; olehId: string }) {
  const l = await bacaLamaran(a.lamaranId);
  if (!l) throw new PrescreeningWaError('Lamaran tidak ditemukan.', 404);
  const pada = new Date();
  await prisma.$transaction(async (tx) => {
    // Kunci yang sama dengan `catatKeputusanWa()`: dua "Buka WhatsApp"
    // berbarengan tidak membuat dua baris terbuka. `bukaRiwayat` mengunci
    // baris lamaran yang sama sekaligus membaca tab sebelum (M2a).
    const riwayat = await bukaRiwayat(tx, { lamaranId: l.id });
    await kunciLamaran(tx, l.id);
    await tx.kirimanKandidat.create({
      data: {
        applicationId: l.id,
        jenis: JenisKiriman.PRESCREENING_WA,
        saluran: SaluranKiriman.WHATSAPP,
        tujuan: a.tujuan,
        isi: '',
        judulTemplate: a.judul,
        status: StatusKiriman.DIBUKA_WA,
        olehId: a.olehId,
        pada,
      },
    });
    const terbuka = await tx.screeningSubmission.findFirst({
      where: { applicationId: l.id, jenis: JenisTautan.PRESCREENING_WA, hasilTinjauan: null },
      select: { id: true },
    });
    if (!terbuka) await tx.screeningSubmission.create({ data: barisBaru(l, a.olehId, pada) });
    // Hanya pembukaan PERTAMA yang memindahkan baris (Belum dikirim → Menunggu
    // jawaban WA); "Buka lagi" tidak meninggalkan baris riwayat.
    await riwayat.catat({ keadaan: 'wa_dibuka', olehId: a.olehId, terjadiPada: pada, hanyaJikaBerubah: true });
  }, TRANSAKSI_RIWAYAT);
  return pada;
}

/**
 * Mengunci baris lamaran sampai transaksinya selesai (22 Oktober 2026, temuan
 * audit 6 / N5). Pemeriksaan "sudah ada keputusan?" lalu penulisannya baru
 * aman kalau tidak ada transaksi lain untuk lamaran yang SAMA di antaranya —
 * tanpa kunci, dua HRD yang menekan "Lanjut" dan "Cadangan" berbarengan
 * sama-sama lolos pemeriksaan, lalu yang terakhir menimpa diam-diam (atau
 * membuat dua baris keputusan).
 */
async function kunciLamaran(tx: Prisma.TransactionClient, lamaranId: string) {
  await tx.$queryRaw`SELECT id FROM applications WHERE id = ${lamaranId} FOR UPDATE`;
}

function barisBaru(
  l: NonNullable<Awaited<ReturnType<typeof bacaLamaran>>>,
  olehId: string,
  pada: Date,
) {
  return {
    jenis: JenisTautan.PRESCREENING_WA,
    // Tanpa token — tidak ada tautan. `expiresAt` wajib di skema; diisi saat
    // dibuat, dan tidak dibaca apa pun untuk baris jenis ini (`keadaanTautan()`
    // berhenti di `lewatWa` lebih dulu).
    status: StatusScreening.MENUNGGU,
    expiresAt: pada,
    applicationId: l.id,
    positionId: l.positionId,
    namaTujuan: l.applicantName,
    emailTujuan: l.applicantEmail,
    teleponTujuan: l.phone,
    issuedById: olehId,
    createdAt: pada,
  };
}

/**
 * Mencatat keputusan prescreening WhatsApp. Dipakai pop-up "Catat keputusan"
 * (LANJUT / CADANGAN, lewat route lamaran) dan jalur Tidak lolos
 * (`TOLAK_PRESCREENING_WA`, yang lebih dulu memeriksa kabarnya).
 *
 * Boleh untuk kandidat yang belum pernah dikirimi lewat aplikasi — HRD bisa
 * mengirim dari ponselnya sendiri; barisnya dibuat saat itu juga.
 *
 * TIDAK mengirim apa pun dan TIDAK membuat link tes, sama seperti
 * `tinjauJawaban()`.
 */
export async function catatKeputusanWa(
  a: {
    lamaranId: string;
    hasil: HasilTinjauanScreening;
    sow: SikapSow | null;
    catatan: string | null;
    olehId: string;
    /**
     * "Kandidat menjawab pada" (M2a butir 3) — opsional, diketik HRD dari
     * WhatsApp-nya. Isi jawabannya tetap TIDAK disimpan; yang tercatat cuma
     * jamnya, sebagai baris riwayat `menjawab` sebelum keputusannya.
     */
    menjawabPada?: Date | null;
  },
  /**
   * Transaksi pemanggil (M2a). Diberikan = pemanggil yang mencatat riwayatnya
   * (jalur "Tidak lolos", yang ikut menulis tahap keluar di transaksi yang
   * sama). Tidak diberikan = transaksi sendiri + riwayat `diputuskan`.
   */
  db?: Prisma.TransactionClient,
  /** Pencatat riwayat milik pemanggil — wajib kalau `db` diberikan bersama `menjawabPada`. */
  riwayatPemanggil?: Pencatat,
) {
  const posisiTab = await bacaTabSatuLamaran(a.lamaranId);
  if (!posisiTab) throw new PrescreeningWaError('Lamaran tidak ditemukan.', 404);
  if (!bolehCatatKeputusanWa(dasarTidakLolos(posisiTab.lamaran, posisiTab.tab, posisiTab.keadaan, false))) {
    throw new PrescreeningWaError(
      posisiTab.tab !== 'LOLOS_CV'
        ? 'Kandidat ini sudah tidak di tab Lolos CV. Muat ulang halaman.'
        : 'Kandidat ini memegang tautan prescreening aplikasi — putuskan lewat "Tinjau jawaban".',
    );
  }
  const catatan = a.catatan?.trim() || null;
  if (a.hasil === HasilTinjauanScreening.TIDAK_LOLOS && !catatan) {
    throw new PrescreeningWaError('Catatan wajib diisi untuk keputusan Tidak lolos.', 400);
  }
  const l = await bacaLamaran(a.lamaranId);
  if (!l) throw new PrescreeningWaError('Lamaran tidak ditemukan.', 404);

  const sekarang = new Date();
  const keputusan = {
    hasilTinjauan: a.hasil,
    catatanTinjauan: catatan,
    sowDicatat: a.sow,
    reviewedAt: sekarang,
    reviewedById: a.olehId,
  };
  /**
   * Pemeriksaan ulang + penulisan di DALAM kunci (22 Oktober 2026, temuan
   * audit 6 / N5). Pemeriksaan tab di atas dibaca sebelum kunci, jadi dua HRD
   * yang menekan bersamaan sama-sama lolos di sana; di sini yang kedua
   * menemukan keputusan yang pertama dan ditolak 409 — sebelum surat
   * penolakan apa pun berangkat (route memanggil fungsi ini lebih dulu).
   *
   * "Batalkan cadangan" tetap bisa: ia mengosongkan `hasilTinjauan` baris yang
   * sama, jadi baris terbarunya terbaca terbuka lagi.
   */
  const tulis = async (tx: Prisma.TransactionClient) => {
    await kunciLamaran(tx, l.id);
    const terbaru = await tx.screeningSubmission.findFirst({
      where: { applicationId: l.id, jenis: { in: [JenisTautan.PRESCREENING, JenisTautan.PRESCREENING_WA] } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, jenis: true, hasilTinjauan: true, reviewedAt: true, reviewedById: true, createdAt: true },
    });
    if (terbaru && terbaru.jenis !== JenisTautan.PRESCREENING_WA) {
      throw new PrescreeningWaError(
        'Kandidat ini memegang tautan prescreening aplikasi — putuskan lewat "Tinjau jawaban".',
      );
    }
    if (terbaru && terbaru.hasilTinjauan !== null) {
      const oleh = terbaru.reviewedById
        ? await tx.hrdUser.findUnique({ where: { id: terbaru.reviewedById }, select: { name: true } })
        : null;
      const pukul = terbaru.reviewedAt
        ? ` pukul ${terbaru.reviewedAt.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })} WIB`
        : '';
      throw new PrescreeningWaError(
        `Keputusan prescreening kandidat ini sudah dicatat${oleh ? ` oleh ${oleh.name}` : ''}${pukul}. ` +
          'Muat ulang halaman — keputusan itu tidak ditimpa.',
      );
    }
    // Jam jawaban diperiksa terhadap kapan WA PERTAMA dibuka (`createdAt`
    // baris WA) — pemeriksa yang sama dengan layar.
    if (a.menjawabPada) {
      const salah = periksaJamMenjawab(a.menjawabPada, terbaru?.createdAt ?? null, new Date());
      if (salah) throw new PrescreeningWaError(salah, 400);
    }
    if (terbaru) {
      const { count } = await tx.screeningSubmission.updateMany({
        where: { id: terbaru.id, hasilTinjauan: null },
        data: keputusan,
      });
      if (count === 0) throw new PrescreeningWaError('Keputusan prescreening kandidat ini sudah dicatat. Muat ulang halaman.');
    } else {
      await tx.screeningSubmission.create({ data: { ...barisBaru(l, a.olehId, sekarang), ...keputusan } });
    }
  };
  // Baris `menjawab` ditulis di tab ASAL (Lolos CV), sebelum keputusannya.
  // `olehId` = HRD yang mengetik jamnya: satu-satunya jejak bahwa jam ini
  // datang dari orang, bukan dari kandidat yang menekan tombol.
  const catatMenjawab = (r: Pencatat) =>
    a.menjawabPada
      ? r.catat({ keadaan: 'menjawab', olehId: a.olehId, terjadiPada: a.menjawabPada, diAsal: true })
      : Promise.resolve();
  if (db) {
    if (a.menjawabPada && !riwayatPemanggil) {
      throw new Error('catatKeputusanWa: menjawabPada di transaksi pemanggil butuh pencatat riwayatnya.');
    }
    await tulis(db);
    if (riwayatPemanggil) await catatMenjawab(riwayatPemanggil);
    return;
  }
  await prisma.$transaction(async (tx) => {
    const riwayat = await bukaRiwayat(tx, { lamaranId: l.id });
    await tulis(tx);
    await catatMenjawab(riwayat);
    await riwayat.catat({ keadaan: a.hasil === 'CADANGAN' ? 'cadangan' : 'diputuskan', olehId: a.olehId });
  }, TRANSAKSI_RIWAYAT);
}

/**
 * Bahan pop-up "Catat keputusan" — BACA SAJA: posisi, kapan WA dibuka & oleh
 * siapa, dan template yang dipakai. Tanpa isi pesan, karena memang tidak
 * tersimpan.
 */
export async function ringkasanPrescreeningWa(lamaranId: string) {
  const l = await bacaLamaran(lamaranId);
  if (!l) throw new PrescreeningWaError('Lamaran tidak ditemukan.', 404);
  const [dibuka, baris] = await Promise.all([
    prisma.kirimanKandidat.findFirst({
      where: { applicationId: l.id, jenis: JenisKiriman.PRESCREENING_WA, status: StatusKiriman.DIBUKA_WA },
      orderBy: { pada: 'desc' },
      select: { pada: true, olehId: true, judulTemplate: true },
    }),
    prisma.screeningSubmission.findFirst({
      where: { applicationId: l.id, jenis: JenisTautan.PRESCREENING_WA, hasilTinjauan: null },
      orderBy: { createdAt: 'desc' },
      select: { sowDicatat: true, catatanTinjauan: true },
    }),
  ]);
  const oleh = dibuka?.olehId
    ? await prisma.hrdUser.findUnique({ where: { id: dibuka.olehId }, select: { name: true } })
    : null;
  return {
    nama: l.applicantName ?? l.applicantEmail,
    posisi: sebutanPosisi(l.position, l.positionApplied).teks,
    waDibuka: dibuka ? { pada: dibuka.pada.toISOString(), oleh: oleh?.name ?? null } : null,
    judulTemplate: dibuka?.judulTemplate ?? null,
    sow: baris?.sowDicatat ?? null,
  };
}
