// Pecahan dari LamaranList.tsx (30 November 2026) — isi dipindah apa adanya.
import { IconUnduh } from '../_ui/Icons';
import { teksSaluran } from '@/lib/jadwal-massal';
import { KEADAAN_BERCHIP } from '@/lib/tahap';
import { LABEL_LENCANA, lencanaPsikotes, lencanaTautan } from '@/lib/lencana-tes';
import { KELAS_ISIAN } from '../_ui/Isian';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import type { LamaranItem } from './tipe-lamaran';

/** Keterangan undangan di baris tab Interview (jawaban benturan 2), dari `undangan_saluran`. */
export function sebutanUndangan(saluran: string | null): { teks: string; nada: 'netral' | 'amber' } {
  // Satu sumber kata: `teksSaluran()` (jadwal-massal.ts, dikunci cek:jadwal).
  const t = teksSaluran(saluran);
  return t ? { teks: t, nada: 'netral' } : { teks: 'Undangan belum dikirim', nada: 'amber' };
}

/** "10.32" menurut WIB — penanda "✓ dibuka" di kolom CV. */
/**
 * Tulisan chip saringan per tab (20 Oktober 2026, mockup Lolos CV & Psikotes).
 * Keadaannya satu himpunan (`KEADAAN_BERCHIP`); yang berbeda cuma katanya.
 */
export const LABEL_CHIP: Record<'LOLOS_CV' | 'PSIKOTES', Record<(typeof KEADAAN_BERCHIP)[number], string>> = {
  // Kata yang SAMA dengan lencana Status (13 November 2026) — chip & lencana
  // yang berbeda bunyi membuat orang mengira keduanya menyaring hal berbeda.
  LOLOS_CV: {
    BELUM_DIKIRIM: 'Perlu dikirim',
    MENUNGGU_WA: 'Cek balasan WA',
    MENUNGGU_KANDIDAT: 'Menunggu jawaban',
    SIAP_DITINJAU: 'Perlu ditinjau',
    KEDALUWARSA: 'Kedaluwarsa',
    // Tidak pernah terjadi di Lolos CV — hanya untuk melengkapi himpunannya.
    LINK_BARU_BELUM_DIKIRIM: 'Kirim link baru',
    SURAT_TERTAHAN: 'Surat tertahan',
  },
  PSIKOTES: {
    BELUM_DIKIRIM: 'Belum dikirim link',
    MENUNGGU_WA: 'Menunggu jawaban WA',
    MENUNGGU_KANDIDAT: 'Menunggu / mengerjakan',
    SIAP_DITINJAU: 'Perlu ditinjau',
    KEDALUWARSA: 'Kedaluwarsa',
    LINK_BARU_BELUM_DIKIRIM: 'Link baru belum dikirim',
    SURAT_TERTAHAN: 'Surat tertahan · jatah habis',
  },
};

/**
 * Chip mana yang digambar (20 Oktober 2026, siang). Di Lolos CV, mode WhatsApp
 * bawaannya — "Belum dikirim" dan "Menunggu jawaban WA" selalu ada; chip mode
 * aplikasi hanya muncul kalau ada isinya (atau sedang dipilih), supaya tab
 * yang seluruh lowongannya lewat WhatsApp tidak dipenuhi chip berangka nol.
 * Psikotes tidak punya keadaan WhatsApp.
 */
export function chipTampil(
  tab: string,
  k: (typeof KEADAAN_BERCHIP)[number],
  jumlah: number,
  dipilih: string | null,
): boolean {
  // "Link baru belum dikirim" (H7c) hanya muncul kalau ada isinya — keadaan
  // langka, dan chip berangka nol yang merah cuma derau.
  if (k === 'LINK_BARU_BELUM_DIKIRIM') return tab === 'PSIKOTES' && (jumlah > 0 || dipilih === k);
  if (k === 'SURAT_TERTAHAN') return jumlah > 0 || dipilih === k;
  if (tab === 'PSIKOTES') return k !== 'MENUNGGU_WA';
  if (k === 'BELUM_DIKIRIM' || k === 'MENUNGGU_WA') return true;
  return jumlah > 0 || dipilih === k;
}

/**
 * Lencana keadaan baris di tab Lolos CV, Psikotes, dan Tes teknis.
 *
 * Tahapnya dari `lencana-tes.ts` (9h butir 6, 30 Oktober 2026; murni, `cek:tahap`):
 * Psikotes Belum dikirim · Terkirim · Dibuka · Mengerjakan · Selesai · Kedaluwarsa,
 * tautan `/s/` Belum dikirim · Terkirim · Dijawab · Kedaluwarsa — beserta kanalnya
 * (Email / WhatsApp) kalau tercatat. Keadaannya sendiri dihitung server
 * (`keadaanBaris()`); yang di sini cuma kalimatnya. Status selalu ditulis dengan kata.
 */
/*
 * Lencana kolom Status = APA YANG HARUS DIKERJAKAN HRD (13 November 2026,
 * permintaan user): Perlu dikirim · Menunggu jawaban · Cek balasan WA · Perlu
 * ditinjau · Kedaluwarsa · … — CARA kirimnya (Form · Email / Form · WA /
 * Template WA) ada di kolom khusus sebelahnya (`isiKolomKhusus()`). Kalimat
 * lengkapnya di `judul` (tooltip). Kata pendek (±18 huruf) supaya satu penanda
 * masih muat di sebelahnya. `penanda` = keterangan tambahan yang ikut dibagi
 * `susunPenanda()` (SoW ditolak, nilai pilihan ganda).
 */
export function lencanaKeadaan(it: LamaranItem): {
  teks: string;
  nada: 'hijau' | 'netral' | 'amber' | 'merah';
  sub: string | null;
  judul?: string;
  penanda?: { kunci: string; teks: string; nada: 'netral' | 'amber'; judul?: string }[];
} {
  const tgl = (iso: string | null) =>
    iso
      ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso))
      : '';
  // Link sudah DISIAPKAN di antrean WhatsApp tapi belum dibuka HRD, dan tidak ada
  // email yang terkirim: link-nya belum sampai ke siapa pun.
  const antreanTertunda = it.waDisiapkan && it.waDibukaPada === null && !it.emailTerkirim;
  // T003: yang satu-satunya email linknya GAGAL bukan "menunggu kandidat" — kandidat tidak pernah menerimanya.
  const emailGagalSaja = it.emailGagal && it.waDibukaPada === null && !antreanTertunda;
  const lencanaEmailGagal = {
    teks: 'Email gagal terkirim',
    nada: 'merah' as const,
    sub: null,
    judul: 'Email link gagal terkirim. Kirim ulang dari Surat belum terkirim.',
  };

  // Mendahului semuanya: surat belum berangkat.
  if (it.keadaan === 'SURAT_TERTAHAN') {
    return {
      teks: LABEL_LENCANA.SURAT_TERTAHAN,
      nada: 'amber',
      sub: null,
      judul: 'Surat tertahan karena jatah kirim habis — kirim dari Surat belum terkirim',
    };
  }

  /** Tautan /s/ (prescreening mode aplikasi, tes teknis): satu pola. */
  const tautan = (
    t: { status: string; expiresAt: string } | null,
    tambahan: () => ReturnType<typeof lencanaKeadaan> | null,
  ): ReturnType<typeof lencanaKeadaan> => {
    const l = lencanaTautan({ keadaan: it.keadaan, dijawab: t !== null && t.status !== 'MENUNGGU' });
    if (l === 'DIJAWAB') return tambahan() ?? { teks: LABEL_LENCANA.DIJAWAB, nada: 'hijau', sub: null };
    if (l === 'KEDALUWARSA') {
      return {
        teks: LABEL_LENCANA.KEDALUWARSA,
        nada: 'merah',
        sub: t ? `habis ${tgl(t.expiresAt)}` : null,
        judul: `Link kedaluwarsa${t ? ` · habis ${tgl(t.expiresAt)}` : ''} · belum dijawab — buka lagi atau kirim ulang`,
      };
    }
    // Antrean tertunda DIPERIKSA SEBELUM "belum dikirim" (review HRD 2 Desember
    // 2026, #4): prescreening WA tetap "belum dikirim" sampai WhatsApp dibuka,
    // jadi dulu antrean yang ditutup tanpa dikirim tidak meninggalkan tanda di
    // baris. Sesudah WhatsApp dibuka, keadaannya MENUNGGU_WA ("Cek balasan WA").
    if (antreanTertunda) {
      return { teks: 'Buka antrean WA', nada: 'amber', sub: null, judul: 'Pesan sudah disiapkan di antrean WhatsApp tapi belum dibuka — lanjutkan antreannya' };
    }
    if (l === 'BELUM_DIKIRIM') return { teks: LABEL_LENCANA.BELUM_DIKIRIM, nada: 'netral', sub: null };
    if (emailGagalSaja) return lencanaEmailGagal;
    // Akses halaman tidak dihitung (jawaban 9) — "belum dibuka" dan "masih
    // mengisi" tidak bisa dibedakan, jadi satu kata; "Diam N hari" menandai
    // yang perlu ditagih.
    return { teks: 'Menunggu jawaban', nada: 'amber', sub: null, judul: 'Link terkirim, kandidat belum menjawab' };
  };

  if (it.tab === 'LOLOS_CV') {
    const p = it.prescreening;
    // Prescreening TEMPLATE WhatsApp — jawabannya di WhatsApp HRD sendiri.
    if (it.keadaan === 'MENUNGGU_WA') {
      return {
        teks: 'Cek balasan WA',
        nada: 'netral',
        sub: null,
        judul: 'Template prescreening dibuka di WhatsApp — balasannya ada di WhatsApp, tidak tercatat di aplikasi. Baca, lalu Pindahkan atau Tidak lolos.',
      };
    }
    return tautan(p, () => {
      const penanda: NonNullable<ReturnType<typeof lencanaKeadaan>['penanda']> = [];
      if (p?.status === 'TIDAK_BERSEDIA') {
        penanda.push({ kunci: 'sow', teks: 'SoW ditolak', nada: 'amber', judul: 'Kandidat tidak menyetujui SoW — keputusan tetap di HRD' });
      }
      if (it.pilihanGanda) {
        penanda.push({
          kunci: 'pg',
          teks: `PG ${it.pilihanGanda.benar}/${it.pilihanGanda.dari}`,
          nada: 'netral',
          judul: `Pilihan ganda benar ${it.pilihanGanda.benar} dari ${it.pilihanGanda.dari}`,
        });
      }
      return {
        teks: LABEL_LENCANA.DIJAWAB,
        nada: 'hijau',
        sub: null,
        judul: ['Prescreening sudah dijawab — tinjau jawabannya', it.adaSow && p?.status !== 'TIDAK_BERSEDIA' ? 'SoW disetujui' : null]
          .filter(Boolean)
          .join(' · '),
        penanda,
      };
    });
  }

  if (it.tab === 'TES_TEKNIS') return tautan(it.ujian, () => null);

  // PSIKOTES
  const l = it.lencana ?? lencanaPsikotes({ keadaan: it.keadaan, dataDiriDiisi: it.dataDiriDiisi, tesDimulai: it.tesDimulai });
  switch (l) {
    case 'SURAT_TERTAHAN':
      return { teks: LABEL_LENCANA.SURAT_TERTAHAN, nada: 'amber', sub: null, judul: 'Surat tertahan karena jatah kirim habis — kirim dari Surat belum terkirim' };
    case 'BELUM_DIKIRIM':
      return {
        teks: LABEL_LENCANA.BELUM_DIKIRIM,
        nada: 'netral',
        // Putaran 6: yang lolos prescreening lewat WhatsApp tidak punya tautan
        // aplikasi — dulu terbaca "lowongan tanpa prescreening".
        sub: it.prescreeningWaTanpaBuka
          ? 'Lolos tanpa WA prescreening'
          : it.prescreening || it.prescreeningLewatWa
            ? 'Lolos prescreening'
            : 'Tanpa prescreening',
        judul: it.prescreeningWaTanpaBuka
          ? 'Link psikotes perlu dikirim · diloloskan tanpa WhatsApp prescreening dibuka lewat aplikasi'
          : it.prescreening || it.prescreeningLewatWa
            ? 'Link psikotes perlu dikirim · lolos prescreening'
            : 'Link psikotes perlu dikirim · langsung dari Lolos CV (lowongan tanpa prescreening)',
      };
    case 'KEDALUWARSA':
      return {
        teks: LABEL_LENCANA.KEDALUWARSA,
        nada: 'merah',
        sub: it.tesSelesai > 0 ? 'Berhenti di tengah' : 'Belum mulai',
        judul: `Link kedaluwarsa · ${it.tesSelesai} dari ${it.tesTotal} tes selesai — buka kembali sesi, atau Tidak lolos`,
      };
    case 'SELESAI':
      return { teks: LABEL_LENCANA.SELESAI, nada: 'hijau', sub: null, judul: 'Semua tes selesai — tinjau hasilnya' };
    // H7c: menggantikan aturan sementara HRD nomor 8.
    case 'LINK_BARU_BELUM_DIKIRIM':
      return {
        teks: LABEL_LENCANA.LINK_BARU_BELUM_DIKIRIM,
        nada: 'merah',
        sub: null,
        judul: 'Link lama sudah mati — kirim link baru lewat email atau WhatsApp',
      };
    case 'MENGERJAKAN':
      return {
        teks: LABEL_LENCANA.MENGERJAKAN,
        nada: 'netral',
        sub: null,
        judul: `Mengerjakan psikotes · ${it.tesSelesai} dari ${it.tesTotal} selesai · tidak bisa ditolak sampai selesai`,
      };
    case 'PSIKOTES_SELESAI':
      return {
        teks: LABEL_LENCANA.PSIKOTES_SELESAI,
        nada: 'netral',
        sub: null,
        judul: 'Psikotes selesai, tes teknis belum dijawab — belum bisa diputuskan',
      };
    case 'DIBUKA':
      return { teks: LABEL_LENCANA.DIBUKA, nada: 'netral', sub: null, judul: 'Data diri sudah diisi, belum mulai tes' };
    case 'TERKIRIM':
      if (antreanTertunda) {
        return { teks: 'Buka antrean WA', nada: 'amber', sub: null, judul: 'Link sudah disiapkan di antrean WhatsApp tapi belum dibuka — lanjutkan antreannya' };
      }
      if (emailGagalSaja) return lencanaEmailGagal;
      return {
        teks: LABEL_LENCANA.TERKIRIM,
        nada: 'amber',
        sub: null,
        judul: `Link terkirim${it.linkDikirimPada ? ` ${tgl(it.linkDikirimPada)}` : ''}, kandidat belum mengisi data diri`,
      };
  }
}

export function jamWib(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date(iso))
    .replace(':', '.');
}

/** "10.32" kalau hari ini, "14 Sep 10.32" kalau lebih lama — menurut WIB. */
export function waktuDibuka(iso: string, kini: number): string {
  const hari = (d: Date) =>
    new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'short' }).format(d);
  const d = new Date(iso);
  // Jam server (BUG-030) — "hari ini" tidak boleh berbeda antara server & hydration.
  if (hari(d) === hari(new Date(kini))) return jamWib(iso);
  const tanggal = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
  }).format(d);
  return `${tanggal} ${jamWib(iso)}`;
}

/**
 * Satu lampiran: nama berkas yang bisa diklik, plus tombol unduh terpisah.
 *
 * PDF dibuka di tab baru; sisanya langsung turun sebagai unduhan. Tab baru,
 * bukan jendela mengambang di halaman ini — berkas kiriman orang luar tidak
 * pernah digambar di dalam halaman aplikasi.
 */
/** Saringan berbentuk dropdown di baris atas tabel (12 November 2026). Gaya sama dengan saringan Posisi. */
export function SaringPilihan<T extends string>({
  id,
  label,
  nilai,
  semua,
  opsi,
  onUbah,
}: {
  id: string;
  label: string;
  nilai: T | null;
  semua: string;
  opsi: { nilai: T; teks: string }[];
  onUbah: (nilai: T | null) => void;
}) {
  return (
    <label htmlFor={id} className="flex items-center gap-1.5 text-meta text-zinc-600">
      {label}
      <Pilihan
        id={id}
        value={nilai ?? ''}
        onChange={(e) => onUbah((e.target.value || null) as T | null)}
        className={`${KELAS_ISIAN} max-w-[18rem] py-1.5 ${nilai ? 'border-brand-600 bg-brand-100 font-medium text-brand-800' : ''}`}
      >
        <option value="">{semua}</option>
        {opsi.map((o) => (
          <option key={o.nilai} value={o.nilai}>
            {o.teks}
          </option>
        ))}
      </Pilihan>
    </label>
  );
}

export function Lampiran({
  lamaranId,
  berkas,
}: {
  lamaranId: string;
  berkas: LamaranItem['attachments'][number];
}) {
  // Hanya lampiran email yang bisa diambil aplikasi. Berkas di sumber lain butuh
  // login ke sana, jadi tidak ditawarkan.
  if (!berkas.dariEmail) {
    return (
      <span
        title={`${berkas.filename} — buka di sumbernya`}
        className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-lg border border-dashed border-zinc-300 px-2 py-1 text-meta text-tinta-redup"
      >
        <span className="truncate">{berkas.filename}</span>
      </span>
    );
  }

  const alamat = `/api/hrd/lamaran/${lamaranId}/lampiran/${berkas.id}`;
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-1">
      <a
        href={berkas.bisaDilihat ? `${alamat}?tampil=1` : alamat}
        target={berkas.bisaDilihat ? '_blank' : undefined}
        rel={berkas.bisaDilihat ? 'noreferrer noopener' : undefined}
        /* Nama UTUH beserta ukurannya ada di tooltip. Nama yang dipotong tidak
           berguna kalau tidak ada cara membaca sisanya — dan satu pelamar bisa
           mengirim beberapa berkas yang dua puluh huruf pertamanya sama. */
        title={`${berkas.filename} · ${ukuran(berkas.sizeBytes)} — ${
          berkas.bisaDilihat ? 'buka di tab baru' : 'unduh'
        }`}
        className="inline-flex min-w-0 items-center text-isi text-brand-600 transition hover:text-brand-750"
      >
        <span className="truncate">{berkas.filename}</span>
      </a>
      {berkas.bisaDilihat && (
        <a
          href={alamat}
          title="Unduh berkas"
          aria-label={`Unduh ${berkas.filename}`}
          className="flex shrink-0 items-center rounded px-0.5 text-zinc-400 transition hover:text-brand-750"
        >
          <IconUnduh className="h-3.5 w-3.5" />
        </a>
      )}
    </span>
  );
}

/**
 * Menebak posisi dari subjek email — sebagai USULAN, bukan sebagai data.
 *
 * Hasilnya selalu muncul di kotak yang bisa diubah dan harus dilihat HRD sebelum
 * link dibuat. Sengaja tidak pernah disimpan diam-diam: subjek email formatnya
 * bebas, dan tebakan yang meleset akan mengotori riwayat posisi — padahal
 * riwayat itulah yang nanti menentukan test mana yang dikirim ke pelamar
 * berikutnya. Salah di situ berarti orang mengerjakan test yang tidak semestinya.
 *
 * Karena itu tebakannya sengaja dibuat sederhana. Yang tidak cocok dengan pola
 * umum dikembalikan kosong, bukan dipaksakan.
 */
export function usulanPosisi(subject: string | null): string {
  let teks = (subject ?? '').trim();
  if (!teks) return '';

  /**
   * Buang pembuka yang lazim: "Lamaran Pekerjaan - Data Analyst", "CV - ...".
   *
   * `(?![a-z0-9])` menggantikan `\b` supaya **garis bawah** ikut terpotong:
   * `_` adalah huruf-kata bagi regex, jadi `\b` TIDAK ada di antara "Lamaran"
   * dan "_" — dan akibatnya "Lamaran_Data Analyst" dulu diusulkan apa adanya,
   * lengkap dengan kata "Lamaran" di depannya. Penjagaannya tetap sama: yang
   * diikuti huruf atau angka ("Lamaranku") tidak dipotong.
   */
  teks = teks.replace(
    /^(lamaran(\s+(pekerjaan|kerja))?|melamar(\s+(posisi|sebagai))?|application(\s+for)?|job\s+application|berkas\s+lamaran|cv)(?![a-z0-9])[\s:_–—-]*/i,
    '',
  );

  /**
   * Pola paling umum: "Posisi - Nama Pelamar". Ambil bagian sebelum pemisah.
   *
   * Yang BERSPASI dicoba lebih dulu, sama seperti `bacaSubjekLamaran()`: pada
   * "Data_Analyst - Ainur" pemisah sesungguhnya dikenali dari spasi di kedua
   * sisinya, jadi garis bawah di dalam posisinya tidak ikut memotong. Baru
   * kalau tidak ada pemisah berspasi sama sekali, garis bawah rapat dipakai —
   * itu bentuk "Lamaran_Posisi_Nama" yang sisanya tinggal "Posisi_Nama".
   */
  const berspasi = teks.split(/\s+[-–—|_]\s+/);
  const potong = berspasi.length > 1 ? berspasi[0] : (teks.split('_')[0] ?? '');
  const bersih = potong.replace(/\s+/g, ' ').trim();

  // Hanya panjangnya yang diperiksa. Sisa satu kata TIDAK dibuang, karena
  // "Programmer" dan "Akuntan" adalah posisi yang sah — sementara "Ainur" jelas
  // bukan, dan tidak ada cara memisahkan keduanya tanpa menebak. Itu bagian yang
  // sengaja diserahkan ke HRD lewat kotak yang bisa diubah.
  if (bersih.length < 3 || bersih.length > 120) return '';
  return bersih;
}

/**
 * Menyeragamkan teks sebelum dibandingkan.
 *
 * Beda huruf besar-kecil dan spasi ganda bukan perbedaan yang perlu diributkan —
 * "Bunga  Lestari" dan "bunga lestari" adalah orang yang sama.
 */
export function samakan(teks: string) {
  return teks.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function ukuran(bytes: number | null) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Tanggal & jam yang dibaca HRD. Zona waktunya disebut — server berjam UTC. */
export function waktuTampil(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso));
}

/** "12/11/2026 pukul 10.05" — WIB, dd/mm/yyyy (T007). */
export function tanggalJamWib(iso: string): string {
  const d = new Date(iso);
  const tgl = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(d);
  const jam = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Jakarta' }).format(d);
  return `${tgl} pukul ${jam.replace(':', '.')}`;
}
