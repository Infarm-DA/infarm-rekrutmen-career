/**
 * Mesin bunyi aba-aba "pindah" Kraepelin lewat Web Audio (10 November 2026).
 *
 * Sebelumnya aba-aba memakai satu elemen `<audio>` yang memutar `/suara/pindah.mp3`, lalu
 * jatuh ke pengucap peramban (`speechSynthesis`) kalau rekamannya dianggap gagal. Pada uji
 * HP Android 10 November 2026 suaranya berhenti di menit ke-4,5 dan tidak kembali, tanpa
 * tombol "Aktifkan suara aba-aba". Chrome Android memutar `<audio>` lewat pemutar media
 * sistem yang dilepas kalau lama menganggur lalu MENGUNDUH ULANG berkasnya; unduhan ulang
 * yang gagal (Preview terkunci proteksi Vercel, jaringan tersendat) menandai rekaman rusak,
 * dan pengucap cadangan di Android sering diam tanpa galat apa pun.
 *
 * Yang dipakai sekarang, dan alasannya:
 *
 *  - **Rekaman DITANAM di bundel** (`aba-pindah-data.ts`), didekode SEKALI jadi AudioBuffer.
 *    Tidak ada unduhan di tengah tes, tidak ada pemutar media sistem, tidak terpengaruh
 *    proteksi Preview atau jaringan.
 *  - **Konteks audio dibangunkan setiap kali kandidat menekan apa pun** (`siapkan()`), dan
 *    saat halaman kembali terlihat. Kandidat menekan tiap 1–3 detik, jadi konteks yang
 *    dijeda HP (notifikasi, telepon, audio direbut aplikasi lain) sudah hidup lagi sebelum
 *    aba-aba berikutnya. Kandidat tidak perlu menekan "Aktifkan suara".
 *  - **iPhone:** Web Audio ikut dibisukan sakelar senyap, sedangkan `<audio>` tidak. Karena
 *    itu sesi audio diminta berjenis `playback` (Safari 16.4+) — perilakunya disamakan.
 *  - `bunyikan()` mengembalikan `false` kalau tidak bisa berbunyi SEKARANG (konteks belum
 *    jalan / belum siap); pemanggil lalu memakai cadangan lama (`<audio>`, lalu pengucap).
 *    Tidak pernah dua bunyi untuk satu aba-aba.
 */
import { ABA_PINDAH_MP3_BASE64 } from './aba-pindah-data';

export type MesinAba = {
  /** Panggil di setiap penekanan kandidat: membuat/membangunkan konteks, mendekode sekali. */
  siapkan: () => void;
  /** true = berbunyi lewat Web Audio; false = pakai cadangan. */
  bunyikan: () => boolean;
  /** true kalau peramban punya Web Audio. */
  didukung: boolean;
  tutup: () => void;
};

type JendelaAudio = { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
type NavigatorSesiAudio = Navigator & { audioSession?: { type: string } };

function keArrayBuffer(base64: string): ArrayBuffer {
  const biner = atob(base64);
  const hasil = new Uint8Array(biner.length);
  for (let i = 0; i < biner.length; i++) hasil[i] = biner.charCodeAt(i);
  return hasil.buffer;
}

export function buatMesinAba(): MesinAba {
  const w = window as unknown as JendelaAudio;
  const Ctor = w.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) return { siapkan: () => undefined, bunyikan: () => false, didukung: false, tutup: () => undefined };

  let ctx: AudioContext | null = null;
  let buffer: AudioBuffer | null = null;
  let mendekode = false;
  let pembukaSudah = false;
  let sumber: AudioBufferSourceNode | null = null;

  const bangunkan = () => {
    if (!ctx || ctx.state === 'closed' || ctx.state === 'running') return;
    void ctx.resume().catch(() => undefined);
  };
  const saatTerlihat = () => {
    if (document.visibilityState === 'visible') bangunkan();
  };

  const siapkan = () => {
    try {
      let c = ctx;
      if (!c) {
        try {
          const nav = navigator as NavigatorSesiAudio;
          if (nav.audioSession) nav.audioSession.type = 'playback';
        } catch {
          // Peramban tanpa sesi audio: abaikan.
        }
        c = new Ctor();
        c.onstatechange = () => bangunkan();
        ctx = c;
        document.addEventListener('visibilitychange', saatTerlihat);
      }
      if (!buffer && !mendekode) {
        mendekode = true;
        const data = keArrayBuffer(ABA_PINDAH_MP3_BASE64);
        // Bentuk callback, bukan Promise: Safari lama hanya mengenal yang ini.
        c.decodeAudioData(
          data,
          (b) => {
            buffer = b;
            mendekode = false;
          },
          () => {
            mendekode = false;
          },
        );
      }
      // Pembuka izin: satu sampel senyap, sekali, di dalam penekanan kandidat (iPhone).
      if (!pembukaSudah) {
        pembukaSudah = true;
        const senyap = c.createBuffer(1, 1, 22050);
        const s = c.createBufferSource();
        s.buffer = senyap;
        s.connect(c.destination);
        s.start(0);
      }
      bangunkan();
    } catch {
      // Kegagalan apa pun = cadangan lama yang dipakai.
    }
  };

  const bunyikan = () => {
    try {
      if (!ctx || !buffer || ctx.state !== 'running') {
        bangunkan();
        return false;
      }
      // Aba-aba yang belum selesai dipotong — dua bunyi tidak boleh bertumpuk.
      try {
        sumber?.stop();
      } catch {
        // sudah berhenti
      }
      const s = ctx.createBufferSource();
      s.buffer = buffer;
      s.connect(ctx.destination);
      s.start(0);
      sumber = s;
      return true;
    } catch {
      return false;
    }
  };

  const tutup = () => {
    document.removeEventListener('visibilitychange', saatTerlihat);
    try {
      sumber?.stop();
    } catch {
      // sudah berhenti
    }
    void ctx?.close().catch(() => undefined);
    ctx = null;
  };

  return { siapkan, bunyikan, didukung: true, tutup };
}
