import { ImapFlow, type FetchMessageObject, type MessageStructureObject } from 'imapflow';
import { galatUnik, PESAN_GALAT_SERVER } from './galat-klien';
import { ApplicationSource } from '@prisma/client';
import { prisma } from './prisma';
import { cocokkanPosisi } from './posisi';
import { riwayatDiterima } from './riwayat-tahap';
import { readMailEnv, type MailEnv } from './env';
import { isiDariSubjek, subjekLamaranDikenali } from './subjek-lamaran';
import { alamatPengirimLamaran } from './alamat-email';

/**
 * Penarikan lamaran dari mailbox lewat IMAP.
 *
 * Tiga keputusan yang menentukan bentuk modul ini:
 *
 *  1. **Mailbox tidak pernah diubah.** Dibuka `readOnly`, tidak menandai pesan
 *     terbaca, tidak memindah folder. Tampilan Roundcube HRD tidak boleh
 *     terganggu oleh aplikasi ini.
 *
 *  2. **Isi lampiran tidak diunduh saat menarik.** Yang dibaca hanya amplop dan
 *     struktur pesan, jadi satu penarikan tetap ringan walau lampirannya besar.
 *     Berkasnya baru diambil ketika HRD menekan unduh.
 *
 *  3. **Batch dan bisa dilanjutkan.** Function di Vercel berumur pendek, jadi
 *     satu panggilan memproses paling banyak `BATCH` pesan lalu menyimpan
 *     posisinya. Sisanya dikerjakan panggilan berikutnya.
 */

const BATCH = 25;
const SYNC_STATE_ID = 'default';
/** Batas aman isi teks email yang disimpan; badan email bukan arsip. */
const MAX_BODY_CHARS = 20_000;

export class MailboxError extends Error {}

/**
 * Batas lampiran yang bisa dikirim lewat route (BUG-019). Function Vercel
 * menolak respons di atas ±4,5 MB dengan galat platform yang tidak bisa dibaca
 * HRD; berkas yang lebih besar ditolak lebih dulu dengan kalimat yang jelas.
 */
export const BATAS_LAMPIRAN_BYTE = 4_000_000;
export class LampiranBesarError extends MailboxError {}
const PESAN_LAMPIRAN_BESAR =
  'Lampiran ini terlalu besar untuk dibuka lewat aplikasi (lebih dari 4 MB). Buka emailnya langsung lewat webmail.';

export type SyncOutcome = {
  ditarik: number;
  dilewati: number;
  masihAda: boolean;
  uidValidityBerubah: boolean;
};

function connect(cfg: MailEnv) {
  return new ImapFlow({
    host: cfg.IMAP_HOST,
    port: cfg.IMAP_PORT,
    secure: cfg.IMAP_PORT === 993,
    auth: { user: cfg.IMAP_USER, pass: cfg.IMAP_PASSWORD },
    logger: false,
    // Kalau server tidak bisa dihubungi, lebih baik gagal cepat daripada
    // menggantung sampai function-nya dimatikan Vercel tanpa pesan apa pun.
    greetingTimeout: 10_000,
    socketTimeout: 60_000,
  });
}

/**
 * Pesan gagal masuk yang bisa ditindaklanjuti (21 Oktober 2026).
 *
 * imapflow melaporkan login yang ditolak cuma sebagai "Command failed", dan
 * env di Vercel tidak bisa dibaca lagi setelah disimpan — jadi HRD yang baru
 * mengganti IMAP_USER/IMAP_PASSWORD tidak punya cara tahu nilai mana yang
 * sebenarnya terbaca deployment. Karena itu pesannya menyebut sebab dari
 * server, lalu nilai yang dipakai: user, host, dan port.
 *
 * Kata sandinya TIDAK disebut dalam bentuk apa pun — tidak isinya, tidak
 * panjangnya, tidak bentuknya (keputusan 21 Oktober 2026). Pesan ini tersimpan
 * di `mail_sync_state.last_error` dan terbaca setiap HRD di Progress
 * rekrutmen; panjang kata sandi saja sudah mempersempit tebakan. Kalau sebabnya
 * "menolak username/password", yang benar mengetik ulang kata sandinya dari
 * sumbernya.
 */
function jelaskanGagalMasuk(error: unknown, cfg: MailEnv): string {
  const e = (error ?? {}) as {
    message?: string;
    code?: string;
    authenticationFailed?: boolean;
    responseText?: string;
  };

  let sebab: string;
  if (e.authenticationFailed) {
    sebab = 'server email menolak username/password';
  } else if (e.code === 'ENOTFOUND' || e.code === 'EAI_AGAIN') {
    sebab = `alamat server "${cfg.IMAP_HOST}" tidak ditemukan. Periksa IMAP_HOST`;
  } else if (e.code === 'ECONNREFUSED' || e.code === 'ETIMEDOUT' || e.code === 'NoConnection') {
    sebab = `server ${cfg.IMAP_HOST}:${cfg.IMAP_PORT} tidak bisa dihubungi. Periksa IMAP_HOST/IMAP_PORT, atau IP-nya sedang diblokir`;
  } else {
    sebab = e.message || 'gagal menghubungi server email';
  }
  if (e.responseText && !sebab.includes(e.responseText)) {
    sebab += ` (jawaban server: ${e.responseText})`;
  }

  const userBerspasi = cfg.IMAP_USER !== cfg.IMAP_USER.trim() ? ' (mengandung spasi di awal/akhir)' : '';
  const userTanpaDomain = !cfg.IMAP_USER.includes('@') ? ' (tanpa @domain, padahal cPanel biasanya butuh alamat lengkap)' : '';

  return (
    `${sebab}. Yang dipakai deployment ini: user "${cfg.IMAP_USER.trim()}"${userBerspasi}${userTanpaDomain} ` +
    `di ${cfg.IMAP_HOST}:${cfg.IMAP_PORT}.`
  );
}

type Lampiran = { part: string; filename: string; mimeType: string; size: number };

/**
 * Menelusuri struktur MIME untuk menemukan lampiran.
 *
 * Yang dihitung lampiran: bagian yang punya nama berkas, atau yang ditandai
 * `attachment`. Badan email biasa (text/plain & text/html tanpa nama berkas)
 * dilewati supaya tidak muncul sebagai "lampiran" palsu.
 */
function kumpulkanLampiran(node: MessageStructureObject | undefined, out: Lampiran[] = []) {
  if (!node) return out;

  const anak = node.childNodes ?? [];
  if (anak.length > 0) {
    for (const c of anak) kumpulkanLampiran(c, out);
    return out;
  }

  const params = (node.parameters ?? {}) as Record<string, string>;
  const dispParams = (node.dispositionParameters ?? {}) as Record<string, string>;
  const filename = dispParams.filename ?? params.name ?? null;
  const isAttachment = node.disposition === 'attachment' || Boolean(filename);
  if (!isAttachment || !node.part) return out;

  out.push({
    part: node.part,
    filename: filename ?? `lampiran-${node.part}`,
    mimeType: typeof node.type === 'string' ? node.type : 'application/octet-stream',
    size: typeof node.size === 'number' ? node.size : 0,
  });
  return out;
}

/** Bagian text/plain pertama yang bukan lampiran. */
function cariBagianTeks(node: MessageStructureObject | undefined): string | null {
  if (!node) return null;
  const anak = node.childNodes ?? [];
  if (anak.length > 0) {
    for (const c of anak) {
      const hit = cariBagianTeks(c);
      if (hit) return hit;
    }
    return null;
  }
  const dispParams = (node.dispositionParameters ?? {}) as Record<string, string>;
  if (node.type === 'text/plain' && !dispParams.filename && node.disposition !== 'attachment') {
    // Pesan satu bagian tidak punya nomor part; '1' adalah rujukan bakunya.
    return node.part ?? '1';
  }
  return null;
}

async function bacaTeks(client: ImapFlow, uid: number, part: string): Promise<string | null> {
  try {
    const { content } = await client.download(`${uid}`, part, { uid: true });
    const potongan: Buffer[] = [];
    let total = 0;
    for await (const chunk of content) {
      potongan.push(chunk as Buffer);
      total += (chunk as Buffer).length;
      if (total > MAX_BODY_CHARS * 2) break;
    }
    return Buffer.concat(potongan).toString('utf8').slice(0, MAX_BODY_CHARS);
  } catch {
    // Badan email hanya pelengkap — kegagalan di sini tidak boleh menggagalkan
    // pencatatan lamarannya.
    return null;
  }
}

/**
 * Pembaca subjek pindah ke `subjek-lamaran.ts` (murni, `cek:subjek`) sejak
 * 26 Oktober 2026; diekspor kembali supaya pemanggil lama tidak berubah.
 */
export { bacaSubjekLamaran, subjekLamaranDikenali } from './subjek-lamaran';

function alamatPengirim(msg: FetchMessageObject) {
  const from = msg.envelope?.from?.[0];
  // Lewat `alamatEmailAman()` seperti jalur masuk lain (tambal 1 Desember
  // 2026); yang tidak aman tetap dicatat — lihat `alamatPengirimLamaran()`.
  const { email, aman } = alamatPengirimLamaran(from?.address);
  return { email, aman, nama: from?.name?.trim() || null };
}

/** Catatan lamaran yang alamat pengirimnya ditahan; dibaca HRD di Rincian lamaran. */
const CATATAN_ALAMAT_TIDAK_AMAN =
  'Alamat email pengirim memuat karakter yang tidak aman untuk pengirim surat. Surat ke alamat ini ditahan aplikasi — betulkan lewat "Ubah data" sebelum mengirim apa pun.';

/**
 * Menarik pesan baru. Aman dipanggil berkali-kali: pesan yang sudah tercatat
 * dikenali lewat Message-ID dan dilewati.
 */
export async function syncMailbox(olehId?: string | null): Promise<SyncOutcome> {
  const cfg = readMailEnv();
  if (!cfg) {
    throw new MailboxError(
      'Pengaturan mailbox belum lengkap. Minta administrator mengisi pengaturan IMAP, lalu tarik email lagi.',
    );
  }

  /**
   * Mode ikut disimpan bersama nama folder.
   *
   * Kedua mode memilih pesan dengan cara yang sama sekali berbeda, jadi posisi
   * terakhir mode yang satu tidak berlaku untuk yang lain. Menggabungkannya di
   * satu nilai membuat pergantian mode otomatis tertangkap oleh pemeriksaan
   * yang sudah ada di bawah, tanpa perlu kolom database baru.
   */
  const kunciFolder = cfg.IMAP_HANYA_BERTANDA
    ? `${cfg.IMAP_MAILBOX} (bertanda)`
    : cfg.IMAP_MAILBOX;

  const state = await prisma.mailSyncState.upsert({
    where: { id: SYNC_STATE_ID },
    create: { id: SYNC_STATE_ID, mailbox: kunciFolder },
    update: {},
  });

  const client = connect(cfg);
  let ditarik = 0;
  let dilewati = 0;
  let masihAda = false;
  let uidValidityBerubah = false;

  try {
    await client.connect();
  } catch (error) {
    const pesan = jelaskanGagalMasuk(error, cfg);
    await catatGagal(pesan);
    throw new MailboxError(`Tidak bisa masuk ke mailbox: ${pesan}`);
  }

  try {
    // readOnly: mailbox milik HRD, aplikasi ini cuma menumpang membaca.
    const lock = await client.getMailboxLock(cfg.IMAP_MAILBOX, { readOnly: true });
    try {
      const box = client.mailbox;
      if (!box || typeof box === 'boolean') {
        throw new MailboxError(`Folder ${cfg.IMAP_MAILBOX} tidak bisa dibuka.`);
      }
      const uidValidity = String(box.uidValidity);

      // uidValidity berubah = seluruh UID lama tidak sah lagi. Harus mulai dari
      // nol, kalau tidak ada pesan yang terlewat tanpa jejak.
      //
      // Nama folder ikut diperiksa: UID hanya bermakna di dalam satu folder,
      // jadi posisi terakhir di INBOX tidak berlaku untuk INBOX.Lamaran.
      // Biasanya uidValidity kedua folder memang berbeda sehingga tertangkap
      // oleh syarat pertama — tapi tidak dijamin, dan kalau kebetulan sama,
      // email yang bernomor di bawah posisi lama akan terlewat tanpa jejak.
      let mulaiDari = state.lastUid;
      if (
        (state.uidValidity && state.uidValidity !== uidValidity) ||
        (state.mailbox && state.mailbox !== kunciFolder)
      ) {
        uidValidityBerubah = true;
        mulaiDari = 0;
      }

      const daftar: FetchMessageObject[] = [];
      // Dipakai lagi setelah pesannya diunduh: yang bertanda diterima apa
      // adanya, yang datang dari pencarian subjek masih harus lolos pola ketat.
      const setBertanda = new Set<number>();

      if (cfg.IMAP_HANYA_BERTANDA) {
        /**
         * Mode bendera: yang menentukan bukan "email mana yang baru", melainkan
         * "email mana yang ditandai HRD".
         *
         * Posisi UID terakhir tidak bisa dipakai di sini. Bendera bisa dipasang
         * pada email lama yang UID-nya jauh di bawah posisi terakhir, dan email
         * itu justru yang paling ingin ditarik. Karena itu seluruh pesan
         * bertanda diperiksa setiap kali, lalu yang sudah pernah dicatat
         * disingkirkan lebih dulu berdasarkan UID — bukan setelah isinya
         * terlanjur diunduh, supaya penarikan tetap ringan walau bendera
         * menumpuk.
         */
        // `since` menyempitkan pencarian di sisi server — jauh lebih murah
        // daripada menyaring 1.700 pesan setelah diunduh. Penyaring yang
        // menentukan tetap ada di perulangan bawah.
        const sejak = cfg.IMAP_SEJAK ? { since: cfg.IMAP_SEJAK } : {};

        const hasilBendera = await client.search({ flagged: true, ...sejak }, { uid: true });
        if (Array.isArray(hasilBendera)) hasilBendera.forEach((u) => setBertanda.add(u));
        const semua = new Set(setBertanda);

        /**
         * Pencarian subjek dilakukan server, dan sengaja dibuat longgar — IMAP
         * hanya sanggup mencocokkan potongan kata. Penyaringan yang sebenarnya
         * dilakukan bacaSubjekLamaran() setelah subjeknya diunduh. Membalik
         * urutannya berarti mengunduh seluruh isi folder hanya untuk membaca
         * subjeknya.
         */
        if (cfg.IMAP_SUBJEK_LAMARAN) {
          const hasilSubjek = await client.search({ subject: 'Lamaran', ...sejak }, { uid: true });
          if (Array.isArray(hasilSubjek)) hasilSubjek.forEach((u) => semua.add(u));
        }

        const uids = [...semua];

        const sudahTercatat = await prisma.application.findMany({
          where: {
            source: ApplicationSource.EMAIL,
            mailbox: cfg.IMAP_MAILBOX,
            uidValidity,
            imapUid: { in: uids },
          },
          select: { imapUid: true },
        });
        const lewati = new Set(sudahTercatat.map((a) => a.imapUid));

        /**
         * YANG SUDAH PERNAH DIPERIKSA TIDAK DIPERIKSA LAGI (11 September 2026).
         *
         * Ini memperbaiki penyumbatan yang membuat penarikan seperti macet.
         *
         * Pesan yang diperiksa lalu DITOLAK — subjeknya bukan format lamaran,
         * pengirimnya tidak terbaca, tanggalnya di luar batas — tidak pernah
         * meninggalkan jejak apa pun: barisnya tidak dibuat, jadi `lewati` tidak
         * memuatnya. Akibatnya pesan itu **kembali ke antrean setiap kali**, dan
         * karena `perlu` diurutkan dari UID terkecil, ia menumpuk di KEPALA
         * antrean.
         *
         * Yang terjadi di layar HRD persis seperti yang dilaporkan: satu
         * penarikan mengambil 25 pesan, 22 di antaranya pesan tolakan yang itu-
         * itu juga, dan cuma 3 yang benar-benar baru. Setiap penekanan berikutnya
         * mengulang 22 yang sama. `masihAda` pun tidak pernah jadi `false`,
         * karena antreannya memang tidak pernah menyusut.
         *
         * `lastUid` menandai UID TERTINGGI yang pernah diperiksa — bukan yang
         * pernah ditarik. Semua yang berada di bawahnya sudah pernah lewat satu
         * batch: entah tercatat, entah ditolak. Jadi ia aman dilewati.
         *
         * KECUALI yang BERTANDA. Itu inti mode ini: bendera bisa dipasang HRD
         * pada email lama yang UID-nya jauh di bawah posisi terakhir, dan email
         * itu justru yang paling ingin ditarik. Yang bertanda selalu ikut
         * diperiksa lagi, berapa pun UID-nya.
         */
        const perlu = uids
          .filter((u) => !lewati.has(u))
          .filter((u) => u > mulaiDari || setBertanda.has(u))
          .sort((a, b) => a - b);
        masihAda = perlu.length > BATCH;

        const ambil = perlu.slice(0, BATCH);
        if (ambil.length > 0) {
          for await (const msg of client.fetch(
            ambil.join(','),
            { uid: true, envelope: true, bodyStructure: true },
            { uid: true },
          )) {
            daftar.push(msg);
          }
        }
      } else {
        for await (const msg of client.fetch(
          { uid: `${mulaiDari + 1}:*` },
          { uid: true, envelope: true, bodyStructure: true },
          { uid: true },
        )) {
          // IMAP selalu mengembalikan pesan terakhir untuk rentang "n:*" walau
          // tidak ada yang baru — harus disaring sendiri.
          if (msg.uid <= mulaiDari) continue;
          daftar.push(msg);
        }
      }

      daftar.sort((a, b) => a.uid - b.uid);

      const porsi = cfg.IMAP_HANYA_BERTANDA ? daftar : daftar.slice(0, BATCH);
      if (!cfg.IMAP_HANYA_BERTANDA) masihAda = daftar.length > porsi.length;
      let uidTerakhir = mulaiDari;

      for (const msg of porsi) {
        uidTerakhir = Math.max(uidTerakhir, msg.uid);

        /**
         * Batas tanggal diperiksa lagi di sini, bukan cuma diserahkan ke
         * pencarian server. Dua sebabnya: mode "seluruh folder" tidak memakai
         * pencarian sama sekali, dan SINCE di IMAP membandingkan tanggal terima
         * server sedangkan yang disimpan aplikasi adalah tanggal pada surat.
         * Keduanya bisa berbeda beberapa jam; yang dipakai memutuskan adalah
         * tanggal yang nanti dilihat HRD di layar.
         */
        const tanggal = msg.envelope?.date;
        if (cfg.IMAP_SEJAK && tanggal && tanggal < cfg.IMAP_SEJAK) {
          dilewati += 1;
          continue;
        }

        /**
         * Pencarian subjek di sisi server hanya mencocokkan potongan kata, jadi
         * "Lamaran Pekerjaan" dan "Balasan Lamaran" ikut terjaring. Penyaringan
         * sesungguhnya di sini: yang tidak bertanda WAJIB lolos pola ketat.
         */
        if (cfg.IMAP_HANYA_BERTANDA && !setBertanda.has(msg.uid) && !subjekLamaranDikenali(msg.envelope?.subject)) {
          dilewati += 1;
          continue;
        }

        const messageId = msg.envelope?.messageId?.trim();
        if (!messageId) {
          dilewati += 1;
          continue;
        }
        // Dicari dengan Message-ID pada baris yang berasal dari mailbox, APA PUN
        // sumbernya sekarang (29 Oktober 2026): lamaran yang sumbernya tertimpa
        // "Ubah data" dulu ditarik ulang jadi lamaran kembar.
        const sudahAda = await prisma.application.findFirst({
          where: {
            externalId: messageId,
            OR: [{ source: ApplicationSource.EMAIL }, { imapUid: { not: null } }],
          },
          select: { id: true },
        });
        if (sudahAda) {
          dilewati += 1;
          continue;
        }

        const { email, aman, nama } = alamatPengirim(msg);
        if (!email) {
          dilewati += 1;
          continue;
        }
        if (!aman) {
          console.warn(`[mailbox] UID ${msg.uid}: alamat pengirim tidak aman — lamaran dicatat, surat ke alamat ini ditahan.`);
        }

        const struktur = msg.bodyStructure as MessageStructureObject | undefined;
        const lampiran = kumpulkanLampiran(struktur);
        const bagianTeks = cariBagianTeks(struktur);
        const teks = bagianTeks ? await bacaTeks(client, msg.uid, bagianTeks) : null;
        const dariSubjek = isiDariSubjek(msg.envelope?.subject, nama);

        // BUG-018: penarikan lain (cron, HRD lain, tab lain) bisa mencatat
        // pesan yang sama di antara `sudahAda` dan baris ini. Kunci unik
        // source+externalId menolaknya (P2002) — itu "sudah ada", bukan
        // kegagalan batch: tanpa ini seluruh batch batal dan lastUid tidak maju.
        const tercatat = await prisma.application.create({
          data: {
            source: ApplicationSource.EMAIL,
            externalId: messageId,
            mailbox: cfg.IMAP_MAILBOX,
            imapUid: msg.uid,
            uidValidity,
            applicantEmail: email,
            note: aman ? undefined : CATATAN_ALAMAT_TIDAK_AMAN,
            // Subjek SESUAI aturan (tiga bagian) → nama dari subjek, membalik
            // "nama pengirim didahulukan" (26 Oktober 2026, keputusan HRD):
            // nama tampilan akun email sering nama orang lain atau kosong.
            // Tidak sesuai → nama pengirim, dan ketikan posisinya SUBJEK UTUH.
            // Keduanya tetap bisa dibetulkan lewat "Ubah data".
            applicantName: dariSubjek.applicantName,
            positionApplied: dariSubjek.positionApplied,
            /**
             * DICOCOKKAN ke lowongan yang sudah ada — tidak pernah membuat yang
             * baru (31 Agustus 2026, keputusan HRD).
             *
             * Yang ditarik dari subjek hanya **posisi yang ditulis pelamar**,
             * supaya keterangannya terbaca di layar sebelum HRD memetakannya
             * sendiri. Kalau ejaannya kebetulan sama dengan satu lowongan, ia
             * langsung terhubung; kalau tidak, `positionId` tinggal null dan
             * lamarannya tampil sebagai **belum dipetakan**.
             *
             * Sebelum ini penarikan email meng-upsert: subjek yang tidak cocok
             * membuat baris lowongan sendiri, tanpa masa buka, tanpa jumlah
             * dicari, dan tanpa paket tes. Daftar lowongan itulah yang dipakai
             * memilih tes, naskah, dan ujian — jadi barisnya bukan cuma sampah,
             * ia bisa dipilih orang lalu menghasilkan kandidat tanpa tes.
             *
             * Ketikan pelamarnya tidak hilang: ia tetap di `positionApplied`,
             * dan itu satu-satunya jejak kalau pemetaan HRD nanti keliru.
             *
             * Subjek yang tidak sesuai aturan TIDAK dicocokkan sama sekali
             * (26 Oktober 2026): subjek utuh bukan posisi, dan kebetulan cocok
             * dengan satu nama lowongan bukan pemetaan.
             */
            positionId: await cocokkanPosisi(dariSubjek.posisiDicocokkan),
            subject: msg.envelope?.subject?.trim() || null,
            receivedAt: msg.envelope?.date ?? new Date(),
            bodyText: teks,
            // Penarikan lewat cron tidak punya pelaku; yang tercatat hanya
            // waktunya. Layar membacanya sebagai "otomatis (terjadwal)".
            importedById: olehId ?? null,
            importedAt: new Date(),
            // Riwayat tahap (M2a): tercatat di perintah tulis yang sama. Pelakunya
            // SELALU kosong (28 November 2026, keputusan pemilik): lamaran email
            // dikirim pelamar, bukan dibuat HRD — garis waktu menulis "oleh sistem",
            // sama dengan penarikan terjadwal. Siapa yang menekan "Tarik email"
            // tetap tercatat di `importedById` (Detail kandidat: "ditarik {nama}").
            riwayat: riwayatDiterima({ terjadiPada: msg.envelope?.date ?? new Date(), olehId: null }),
            attachments: {
              create: lampiran.map((l) => ({
                filename: l.filename.slice(0, 300),
                mimeType: l.mimeType,
                sizeBytes: l.size,
                imapPartId: l.part,
              })),
            },
          },
          select: { id: true },
        }).catch((e: unknown) => {
          if (galatUnik(e)) return null;
          throw e;
        });
        if (!tercatat) {
          dilewati += 1;
          continue;
        }
        ditarik += 1;
      }

      await prisma.mailSyncState.update({
        where: { id: SYNC_STATE_ID },
        data: {
          mailbox: kunciFolder,
          uidValidity,
          lastUid: uidTerakhir,
          lastRunAt: new Date(),
          lastError: null,
          lastFetched: ditarik,
        },
      });
    } finally {
      lock.release();
    }
  } catch (error) {
    // BUG-015: pesan IMAP tetap (satu-satunya petunjuk HRD saat mailbox menolak
    // login), tapi galat Prisma — nama model & kueri — tidak sampai ke layar.
    if (error instanceof Error && error.name.startsWith('PrismaClient')) console.error(`[mailbox] ${error.message}`);
    const pesan =
      error instanceof Error
        ? error.name.startsWith('PrismaClient')
          ? PESAN_GALAT_SERVER
          : error.message
        : 'penarikan gagal';
    await catatGagal(pesan);
    throw error instanceof MailboxError ? error : new MailboxError(pesan);
  } finally {
    await client.logout().catch(() => undefined);
  }

  return { ditarik, dilewati, masihAda, uidValidityBerubah };
}

async function catatGagal(pesan: string) {
  await prisma.mailSyncState
    .upsert({
      where: { id: SYNC_STATE_ID },
      create: { id: SYNC_STATE_ID, lastRunAt: new Date(), lastError: pesan },
      update: { lastRunAt: new Date(), lastError: pesan },
    })
    .catch(() => undefined);
}

/**
 * Mengambil isi satu lampiran dari mailbox saat HRD menekan unduh.
 *
 * Kalau uidValidity mailbox sudah berubah sejak lamaran dicatat, UID lamanya
 * tidak sah — lebih baik berkata jujur daripada mengirim berkas milik email
 * lain yang kebetulan bernomor sama.
 */
export async function ambilLampiran(attachmentId: string): Promise<{
  filename: string;
  mimeType: string;
  data: Buffer;
}> {
  const lampiran = await prisma.applicationAttachment.findUnique({
    where: { id: attachmentId },
    include: { application: true },
  });
  if (!lampiran) throw new MailboxError('Lampiran tidak ditemukan.');
  // `sizeBytes` = ukuran TERSANDI (base64) dari struktur pesan; isi aslinya ±3/4-nya.
  // Diperiksa sebelum membuka IMAP — mengunduh berkas yang pasti ditolak cuma
  // menghabiskan waktu dan memori function.
  if (lampiran.sizeBytes && lampiran.sizeBytes * 0.75 > BATAS_LAMPIRAN_BYTE) {
    throw new LampiranBesarError(PESAN_LAMPIRAN_BESAR);
  }

  const cfg = readMailEnv();
  if (!cfg) throw new MailboxError('Pengaturan mailbox belum lengkap.');

  const app = lampiran.application;
  // Hanya lamaran EMAIL yang berkasnya bisa diambil aplikasi. Sumber lain
  // menyimpan alamat berkas yang butuh login ke sumbernya — dibuka HRD sendiri.
  // Syaratnya letak di mailbox (UID + part), BUKAN sumber (29 Oktober 2026):
  // "Ubah data" dulu bisa menimpa sumber EMAIL jadi Referensi, dan CV-nya ikut
  // tidak bisa dibuka padahal pesannya masih ada. UID hanya diisi penarikan email.
  if (!lampiran.imapPartId || !app.imapUid) {
    throw new MailboxError(
      'Lampiran ini bukan dari email, jadi tidak bisa diambil aplikasi. Buka lamarannya di ' +
        'sumber aslinya.',
    );
  }

  const client = connect(cfg);
  await client.connect();

  try {
    const lock = await client.getMailboxLock(app.mailbox ?? 'INBOX', { readOnly: true });
    try {
      const box = client.mailbox;
      if (!box || typeof box === 'boolean') throw new MailboxError('Folder tidak bisa dibuka.');

      if (String(box.uidValidity) !== app.uidValidity) {
        throw new MailboxError(
          'Penomoran mailbox sudah berubah sejak lamaran ini dicatat, jadi lampirannya tidak ' +
            'bisa dipastikan yang benar. Buka emailnya langsung lewat webmail.',
        );
      }

      const { content } = await client.download(`${app.imapUid}`, lampiran.imapPartId, { uid: true });
      const potongan: Buffer[] = [];
      for await (const chunk of content) potongan.push(chunk as Buffer);

      const data = Buffer.concat(potongan);
      if (data.length > BATAS_LAMPIRAN_BYTE) throw new LampiranBesarError(PESAN_LAMPIRAN_BESAR);
      return {
        filename: lampiran.filename,
        mimeType: lampiran.mimeType ?? 'application/octet-stream',
        data,
      };
    } finally {
      lock.release();
    }
  } catch (error) {
    if (error instanceof MailboxError) throw error;
    const pesan = error instanceof Error ? error.message : 'gagal mengambil lampiran';
    throw new MailboxError(
      `Lampiran tidak bisa diambil: ${pesan}. Kemungkinan emailnya sudah dihapus dari mailbox.`,
    );
  } finally {
    await client.logout().catch(() => undefined);
  }
}
