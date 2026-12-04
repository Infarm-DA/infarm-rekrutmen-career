/**
 * Tebal & miring dalam teks pesan — penanda gaya WhatsApp (26 Oktober 2026).
 * MURNI: dipakai penyunting template (browser), pratinjau, dan HTML surat
 * (`surat-html.ts`). Satu pengurai, jadi yang tampil tebal di penyunting
 * adalah yang tebal di email dan di WhatsApp.
 *
 * ```
 * *tebal*      _miring_      *_tebal miring_*      **tebal** (bentuk lama surat)
 * ```
 *
 * Aturannya aturan WhatsApp, dan sama dengan `tebalkan()` lama di surat:
 *  - penanda MENEMPEL pada kata — `*kata*`, bukan `* kata *`;
 *  - pasangannya di BARIS YANG SAMA;
 *  - penanda tidak boleh didahului/diikuti huruf atau angka (`2*3*4`,
 *    `nama_file_baru` dibiarkan apa adanya);
 *  - ALAMAT TAUTAN dilewati utuh — garis bawah di dalam URL bukan miring.
 *
 * Yang menggantung (catatan kaki `*)`, `5 * 3`) dibiarkan apa adanya.
 * Batasan yang diterima: `*` atau `_` yang memang diketik sebagai huruf biasa
 * dan kebetulan berpasangan terbaca sebagai penanda — sama seperti WhatsApp.
 */

export type Ruas = { teks: string; tebal: boolean; miring: boolean };

const POLA_TAUTAN = /https?:\/\/[^\s<>"]+/g;

/** Tiga bentuk penanda. Lookbehind/lookahead menjaga batas kata. */
const PENANDA: { re: RegExp; tebal?: true; miring?: true }[] = [
  { re: /(?<!\*)\*\*(?=\S)([^*\n]*?\S)\*\*(?!\*)/g, tebal: true },
  { re: /(?<![\w*])\*(?=\S)([^*\n]*?\S)\*(?![\w*])/g, tebal: true },
  { re: /(?<![\w_])_(?=\S)([^_\n]*?\S)_(?![\w_])/g, miring: true },
];

function uraiPotongan(s: string, tebal: boolean, miring: boolean, keluar: Ruas[]): void {
  let pos = 0;
  while (pos < s.length) {
    let terdekat: { m: RegExpExecArray; p: (typeof PENANDA)[number] } | null = null;
    for (const p of PENANDA) {
      p.re.lastIndex = pos;
      const m = p.re.exec(s);
      if (m && (!terdekat || m.index < terdekat.m.index)) terdekat = { m, p };
    }
    if (!terdekat) break;
    if (terdekat.m.index > pos) keluar.push({ teks: s.slice(pos, terdekat.m.index), tebal, miring });
    uraiPotongan(terdekat.m[1], tebal || Boolean(terdekat.p.tebal), miring || Boolean(terdekat.p.miring), keluar);
    pos = terdekat.m.index + terdekat.m[0].length;
  }
  if (pos < s.length) keluar.push({ teks: s.slice(pos), tebal, miring });
}

/** Satu baris → ruas. Tautan jadi ruas polos tersendiri, tidak pernah diurai. */
export function uraiBaris(baris: string): Ruas[] {
  const keluar: Ruas[] = [];
  let akhir = 0;
  POLA_TAUTAN.lastIndex = 0;
  for (let m = POLA_TAUTAN.exec(baris); m; m = POLA_TAUTAN.exec(baris)) {
    uraiPotongan(baris.slice(akhir, m.index), false, false, keluar);
    keluar.push({ teks: m[0], tebal: false, miring: false });
    akhir = m.index + m[0].length;
  }
  uraiPotongan(baris.slice(akhir), false, false, keluar);
  return gabungRuas(keluar);
}

/** Seluruh teks → baris → ruas. */
export function uraiFormat(teks: string): Ruas[][] {
  return teks.replace(/\r\n/g, '\n').split('\n').map(uraiBaris);
}

/** Ruas bersebelahan yang gayanya sama digabung. */
export function gabungRuas(ruas: Ruas[]): Ruas[] {
  const hasil: Ruas[] = [];
  for (const r of ruas) {
    if (r.teks === '') continue;
    const akhir = hasil[hasil.length - 1];
    if (akhir && akhir.tebal === r.tebal && akhir.miring === r.miring) akhir.teks += r.teks;
    else hasil.push({ ...r });
  }
  return hasil;
}

/**
 * Batas tebal/miring yang jatuh DI TENGAH KATA digeser ke batas kata (uji Preview
 * pemilik nomor 20, 4 Desember 2026).
 *
 * Pemilik memilih "dijadwalkan ulang." lalu menekan B, dan yang tersimpan
 * `dijadwalka*n ulang.*`. Penanda yang menempel pada huruf di sisi luarnya tidak
 * sah menurut aturan WhatsApp (dan pengurai di atas), jadi bintangnya tampil MENTAH
 * di pratinjau, di email penilai, dan di WhatsApp — tanpa satu pun peringatan.
 * Pergeseran pilihan satu huruf tidak bisa direproduksi di Chromium, jadi yang
 * dijaga hasilnya: ruas bergaya yang berbatasan dengan huruf/angka ruas polos di
 * sebelahnya diperluas sampai seluruh kata itu ikut — penandanya selalu sah, dan
 * kata yang dipilih sebagian ditebalkan utuh (WhatsApp memang tidak bisa menebalkan
 * sebagian kata). Ruas tanpa gaya tidak diubah, jadi teks tanpa tebal/miring keluar
 * byte sama.
 */
function rapatKeKata(ruas: Ruas[]): Ruas[] {
  const r = ruas.map((x) => ({ ...x }));
  const bergaya = (x: Ruas | undefined) => Boolean(x && (x.tebal || x.miring));
  for (let i = 0; i < r.length; i++) {
    if (!bergaya(r[i])) continue;
    const kiri = r[i - 1];
    if (kiri && !bergaya(kiri) && /^\S/.test(r[i].teks) && /\w$/.test(kiri.teks)) {
      const m = /\w+$/.exec(kiri.teks)!;
      kiri.teks = kiri.teks.slice(0, m.index);
      r[i].teks = m[0] + r[i].teks;
    }
    const kanan = r[i + 1];
    if (kanan && !bergaya(kanan) && /\S$/.test(r[i].teks) && /^\w/.test(kanan.teks)) {
      const m = /^\w+/.exec(kanan.teks)!;
      kanan.teks = kanan.teks.slice(m[0].length);
      r[i].teks += m[0];
    }
  }
  return gabungRuas(r);
}

/**
 * Kebalikan `uraiFormat()` — dipakai penyunting saat menyimpan. Spasi di tepi
 * ruas bergaya dipindah ke LUAR penanda: `* kata*` tidak terbaca tebal di
 * WhatsApp maupun di sini.
 */
export function susunFormat(baris: Ruas[][]): string {
  return baris
    .map((ruas) =>
      rapatKeKata(gabungRuas(ruas))
        .map((r) => {
          if (!r.tebal && !r.miring) return r.teks;
          const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(r.teks)!;
          if (!m[2]) return r.teks;
          const buka = (r.tebal ? '*' : '') + (r.miring ? '_' : '');
          const tutup = (r.miring ? '_' : '') + (r.tebal ? '*' : '');
          return m[1] + buka + m[2] + tutup + m[3];
        })
        .join(''),
    )
    .join('\n');
}

const AMAN: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const lolos = (t: string) => t.replace(/[&<>"]/g, (c) => AMAN[c]);

/**
 * Satu baris TANPA tautan → HTML: teks diloloskan LEBIH DULU, lalu dibungkus
 * `<strong>`/`<em>`. Tidak ada HTML bebas dari pengguna yang pernah lolos.
 */
export function formatKeHtml(baris: string): string {
  const ruas: Ruas[] = [];
  uraiPotongan(baris, false, false, ruas);
  return gabungRuas(ruas)
    .map((r) => {
      let h = lolos(r.teks);
      if (r.miring) h = `<em>${h}</em>`;
      if (r.tebal) h = `<strong>${h}</strong>`;
      return h;
    })
    .join('');
}

/** Teks tanpa penanda gaya — untuk menghitung panjang atau mencari kata. */
export function tanpaFormat(teks: string): string {
  return uraiFormat(teks)
    .map((b) => b.map((r) => r.teks).join(''))
    .join('\n');
}
