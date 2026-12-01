import type { UserJadwal } from '@/lib/jadwal-bahan';

/**
 * Bahan jendela jadwal interview — bentuk respons `GET …/sessions/[id]/jadwal`
 * dan `GET …/lamaran/[id]/interview`. Dipindah dari `JadwalInterview.tsx`
 * (jendela lama, dibuang 9j Tahap 10) tanpa perubahan isi.
 */
export type JadwalSesi = {
  /** Lowongan sesi/lamaran (putaran 4) — tautan "Tambah penilai" ke Rinciannya. */
  positionId?: string | null;
  /** null = kandidat belum punya sesi; menyimpan membuat sesi tanpa tes. */
  sesiId: string | null;
  lamaranId: string | null;
  /** Tanggal lamaran masuk (ISO) — jam interview lampau tidak boleh sebelum tanggal ini (review HRD #2). */
  diterima?: string | null;
  nama: string;
  tujuan: string | null;
  posisi: string | null;
  bolehDijadwalkan: boolean;
  /** Sebab tidak boleh dijadwalkan, kalau bukan karena keputusan tes. */
  alasanTidakBoleh?: string | null;
  smtpSiap: boolean;
  templateEmailSiap: boolean;
  /** B7: penilai yang sudah mengisi penilaian. Hanya dari route sesi; route lamaran tidak mengirimnya. */
  jumlahPenilaian?: number;
  bisaKirimForm: boolean;
  /** Tautan form kandidat terakhir. `null` = belum pernah diterbitkan. */
  formSebelumnya: { status: 'MENUNGGU' | 'SETUJU' | 'TIDAK_BERSEDIA'; expiresAt: string } | null;
  users: UserJadwal[];
  tamuLain: string[];
  telepon: string | null;
  /** Nomor dari formulir kandidat — kotaknya dikunci. */
  teleponDariProfil: boolean;
  tersimpan: {
    mulai: string;
    mulaiTeks: string;
    menit: number;
    /** Online/Offline tersimpan (9j) — kosong = tidak tercatat. */
    jenis?: string | null;
    lokasi: string | null;
    pewawancara: string | null;
    catatan: string | null;
    tamu: string[];
    terkirimPada: string | null;
  } | null;
};
