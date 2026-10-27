/**
 * Aturan "Gabungkan lowongan" (22 Oktober 2026, temuan audit 1 / N3).
 *
 * MURNI — tanpa database, tanpa env — supaya pratinjau di layar, route, dan
 * `gabungPosisi()` membaca satu aturan yang sama, dan `npm run cek:lowongan`
 * bisa mengujinya.
 *
 * Sebelum ini menggabung hanya memindahkan lamaran & sesi lalu menghapus
 * lowongan asal. Tiga hal ikut hilang tanpa satu pun kabar:
 *
 *   - user peminta asal — `PositionUser` ber-`onDelete: Cascade`; dan kalau
 *     ada yang pernah dikirimi hasil, penghapusannya justru GAGAL dengan galat
 *     mentah, karena `ResultLink` merujuknya dengan `Restrict`;
 *   - baris prescreening — `ScreeningSubmission.positionId` `SetNull`;
 *   - template prescreening WhatsApp asal — `TemplateKiriman` `Cascade`.
 */

export type UserGabung = {
  id: string;
  nama: string;
  email: string;
  isActive: boolean;
  ikutInterview: boolean;
  terimaPrescreening: boolean;
  terimaPsikotes: boolean;
  terimaUjian: boolean;
};

/** Bendera yang digabung dengan OR — yang paling luas menang. */
export type BenderaUser = Pick<
  UserGabung,
  'isActive' | 'ikutInterview' | 'terimaPrescreening' | 'terimaPsikotes' | 'terimaUjian'
>;

export type LangkahUser =
  | { jenis: 'PINDAH'; asal: UserGabung }
  | { jenis: 'GABUNG'; asal: UserGabung; tujuan: UserGabung; bendera: BenderaUser };

/**
 * Pencocokan alamat: huruf kecil + tanpa spasi di ujung. `@@unique([positionId,
 * email])` membandingkan apa adanya, jadi "Budi@infarm" dan "budi@infarm" bisa
 * berdampingan di dua lowongan — keduanya tetap orang yang sama, dan dua baris
 * untuk satu orang di satu lowongan berarti dua tautan, salah satunya lupa
 * dibuka.
 */
export function kunciEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Nasib tiap user peminta lowongan asal.
 *
 * Alamat yang belum ada di tujuan: barisnya DIPINDAH (id tetap, jadi tautan
 * hasilnya ikut tanpa disentuh). Alamat yang sudah ada: digabung ke baris
 * tujuan — nama & jabatan tujuan dipertahankan, bendera "ikut interview",
 * "terima …", dan aktif diambil yang paling luas. Paling luas, bukan paling
 * sempit: yang sempit diam-diam mencabut izin yang sudah diberikan HRD di
 * salah satu lowongan, dan tidak ada layar yang menyebutkannya.
 */
export function rencanaGabungUser(asal: UserGabung[], tujuan: UserGabung[]): LangkahUser[] {
  const peta = new Map(tujuan.map((u) => [kunciEmail(u.email), u]));
  return asal.map((a) => {
    const t = peta.get(kunciEmail(a.email));
    if (!t) return { jenis: 'PINDAH', asal: a };
    return {
      jenis: 'GABUNG',
      asal: a,
      tujuan: t,
      bendera: {
        isActive: a.isActive || t.isActive,
        ikutInterview: a.ikutInterview || t.ikutInterview,
        terimaPrescreening: a.terimaPrescreening || t.terimaPrescreening,
        terimaPsikotes: a.terimaPsikotes || t.terimaPsikotes,
        terimaUjian: a.terimaUjian || t.terimaUjian,
      },
    };
  });
}

export type TautanGabung = { positionUserId: string; testSessionId: string; kandidat: string };

/**
 * Satu-satunya keadaan yang TIDAK bisa dipindah dengan aman: user asal dan
 * user tujuan yang digabung sama-sama punya tautan hasil untuk SESI YANG SAMA
 * (`@@unique([testSessionId, positionUserId])`). Satu tautan harus dibuang, dan
 * keduanya mungkin sudah dibuka orangnya — memilih sendiri berarti mematikan
 * tautan yang sedang dipakai. Karena itu penggabungannya DITOLAK, dan
 * pesannya menyebut kandidat & user-nya.
 */
export function bentrokTautan(langkah: LangkahUser[], tautan: TautanGabung[]): string[] {
  const sesiPerUser = new Map<string, Map<string, string>>();
  for (const t of tautan) {
    const m = sesiPerUser.get(t.positionUserId) ?? new Map<string, string>();
    m.set(t.testSessionId, t.kandidat);
    sesiPerUser.set(t.positionUserId, m);
  }
  const bentrok: string[] = [];
  for (const l of langkah) {
    if (l.jenis !== 'GABUNG') continue;
    const a = sesiPerUser.get(l.asal.id);
    const b = sesiPerUser.get(l.tujuan.id);
    if (!a || !b) continue;
    for (const [sesi, kandidat] of a) {
      if (b.has(sesi)) bentrok.push(`${kandidat} — ${l.tujuan.nama} <${l.tujuan.email}>`);
    }
  }
  return bentrok;
}

export function pesanBentrok(bentrok: string[]): string {
  return (
    'Tidak bisa digabung: user peminta yang sama sudah dikirimi tautan hasil kandidat yang sama dari KEDUA lowongan — ' +
    `${bentrok.join('; ')}. Salah satu tautan harus dicabut lebih dulu, dan itu keputusan orang, bukan program. ` +
    'Nonaktifkan user tersebut di salah satu lowongan, lalu gabungkan lagi.'
  );
}

export type TemplateGabung = { id: string; jenis: string; saluran: string };

export type LangkahTemplate =
  | { jenis: 'PINDAH'; asal: TemplateGabung }
  | { jenis: 'BUANG'; asal: TemplateGabung };

/**
 * Template per lowongan asal. Tujuan belum punya template jenis × saluran itu
 * → template asal dipindah. Sudah punya → template TUJUAN yang dipakai, asal
 * dibuang (keputusan HRD 22 Oktober 2026) — SEMUA versinya, karena aturannya per
 * baris (versi WhatsApp, 27 Oktober 2026) — dan pratinjau menyebutnya sebelum
 * tombolnya ditekan.
 */
export function rencanaTemplate(asal: TemplateGabung[], tujuan: TemplateGabung[]): LangkahTemplate[] {
  const ada = new Set(tujuan.map((t) => `${t.jenis}|${t.saluran}`));
  return asal.map((a) => (ada.has(`${a.jenis}|${a.saluran}`) ? { jenis: 'BUANG', asal: a } : { jenis: 'PINDAH', asal: a }));
}
