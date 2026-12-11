import { bacaTautan } from './screening';
import { BAWAAN } from './pengaturan-aturan';

/**
 * Aturan jendela jadwal interview (9j Tahap 5–6, mockup papan 2–3). Murni —
 * tanpa database, tanpa jam mesin (sekarang diterima sebagai argumen) — dipakai
 * layar DAN route, dikunci `npm run cek:jadwal`.
 */

export type JenisInterview = 'ONLINE' | 'OFFLINE';
export type SaluranUndangan = 'EMAIL' | 'WHATSAPP' | 'LUAR';

/**
 * Pilihan lama interview (menit). 15 ditambahkan 20 November 2026 (K4) untuk
 * interview singkat; route sudah menerima minimal 15 sejak awal.
 */
export const PILIHAN_MENIT = [15, 30, 45, 60, 90, 120] as const;

/**
 * Masa berlaku tautan formulir data diri yang ikut undangan interview (A11,
 * 20 November 2026). SATU angka untuk layar, route, dan pengirim: dulu "14"
 * ditulis di tujuh tempat, dan HRD tidak punya isian untuk mengubahnya — angka
 * yang tersebar begitu cepat atau lambat berselisih antara yang disebut layar
 * dan yang benar-benar dipasang server. Sejak 3 Desember 2026 ini BAWAAN saja: yang
 * berlaku Pengaturan → Batas waktu (`formulir`), dibaca server (`muatSatu`) dan layar
 * (`useBatasWaktu()`).
 */
export const MASA_FORMULIR_HARI = BAWAAN.BATAS_WAKTU.formulir;

/**
 * "Isi otomatis: mulai [tanggal] pukul [jam], berurutan tiap [N] menit" (9j
 * butir 4). Menghasilkan `YYYY-MM-DDTHH:mm` WIB untuk tiap kandidat, berurutan.
 * Yang melewati tengah malam DITOLAK, bukan dipindah ke hari berikutnya diam-
 * diam: interview pukul 00.30 hampir pasti salah ketik, dan yang menemukannya
 * kandidat.
 */
export function susunJamBerurutan(a: {
  tanggal: string;
  jam: string;
  tiapMenit: number;
  jumlah: number;
}): { ok: true; waktu: string[] } | { ok: false; sebab: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.tanggal)) return { ok: false, sebab: 'Tanggal mulai belum diisi.' };
  const m = /^(\d{2}):(\d{2})$/.exec(a.jam);
  if (!m) return { ok: false, sebab: 'Jam mulai belum diisi.' };
  if (!Number.isInteger(a.tiapMenit) || a.tiapMenit < 5 || a.tiapMenit > 480) {
    return { ok: false, sebab: 'Jarak antar-kandidat antara 5 dan 480 menit.' };
  }
  const awal = Number(m[1]) * 60 + Number(m[2]);
  const waktu: string[] = [];
  for (let i = 0; i < a.jumlah; i++) {
    const menit = awal + i * a.tiapMenit;
    if (menit >= 24 * 60) {
      return {
        ok: false,
        sebab: `Jadwal kandidat ke-${i + 1} melewati tengah malam. Mulai lebih awal, perpendek jaraknya, atau bagi pilihannya.`,
      };
    }
    const jj = String(Math.floor(menit / 60)).padStart(2, '0');
    const mm = String(menit % 60).padStart(2, '0');
    waktu.push(`${a.tanggal}T${jj}:${mm}`);
  }
  return { ok: true, waktu };
}

/**
 * Tempat interview menurut jenisnya (9j butir 4): Online → link meeting
 * http/https (yang tidak terbaca ditolak, bukan ditebak); Offline → alamat/
 * ruangan. Keduanya wajib — undangan tanpa tempat tidak bisa didatangi.
 * Mengembalikan isi yang dirapikan (link dilengkapi `https://`).
 */
export function periksaTempat(
  jenis: JenisInterview,
  isi: string,
): { ok: true; lokasi: string } | { ok: false; sebab: string } {
  const t = isi.trim();
  if (jenis === 'ONLINE') {
    if (!t) return { ok: false, sebab: 'Link meeting wajib diisi untuk interview Online.' };
    const link = bacaTautan(t);
    if (!link) return { ok: false, sebab: 'Link meeting tidak terbaca. Tempel alamat lengkap, mis. https://meet.google.com/…' };
    return { ok: true, lokasi: link };
  }
  if (!t) return { ok: false, sebab: 'Lokasi wajib diisi untuk interview tatap muka.' };
  return { ok: true, lokasi: t };
}

/**
 * Konfirmasi massal (9j butir 11, jawaban benturan 11): "akan mengirim N surat,
 * sisa jatah M per jam". N > M DITOLAK dengan saran membagi pilihan.
 */
export function ringkasJatah(n: number, sisa: number): { boleh: boolean; teks: string } {
  const teks = `Akan mengirim ${n} surat, sisa jatah ${Math.max(0, sisa)} per jam.`;
  if (n > sisa) {
    return {
      boleh: false,
      teks: `${teks} Jatahnya tidak cukup. Bagi pilihannya (kirim sebagian dulu), atau pakai WhatsApp / "Simpan jadwalnya saja".`,
    };
  }
  return { boleh: true, teks };
}

/** Keterangan baris tab Interview dari saluran undangan terakhir (jawaban benturan 2). */
export function teksSaluran(saluran: string | null): string | null {
  if (saluran === 'EMAIL') return 'Undangan terkirim · Email';
  if (saluran === 'WHATSAPP') return 'Undangan dibuka · WhatsApp';
  if (saluran === 'LUAR') return 'Dikabari di luar aplikasi';
  return null;
}

/** "A", "A dan B", "A, B, dan C". */
function daftarNama(xs: readonly string[]): string {
  if (xs.length <= 2) return xs.join(' dan ');
  return `${xs.slice(0, -1).join(', ')}, dan ${xs[xs.length - 1]}`;
}

/**
 * Langkah kedua di kaki jendela Jadwalkan interview (3 Desember 2026, mockup
 * `mockup-fitur-berikutnya/RingkasanPenerima`): "Kirim sekarang?" + siapa yang
 * menerima, lalu "Surat yang sudah terkirim tidak bisa ditarik." + sisa jatah.
 * Jatah tidak cukup → kalimat merah LAMA (`ringkasJatah`), tombol mati — tidak berubah.
 * Hitungan surat tetap `jumlahSurat` jendela (tidak diubah).
 *
 * Jadwalkan ulang (putaran 3, 3 Desember 2026) memakai kalimat yang SAMA; yang
 * berbeda hanya nama suratnya (`surat: 'perubahan'` → "Email perubahan jadwal"),
 * karena yang berangkat memang surat "Perubahan jadwal interview", bukan undangan.
 */
export function kalimatKirimSekarang(a: {
  kandidat: readonly string[];
  saluran: 'EMAIL' | 'WHATSAPP' | 'LUAR';
  /** Kabar formulir untuk "Sudah dikabari di luar aplikasi". */
  formLewat: 'EMAIL' | 'WHATSAPP';
  penilai: readonly string[];
  jumlahSurat: number;
  sisa: number;
  /** Bawaan "undangan" (Jadwalkan interview); "perubahan" = Jadwalkan ulang. */
  surat?: 'undangan' | 'perubahan';
}): { boleh: true; tebal: string; baris1: string; baris2: string } | { boleh: false; teks: string } {
  const jatah = ringkasJatah(a.jumlahSurat, a.sisa);
  if (!jatah.boleh) return { boleh: false, teks: jatah.teks };
  const banyak = a.kandidat.length > 1;
  const siapa = banyak ? `${a.kandidat.length} kandidat` : (a.kandidat[0] ?? 'kandidat');
  const email = a.saluran === 'EMAIL' || (a.saluran === 'LUAR' && a.formLewat === 'EMAIL');
  const wa = a.saluran === 'WHATSAPP' || (a.saluran === 'LUAR' && a.formLewat === 'WHATSAPP');
  const surat =
    a.saluran === 'EMAIL' ? (a.surat === 'perubahan' ? 'Email perubahan jadwal' : 'Email undangan') : 'Email link formulir';
  const bagian: string[] = [];
  if (email) bagian.push(`${surat} ke ${siapa}`);
  if (a.penilai.length > 0) bagian.push(`undangan kalender ke ${daftarNama(a.penilai)}${banyak ? ` (${a.kandidat.length} per orang)` : ''}`);
  bagian.push('salinan HRD');
  let baris1 = bagian.join(' · ');
  baris1 = `${baris1.charAt(0).toUpperCase()}${baris1.slice(1)}.`;
  if (wa) baris1 += ` Pesan ${a.saluran === 'WHATSAPP' ? '' : 'link formulir '}untuk ${siapa} masuk antrean WhatsApp.`;
  const sisa = Math.max(0, a.sisa);
  return {
    boleh: true,
    tebal: 'Kirim sekarang?',
    baris1,
    baris2: `Surat yang sudah terkirim tidak bisa ditarik. ${banyak ? `Akan mengirim ${a.jumlahSurat} surat, sisa jatah ${sisa} per jam.` : `Sisa jatah ${sisa} per jam.`}`,
  };
}
