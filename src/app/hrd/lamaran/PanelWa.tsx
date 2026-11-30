// Pecahan dari LamaranList.tsx (30 November 2026) — isi dipindah apa adanya.
import Link from 'next/link';
import { sebutanPesan } from '../_ui/JendelaKerja';
import { bacaNomor, tautanWa } from '@/lib/whatsapp';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN, KELAS_LABEL, KELAS_TAUTAN } from '../_ui/Isian';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import type { HasilKirim, LamaranItem } from './tipe-lamaran';

/**
 * Menerbitkan tautan screening, lalu menyerahkannya ke WhatsApp milik HRD.
 *
 * **Aplikasi tidak mengirim apa pun dari sini.** Yang disiapkan hanya nomor dan
 * naskahnya; tombol terakhir membuka WhatsApp, dan yang menekan kirim manusia.
 * Cara resmi Meta berbayar per percakapan dan butuh verifikasi bisnis; gateway
 * tidak resmi dilarang Meta, dan nomor yang ketahuan diblokir permanen beserta
 * seluruh riwayat percakapan dengan kandidat.
 *
 * Yang tetap dihemat, dan itu sebagian besar kerepotannya: nomor tidak disalin
 * tangan, naskah tidak diketik ulang, dan tautan tidak mungkin tertukar antar
 * kandidat. Yang terakhir itu yang paling berbahaya sebelum tombol ini ada.
 */
/**
 * Keterangan di bawah kotak nomor WhatsApp di jendela "Tandai lolos CV".
 *
 * Memakai `bacaNomor()` — pemeriksa yang SAMA dengan tombol WhatsApp. Kalau
 * jendela ini memakai aturannya sendiri, keduanya pasti menyimpang suatu hari,
 * dan penyimpangannya muncul sebagai "sudah saya isi kok tombolnya mati" dari
 * orang yang tidak punya cara mengetahui bedanya.
 *
 * Nada penolakannya sengaja **abu, bukan merah**: menyimpan nomor yang bentuknya
 * aneh tidak merusak apa pun, dan yang benar-benar tertahan adalah tombol
 * WhatsApp nanti — di tempat yang bisa menerangkan sebabnya. Peringatan merah di
 * sini akan terbaca seolah tombol Simpan tidak akan bekerja.
 */
/**
 * Satu tombol pindah halaman.
 *
 * DUA bentuk, dan bedanya siapa yang mengerjakan:
 *
 *   tab kotak masuk → `<Link>`, karena barisnya harus diambil server. Bentuk
 *                     tautan membuat Next.js memuat halaman berikutnya lebih
 *                     dulu di latar begitu tetikus mendekat; `router.push()`
 *                     baru mulai memuat sesudah ditekan. (Pemuatan-dulu itu
 *                     mati di `npm run dev`.)
 *   tab lain        → tombol biasa. Barisnya sudah ada di browser, jadi memuat
 *                     ulang halaman cuma memperlambat tanpa menghemat apa pun.
 *
 * Yang MATI digambar sebagai `<span>`, bukan tautan yang tidak bisa ditekan:
 * tautan mati tetap bisa ditekan lewat papan ketik, dan yang menekannya
 * mendarat di halaman nol.
 */
/**
 * Tombol pindah halaman — SELALU berupa tautan (11 September 2026).
 *
 * Dulu bercabang: tautan di tab kotak masuk (halamannya di alamat), tombol di
 * tab lain (halamannya state browser). Sejak SELURUH tab mengambil barisnya
 * dari server, tidak ada lagi halaman yang berpindah tanpa alamat — jadi
 * cabangnya ikut dibuang.
 *
 * Bentuk tautan penting di sini: Next.js menyiapkan halaman berikutnya lebih
 * dulu begitu tetikus mendekat, sedangkan tombol baru mulai memuat sesudah
 * ditekan.
 *
 * `scroll={false}` supaya halaman tidak melompat ke atas tiap kali pindah —
 * yang sedang dibaca justru tabel di tengah layar.
 */
export function TombolHalaman({
  ke,
  mati,
  alamat,
  onMulai,
  children,
}: {
  ke: number;
  mati: boolean;
  alamat: string;
  /** Tabel pakem: baris kerangka selama halaman berikutnya dimuat. */
  onMulai?: () => void;
  children: React.ReactNode;
}) {
  const gaya = kelasTombol('sekunder', 'kecil');

  if (mati || ke < 1) {
    return (
      <span className={`${gaya} cursor-not-allowed opacity-40`} aria-disabled>
        {children}
      </span>
    );
  }

  return (
    <Link href={alamat} scroll={false} onClick={onMulai} className={gaya}>
      {children}
    </Link>
  );
}

export function PanelWa({
  it,
  hari,
  setHari,
  lewat,
  setLewat,
  hasil,
  naskah,
  setNaskah,
  sedang,
  tutup,
  minta,
  terbitkan,
  perpanjang,
  salin,
  versi,
}: {
  /** Versi WhatsApp template "Tes teknis" — null = tanpa versi tersimpan. */
  versi?: { daftar: { id: string; sebutan: string }[]; id: string | null; ganti: (id: string) => void } | null;
  it: LamaranItem;
  hari: number;
  setHari: (n: number) => void;
  /** Lewat mana tautannya dikirim setelah terbit. */
  lewat: 'EMAIL' | 'WA';
  setLewat: (v: 'EMAIL' | 'WA') => void;
  hasil: { id: string; link: string; berlakuSampai: string; email: HasilKirim | null } | null;
  naskah: string;
  setNaskah: (t: string) => void;
  sedang: boolean;
  tutup: () => void;
  /**
   * Penegasan sebelum tautannya dikirim lewat EMAIL.
   *
   * `null` berarti tidak perlu ditegaskan — itu jalur WhatsApp, tempat aplikasi
   * tidak mengirim apa pun. Dipisah dari `terbitkan` supaya panel ini tidak
   * perlu tahu apa-apa tentang bentuk jendelanya; ia cuma menyerahkan tindakan
   * yang ditunda.
   */
  minta: ((lanjut: () => void) => void) | null;
  terbitkan: () => void;
  /**
   * Memajukan masa berlaku tautan yang SUDAH ADA, tanpa menerbitkan yang baru.
   *
   * Dipisah dari `terbitkan` karena akibatnya berlawanan: menerbitkan ulang
   * MEMATIKAN tautan lama beserta isian yang sedang diketik kandidat, sedangkan
   * ini membiarkan tautan yang sudah dipegangnya tetap hidup.
   */
  /** Perpanjang link (9h) — membuka jendela Perpanjang link untuk tautan yang tersimpan. */
  perpanjang: () => void;
  salin: (teks: string) => void;
}) {
  const nomor = bacaNomor(it.phone);

  // Tautan yang ditangani panel ini SELALU ujian — lihat catatan pada tombol
  // pemanggilnya. Dibaca dari bidangnya sendiri, bukan dari `screening`, supaya
  // yang dibuka kembali tidak pernah tertukar dengan form kandidat.
  const lama = it.ujian;
  const kedaluwarsa =
    lama !== null && lama.status === 'MENUNGGU' && new Date(lama.expiresAt).getTime() <= Date.now();

  return (
    <div className="mt-3 rounded-xl border border-brand-300 bg-brand-50/60 p-4">
      {/* Panel ini TIDAK lagi dihalangi ketiadaan naskah (28 Agustus 2026).
          Sebelumnya seluruh isinya diganti peringatan "belum ada naskah
          perjanjian yang terbit", jadi tautan screening tidak bisa dikirim sama
          sekali sampai ada naskah — padahal sebagian lowongan memang tidak
          memakai naskah, dan formnya tetap harus sampai ke orangnya. */}
      {!hasil ? (
        <>
          <p className="text-isi text-zinc-700">
            Link ini membuka <strong>ujian tulis</strong> untuk orang ini. Soalnya diambil dari{' '}
            <strong>lowongan yang dilamar</strong>, jadi pelamar lowongan berbeda menerima soal
            berbeda.
          </p>

          {/* Keadaan nomornya ditunjukkan SEBELUM tautan diterbitkan. Kalau
              nomornya tidak terbaca, HRD perlu tahu sekarang — bukan setelah
              tautannya jadi dan ternyata tidak ada tempat mengirimnya. */}
          <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-3 text-isi">
            <span className="text-meta font-medium text-tinta-redup">Nomor WhatsApp</span>
            {nomor.ok ? (
              <p className="font-medium text-tinta">
                {nomor.tampil}
                <span className="ml-2 text-meta font-normal text-tinta-redup">
                  (tercatat: {it.phone})
                </span>
              </p>
            ) : (
              <>
                <p className="font-medium text-amber-800">{nomor.alasan}</p>
                <p className="mt-1 text-meta text-zinc-600">
                  Link tetap bisa dibuat, lalu salin dan kirim sendiri.
                </p>
              </>
            )}
          </div>

          {lama && (
            <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-isi text-amber-900">
              Pelamar ini <strong>sudah pernah</strong> dikirimi link ujian. Membuat link baru{' '}
              <strong>mematikan link lama</strong>, dan isian yang sedang dia ketik hilang.
            </p>
          )}

          {/**
           * BUKA KEMBALI — memajukan tanggalnya tanpa tautan baru
           * (29 Agustus 2026).
           *
           * Ditawarkan di atas tombol Terbitkan, bukan di bawahnya, karena
           * inilah yang benar hampir setiap kali tautannya cuma kedaluwarsa:
           * kandidat sudah memegang tautannya, dan menerbitkan yang baru
           * memaksanya mencari pesan yang mana yang berlaku sekarang.
           *
           * Tanggalnya MUTLAK, bukan "+N hari" — sama seperti membuka kembali
           * sesi tes. HRD menjanjikan tanggal kepada orangnya; "tambah 7 hari"
           * menuntut dia menghitung sendiri dari batas lama yang tidak sedang
           * dilihatnya.
           */}
          {kedaluwarsa && (
            <div className="mt-3 rounded-xl border border-zinc-200 bg-white p-3">
              <p className="text-isi font-semibold text-tinta">
                Link lamanya cuma kedaluwarsa, bisa diperpanjang
              </p>
              <p className="mt-1 text-meta text-tinta-redup">
                Link yang dipegang kandidat tetap berlaku dengan tenggat baru, tanpa pesan baru.
              </p>
              <button onClick={perpanjang} disabled={sedang} className={`mt-2 ${kelasTombol('utama', 'sedang')}`}>
                Perpanjang link
              </button>
              <p className="mt-2 text-meta text-tinta-redup">
                Buat link baru hanya kalau soal ujiannya berubah.
              </p>
            </div>
          )}

          {/**
           * PILIHAN SALURAN (29 Agustus 2026).
           *
           * Sebelumnya panel ini selalu berakhir di WhatsApp. Sekarang
           * ditanyakan lebih dulu, dan yang ditukar tetap disebutkan — email
           * tercatat (gagal kirim masuk "Surat belum terkirim"), WhatsApp
           * tidak tercatat sama sekali karena yang menekan kirim orang.
           */}
          <fieldset className="mt-3 rounded-xl border border-zinc-200 bg-white p-3">
            <legend className="px-1 text-meta font-semibold text-zinc-700">Kirim lewat</legend>

            <label className="flex cursor-pointer items-start gap-2 text-isi">
              <input
                type="radio"
                name={`tautan-lewat-${it.id}`}
                checked={lewat === 'WA'}
                onChange={() => setLewat('WA')}
                className="mt-1 h-4 w-4 accent-brand-600"
              />
              <span>
                <strong>WhatsApp</strong> — naskahnya disiapkan, Anda yang menekan kirim.
                <span className="mt-0.5 block text-meta text-tinta-redup">
                  Tidak tercatat: aplikasi tidak pernah tahu pesannya sampai atau tidak.
                </span>
              </span>
            </label>

            <label
              className={`mt-2 flex items-start gap-2 text-isi ${
                it.applicantEmail ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
              }`}
            >
              <input
                type="radio"
                name={`tautan-lewat-${it.id}`}
                checked={lewat === 'EMAIL'}
                disabled={!it.applicantEmail}
                onChange={() => setLewat('EMAIL')}
                className="mt-1 h-4 w-4 accent-brand-600"
              />
              <span>
                <strong>Email</strong> — dikirim aplikasi sekarang juga ke {it.applicantEmail}.
                <span className="mt-0.5 block text-meta text-tinta-redup">
                  Tercatat: yang gagal masuk ke daftar “Surat belum terkirim” dan bisa dikirim
                  ulang dari sana.
                </span>
              </span>
            </label>
          </fieldset>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {/* Angka bebas, BUKAN daftar 3/7/14/30 lagi (29 Agustus 2026).
                Batas bawahnya 1 hari — HRD memang meminta tenggat sehari untuk
                ujian yang harus dikerjakan hari itu juga, dan daftar tetap
                memaksanya memilih tiga. Batas atas 90 tetap, sama dengan yang
                dijaga server. */}
            <label className="flex items-center gap-2 text-isi text-zinc-700">
              Berlaku
              <input
                type="number"
                min={1}
                max={90}
                value={hari}
                onChange={(e) => setHari(Number(e.target.value))}
                aria-label="Masa berlaku link, dalam hari"
                className={`${KELAS_ISIAN} w-20`}
              />
              hari
            </label>
            <button
              onClick={() => (minta ? minta(terbitkan) : terbitkan())}
              disabled={sedang}
              className={kelasTombol('utama', 'sedang')}
            >
              {sedang ? 'Membuat…' : 'Buat link'}
            </button>
            <button
              onClick={tutup}
              className={kelasTombol('sekunder', 'sedang')}
            >
              Batal
            </button>
          </div>
        </>
      ) : (
        <>
          {/* Kabar pengirimannya menyebut apa yang BENAR-BENAR terjadi, dan
              ketiga keadaannya berbeda arti — terkirim, gagal, dan "memang
              tidak dikirim aplikasi". Menyatukan yang ketiga dengan yang
              pertama membuat HRD mengira tautannya sudah berangkat. */}
          {hasil.email ? (
            hasil.email.terkirim ? (
              <p className="rounded-xl border border-brand-300 bg-white p-3 text-isi text-brand-800">
                Link dibuat dan <strong>sudah dikirim lewat email</strong> ke{' '}
                {it.applicantEmail}. Berlaku sampai {hasil.berlakuSampai}.
              </p>
            ) : (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-isi text-amber-900">
                Link dibuat, tapi <strong>emailnya tidak terkirim</strong>:{' '}
                {hasil.email.alasan} Salin tautannya di bawah lalu kirim sendiri, atau kirim ulang
                dari{' '}
                <Link href="/hrd/surat" className={KELAS_TAUTAN}>
                  Surat belum terkirim
                </Link>
                .
              </p>
            )
          ) : (
            <p className="text-isi font-medium text-brand-800">
              Link sudah dibuat, berlaku sampai {hasil.berlakuSampai}. Belum ada yang
              dikirim. Langkah terakhir ada di WhatsApp Anda.
            </p>
          )}

          {/* Versi WhatsApp template "Tes teknis" (27 Oktober 2026): dipilih
              acak, boleh diganti — mengganti versi menimpa suntingan di kotak. */}
          {versi && versi.daftar.length > 1 && (
            <label className="mt-3 flex flex-wrap items-center gap-2 text-meta text-tinta-redup">
              Pesan (dipilih acak)
              <Pilihan
                value={versi.id ?? ''}
                onChange={(e) => versi.ganti(e.target.value)}
                className={`${KELAS_ISIAN} py-1`}
                aria-label="Pesan WhatsApp"
              >
                {/* UX7: "Pesan 1 / Pesan 2" — hanya tampilan; tidak dikirim ke server. */}
                {versi.daftar.map((v, i) => (
                  <option key={v.id} value={v.id}>
                    {sebutanPesan(v.sebutan, i)}
                  </option>
                ))}
              </Pilihan>
            </label>
          )}

          <label className={`mt-3 block ${KELAS_LABEL}`}>
            Naskah pesan (boleh disunting)
          </label>
          <textarea
            value={naskah}
            onChange={(e) => setNaskah(e.target.value)}
            rows={10}
            className={`${KELAS_ISIAN} mt-1 w-full`}
          />

          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={hasil.link}
              onFocus={(e) => e.currentTarget.select()}
              className={`${KELAS_ISIAN} w-full font-mono text-meta`}
            />
            <button
              onClick={() => salin(hasil.link)}
              className={kelasTombol('sekunder', 'sedang', 'shrink-0')}
            >
              Salin link
            </button>
          </div>
          <p className="mt-1 text-meta text-tinta-redup">
            Link ini <strong>tidak ditampilkan lagi</strong> setelah panel ditutup. Kalau hilang,
            buat link baru.
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {nomor.ok ? (
              // Tautan sungguhan, bukan window.open: pemblokir jendela sembulan
              // menghentikan yang kedua tanpa pemberitahuan, dan yang tampak
              // rusak adalah tombolnya.
              <a
                href={tautanWa(nomor.e164, naskah)}
                target="_blank"
                rel="noreferrer noopener"
                className={kelasTombol('utama', 'sedang')}
              >
                Buka WhatsApp ke {nomor.tampil} ↗
              </a>
            ) : (
              // Petunjuknya menyebut jalur yang BENAR-BENAR ADA (27 Agu 2026).
              // Sebelumnya berbunyi "salin tautan lalu kirim lewat email", yang
              // sudah keliru sejak pengiriman lewat email masuk 22 Agustus:
              // menyuruh menyalin tangan berarti menyuruh mengerjakan sendiri
              // hal yang sudah bisa dikerjakan aplikasi — dan yang dikirim
              // tangan tidak tercatat di "Surat belum terkirim" kalau gagal.
              <p className="text-meta text-tinta-redup">
                Nomor ini tidak bisa dipakai untuk WhatsApp ({nomor.alasan}). Kirim lewat email
                dengan <strong>“Kirim link psikotes…”</strong> di bilah massal.
              </p>
            )}
            <button
              onClick={() => salin(naskah)}
              className={kelasTombol('sekunder', 'sedang')}
            >
              Salin naskah
            </button>
            <button
              onClick={tutup}
              className={kelasTombol('sekunder', 'sedang')}
            >
              Tutup
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Peringatan tetap pada setiap jendela pengiriman massal (29 Agustus 2026).
 *
 * **Ditulis terang-terangan, bukan dihilangkan diam-diam.** Yang membaca layar
 * ini baru saja memakai tombol WhatsApp per orang di tab yang sama, jadi
 * pertanyaan "kenapa di sini tidak ada pilihan WhatsApp" pasti muncul — dan
 * layar yang tidak menjawabnya membuat orang mengira fiturnya rusak, lalu
 * mencari-carinya.
 *
 * Sebabnya bukan kemalasan: aplikasi ini tidak pernah mengirim WhatsApp
 * sendiri. Tombol kirim terakhirnya ditekan manusia, jadi "massal" di sana cuma
 * berarti membuka puluhan jendela WhatsApp sekaligus — dan itu cara paling
 * mudah mengirim tautan ke orang yang salah.
 *
 * Satu komponen, dipakai semua jendela massal: kalimat yang ditulis ulang di
 * tiap jendela suatu hari ada satu yang berbeda, dan yang berbeda di sini
 * adalah keterangan tentang hal yang tidak tercatat di mana pun.
 */
export function PeringatanMassalWa() {
  return (
    <p className="text-meta text-tinta-redup">
      <strong>Pengiriman massal hanya lewat email.</strong> Untuk WhatsApp, kirim dari baris
      masing-masing.
    </p>
  );
}

/**
 * Satu keterangan di jendela rincian: label kecil di atas, isi di bawahnya.
 *
 * Label tetap ditulis walau memakan tempat. Tanpa label, dua tanggal atau dua
 * nama yang berdampingan tidak bisa dibedakan artinya — pembaca harus menebak
 * mana "diterima" dan mana "ditinjau".
 *
 * Isinya **tidak dipotong** (`break-words`, bukan `truncate`), berbeda dari
 * bentuk lamanya yang menempel di bawah baris tabel. Di sana pemotongan memang
 * perlu supaya lebar kolom tidak berubah tiap baris; di dalam jendela tidak ada
 * yang bergeser, dan subjek email yang terpotong justru menghilangkan
 * satu-satunya tempat posisi yang dilamar bisa dibaca.
 */
export function Baris({
  label,
  penuh = false,
  children,
}: {
  label: string;
  /** Melebar ke seluruh kisi — untuk isi panjang seperti subjek email. */
  penuh?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex min-w-0 flex-col ${penuh ? 'sm:col-span-2' : ''}`}>
      <dt className="text-meta font-medium text-tinta-redup">{label}</dt>
      <dd className="break-words text-zinc-700">{children}</dd>
    </div>
  );
}
