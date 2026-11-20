'use client';

import { useEffect, useState } from 'react';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';
import Penegasan from './Penegasan';
import { Bagian, Info, Kaki, Kepala, SebabMati, YangAkanTerjadi } from './PolaJendela';
import { LABEL_BAGIAN, kelompokBagian, sebutanIzin, type BagianHasil } from '@/lib/hasil-user';
import { PESAN_GAGAL_MEMUAT } from '@/lib/galat-klien';

/**
 * Mengirim hasil tes satu kandidat ke user departemen pengguna.
 *
 * **Panel di dalam jendela "Tinjau hasil", bukan jendelanya sendiri**
 * (4 September 2026, permintaan HRD — menggantikan tombol terpisah di baris
 * tabel yang membuka jendela kedua).
 *
 * Sebabnya bukan kerapian: mengirim hasil adalah hal yang diputuskan **sesudah
 * membacanya**. Tombol yang berdiri di baris tabel menuntut HRD memutuskan
 * sebelum membuka apa pun — atau membuka jendela tinjauan, menutupnya, lalu
 * mencari tombol yang lain. Di sini keduanya di satu layar: baca dulu, kirim
 * kalau memang layak dikirim.
 *
 * ## Satu tautan, dikirim berkali-kali
 *
 * Pengiriman kedua memakai **tautan yang sama**, bukan tautan baru. Halamannya
 * membaca hasil terkini, jadi begitu ujian tulisnya masuk, tautan yang sudah
 * dipegang user langsung memuat keduanya — psikotes dan ujian. Itulah yang
 * membuat aturan "kiriman kedua ikut memuat yang pertama" terpenuhi tanpa
 * dijahit tangan.
 *
 * Ikutannya: surat kedua berbunyi "ada hasil tambahan", bukan berpura-pura
 * kiriman pertama. Kalau tautannya diterbitkan baru tiap kali, user yang
 * membuka surat pertama menemukan halaman mati tepat saat ia hendak
 * membacanya.
 *
 * ## Penerimanya DIPILIH, tidak diketik
 *
 * Daftarnya dari lowongan kandidat itu (halaman Lowongan → Rincian). Alamat
 * yang diketik berulang kali cepat atau lambat salah ketik — dan yang berangkat
 * ke alamat yang salah di sini bukan undangan melainkan hasil psikometri
 * seseorang, yang tidak bisa ditarik kembali.
 */

type UserBaris = {
  id: string;
  nama: string;
  email: string;
  peran: string | null;
  /** Centang bawaan per bagian, dari "Terima hasil" di Rincian lowongan. */
  bawaan: BagianHasil[];
  /** Yang sekarang terbaca lewat tautannya; kosong kalau belum pernah terbit. */
  izin: BagianHasil[];
  keadaan: 'BELUM' | 'TERKIRIM_BELUM_DIBUKA' | 'DIBUKA' | 'KEDALUWARSA' | 'DICABUT';
  tautanAda: boolean;
  terakhirDikirim: string | null;
  berlakuSampai: string | null;
  /** Lembar Kandidat (Oktober 2026): pemegang tautan ini penilai interview. */
  penilai: boolean;
  /** Tautan berlaku selama proses kandidat berjalan, bukan sampai tanggal. */
  ikutProses: boolean;
  /** Kapan penilaiannya pertama kali dikirim; null = belum mengisi. */
  mengisiPada: string | null;
  dicabut: { pada: string; oleh: string | null } | null;
};

type Isi = {
  namaKandidat: string;
  lowongan: string | null;
  bagian: BagianHasil[];
  labelBagian: string[];
  hariBawaan: number;
  salinTautan: boolean;
  users: UserBaris[];
};

const LABEL_KEADAAN: Record<UserBaris['keadaan'], string> = {
  BELUM: 'Belum dikirim',
  TERKIRIM_BELUM_DIBUKA: 'Terkirim, belum dibuka',
  DIBUKA: 'Sudah dibuka',
  KEDALUWARSA: 'Kedaluwarsa',
  DICABUT: 'Dicabut',
};

/**
 * Warna keadaan. **"Terkirim, belum dibuka" ditandai amber**, bukan hijau —
 * itu pertanda paling awal bahwa suratnya tidak sampai atau alamatnya keliru,
 * dan warna hijau di situ membuatnya terbaca sebagai beres.
 */
const WARNA: Record<UserBaris['keadaan'], string> = {
  BELUM: 'bg-zinc-100 text-zinc-600',
  TERKIRIM_BELUM_DIBUKA: 'bg-amber-100 text-amber-800',
  DIBUKA: 'bg-brand-100 text-brand-800',
  KEDALUWARSA: 'bg-zinc-200 text-tinta-redup',
  DICABUT: 'bg-zinc-200 text-tinta-redup',
};

function tanggal(iso: string | null): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso));
}

export function PanelKirimUser({
  sessionId,
  namaKandidat,
  tutup,
}: {
  sessionId: string;
  /** Untuk kepala selagi daftar user dimuat. */
  namaKandidat: string;
  tutup: () => void;
}) {
  const [isi, setIsi] = useState<Isi | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pilih, setPilih] = useState<string[]>([]);
  /**
   * Bagian per user (Tahap H2). Terisi dari "Terima hasil" user itu dan masih
   * bisa diubah sebelum mengirim. Yang dicentang inilah yang tersimpan di
   * tautannya — halaman user hanya menampilkan bagian ini.
   */
  const [bagianUser, setBagianUser] = useState<Record<string, BagianHasil[]>>({});
  const [hari, setHari] = useState(30);
  const [busy, setBusy] = useState(false);
  const [kabar, setKabar] = useState<string[] | null>(null);
  /**
   * Penegasan terakhir (27 Oktober 2026, permintaan HRD): yang berangkat hasil
   * psikometri seseorang dan TIDAK bisa ditarik. Menyebut setiap penerima,
   * alamatnya, dan bagian yang terbaca olehnya — sama dengan versi massal.
   */
  const [tanya, setTanya] = useState(false);
  /**
   * "Cabut tautan" per orang (Lembar Kandidat). Penegasan inline dua langkah —
   * bukan `window.confirm`, yang tidak bisa menyebut akibatnya.
   */
  const [cabutFor, setCabutFor] = useState<string | null>(null);
  const [cabutSibuk, setCabutSibuk] = useState(false);
  const [muatKe, setMuatKe] = useState(0);
  /** "Salin tautan" (staging/preview): tampil apa adanya kalau peramban menolak menyalin. */
  const [tersalin, setTersalin] = useState<{ id: string; teks: string; tautan?: string } | null>(null);

  async function salin(u: UserBaris) {
    const res = await fetch(`/api/hrd/sessions/${sessionId}/salin-tautan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ positionUserId: u.id }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => ({}))) as { message?: string; tautan?: string } | undefined;
    if (!res?.ok || !json?.tautan) {
      setTersalin({ id: u.id, teks: json?.message ?? 'Link gagal diambil.' });
      return;
    }
    try {
      await navigator.clipboard.writeText(json.tautan);
      setTersalin({ id: u.id, teks: 'Link tersalin.' });
    } catch {
      setTersalin({ id: u.id, teks: 'Salin manual:', tautan: json.tautan });
    }
  }

  async function cabut(u: UserBaris) {
    setCabutSibuk(true);
    setError(null);
    const res = await fetch(`/api/hrd/sessions/${sessionId}/cabut-tautan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ positionUserId: u.id }),
    }).catch(() => null);
    const json = (await res?.json().catch(() => ({}))) as { message?: string } | undefined;
    setCabutSibuk(false);
    setCabutFor(null);
    if (!res?.ok) {
      setError(json?.message ?? 'Link belum dicabut. Coba lagi.');
      return;
    }
    setMuatKe((n) => n + 1);
  }

  /**
   * Isinya dibaca saat panelnya DIBUKA, bukan saat jendelanya dibuka.
   *
   * Sebagian besar peninjauan hasil tidak berujung pada pengiriman — daftar
   * user dan keadaan tautannya cuma dibutuhkan orang yang benar-benar mengirim.
   */
  useEffect(() => {
    let batal = false;
    void (async () => {
      void muatKe;
      const res = await fetch(`/api/hrd/sessions/${sessionId}/kirim-hasil`, { cache: 'no-store' });
      const json = (await res.json().catch(() => ({}))) as Partial<Isi> & { message?: string };
      if (batal) return;
      if (!res.ok) {
        setError(json.message ?? PESAN_GAGAL_MEMUAT);
        return;
      }
      const data = json as Isi;
      setIsi(data);
      setHari(data.hariBawaan);
      /**
       * Yang BELUM pernah dikirimi dicentang lebih dulu. Yang sudah tidak —
       * mengirim ulang boleh, tapi harus diminta: surat kedua yang tidak
       * disengaja membuat user mengira ada hasil baru padahal tidak ada.
       */
      //
      // Sejak Tahap H2 ditambah satu syarat: user itu menerima minimal satu
      // bagian yang tersedia. User yang hanya menerima tes teknis tidak
      // dicentang untuk kandidat yang baru punya hasil psikotes.
      setPilih(
        data.users.filter((u) => u.keadaan === 'BELUM' && u.bawaan.length > 0).map((u) => u.id),
      );
      // Uji manual 20 November 2026: user yang tautannya SUDAH terbit dicentang
      // menurut izin yang TERSIMPAN (`bagianIzin()`), bukan bawaan "Terima hasil"
      // — kalau tidak, membuka ulang jendela lalu menekan Kirim diam-diam
      // mengganti apa yang selama ini terbaca user itu. Tautan penilai yang
      // belum memuat izin hasil apa pun (izin kosong) dan tautan yang dicabut
      // tetap memakai bawaan: di sana belum ada pilihan HRD yang perlu dijaga.
      setBagianUser(
        Object.fromEntries(data.users.map((u) => [u.id, u.tautanAda && u.izin.length > 0 ? u.izin : u.bawaan])),
      );
    })();
    return () => {
      batal = true;
    };
  }, [sessionId, muatKe]);

  async function kirim() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/hrd/sessions/${sessionId}/kirim-hasil`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userIds: pilih,
        hari,
        bagian: Object.fromEntries(pilih.map((id) => [id, bagianUser[id] ?? []])),
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      message?: string;
      hasil?: { nama: string; email: string; terkirim: boolean; alasan: string | null }[];
      gagal?: string[];
    };
    setBusy(false);
    if (!res.ok) {
      setError(json.message ?? 'Pengiriman gagal. Buka lagi panel ini dan cek status tiap user sebelum mengirim ulang.');
      return;
    }
    /**
     * Hasil per orang disebut NAMANYA, bukan "3 terkirim". Yang gagal harus
     * bisa ditunjuk — kalau tidak, HRD menebak siapa yang perlu diulang.
     */
    setKabar([
      ...(json.hasil ?? []).map((h) =>
        h.terkirim
          ? `✓ ${h.nama}: terkirim ke ${h.email}`
          : `✗ ${h.nama}: gagal, ${h.alasan ?? 'sebabnya tidak diketahui'}`,
      ),
      ...(json.gagal ?? []).map((g) => `✗ ${g}`),
    ]);
    // T096 (18 November 2026): status tiap user dibaca ulang sesudah kirim —
    // tanpa itu baris yang barusan dikirim tetap "Belum dikirim" dan tercentang.
    setMuatKe((n) => n + 1);
  }

  const adaHasil = (isi?.labelBagian.length ?? 0) > 0;
  /**
   * T103 (18 November 2026): yang disebut "bisa dibaca" = bagian yang tersedia
   * DAN diizinkan untuk user yang dicentang. Tanpa itu panel menyebut
   * "Keputusan prescreening" walau izin prescreening tidak dicentang siapa pun.
   */
  const bagianTerbaca = (isi?.bagian ?? []).filter(
    (b) => pilih.length === 0 || pilih.some((id) => (bagianUser[id] ?? []).includes(b)),
  );
  // User tercentang tanpa satu bagian pun akan ditolak server — tombolnya
  // ditahan lebih dulu, beserta namanya.
  const tanpaBagian = (isi?.users ?? []).filter(
    (u) => pilih.includes(u.id) && (bagianUser[u.id] ?? []).length === 0,
  );

  // Satu centang per KELOMPOK (9i butir 8): "Hasil tes" = psikotes + tes teknis.
  function ubahBagian(userId: string, kelompok: readonly BagianHasil[]) {
    setBagianUser((m) => {
      const ada = m[userId] ?? [];
      const nyala = kelompok.some((b) => ada.includes(b));
      return {
        ...m,
        [userId]: nyala ? ada.filter((x) => !kelompok.includes(x)) : [...ada, ...kelompok.filter((b) => !ada.includes(b))],
      };
    });
  }

  const sub = isi ? [isi.namaKandidat, isi.lowongan].filter(Boolean).join(' · ') : namaKandidat;

  if (!isi) {
    return (
      <>
        <Kepala judul="Kirim hasil ke user" sub={sub} tutup={tutup} />
        <div className="px-7 py-5">
          {error ? (
            <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-meta text-rose-700">{error}</p>
          ) : (
            <p className="text-meta text-tinta-redup">Memuat daftar user…</p>
          )}
        </div>
      </>
    );
  }

  const kelompok = kelompokBagian(isi.bagian);
  const terpilih = isi.users.filter((u) => pilih.includes(u.id));
  // Sebab tombol utama mati, disebut di kaki (pola 6) — bukan abu kecil yang
  // terlewat. Urutannya dari yang paling mendasar; syaratnya sama persis
  // dengan `disabled` lama.
  const sebabMati = !adaHasil
    ? 'Belum ada hasil yang bisa dikirim.'
    : isi.users.length === 0
      ? 'Lowongan ini belum punya user.'
      : pilih.length === 0
        ? 'Centang minimal satu user.'
        : tanpaBagian.length > 0
          ? `Pilih bagian yang boleh dibaca ${tanpaBagian.map((u) => u.nama).join(', ')}.`
          : null;

  return (
    <>
      <Kepala judul="Kirim hasil ke user" sub={sub} tutup={tutup} />
      <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-7 py-6">
        <Bagian
          nomor={1}
          judul="Pilih user penerima"
          inti="Satu link per user. Kalau ada hasil baru, kirim lagi dari sini dengan link yang sama."
        >
          {isi.users.length === 0 ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-meta text-amber-900">
              Lowongan ini belum punya user. Tambahkan dulu di <strong>Pengaturan lowongan → Rincian</strong>.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {isi.users.map((u) => (
                <KartuUser
                  key={u.id}
                  u={u}
                  dicentang={pilih.includes(u.id)}
                  kelompok={kelompok}
                  bagian={bagianUser[u.id] ?? []}
                  salinTautan={isi.salinTautan}
                  tersalin={tersalin?.id === u.id ? tersalin : null}
                  menanyaCabut={cabutFor === u.id}
                  cabutSibuk={cabutSibuk}
                  onCentang={() =>
                    setPilih((p) => (p.includes(u.id) ? p.filter((x) => x !== u.id) : [...p, u.id]))
                  }
                  onBagian={(k) => ubahBagian(u.id, k)}
                  onSalin={() => void salin(u)}
                  onTanyaCabut={() => setCabutFor(u.id)}
                  onBatalCabut={() => setCabutFor(null)}
                  onCabut={() => void cabut(u)}
                />
              ))}
            </ul>
          )}
          {!adaHasil && <Info>Belum ada hasil yang bisa dikirim untuk kandidat ini.</Info>}
        </Bagian>

        <Bagian nomor={2} judul="Masa berlaku link">
          <label className="flex items-center gap-2 text-dasar text-tinta">
            <input
              type="number"
              min={1}
              max={90}
              value={hari}
              onChange={(e) => setHari(Math.max(1, Math.min(90, Number(e.target.value) || 1)))}
              className={`${KELAS_ISIAN} w-20`}
              aria-label="Masa berlaku link (hari)"
            />
            <span>hari sejak dikirim</span>
          </label>
          {isi.users.some((u) => u.ikutProses && !u.dicabut) && (
            <Info>
              Link penilai interview tidak memakai angka ini: link itu berlaku selama proses berjalan, sampai 3 hari
              sesudah kandidat keluar.
            </Info>
          )}
        </Bagian>

        {/* Apa yang akan terbaca user disebut SEBELUM tombolnya ditekan. Tanpa
            itu HRD tidak punya cara tahu apakah kiriman ini membawa sesuatu yang
            baru atau mengulang yang sama. */}
        <YangAkanTerjadi>
          {terpilih.length === 0 ? (
            <li className="text-tinta-redup">Belum ada user yang dicentang.</li>
          ) : (
            terpilih.map((u) => (
              <li key={u.id} className="break-words">
                <strong>{u.nama}</strong> <span className="break-all text-tinta-redup">‹{u.email}›</span> menerima
                email berisi link ke: {sebutanIzin(bagianUser[u.id] ?? []) || '—'}
                {u.izin.length > 0 && ' (izin link lamanya diganti centang ini)'}.
              </li>
            ))
          )}
          {bagianTerbaca.length > 0 && (
            <li className="text-tinta-redup">
              Yang terbaca lewat link: {bagianTerbaca.map((b) => LABEL_BAGIAN[b]).join(' · ')}.
            </li>
          )}
          {/* Muncul SEBELUM tombolnya ditekan, bukan sesudah. Yang dikirim data
              pribadi orang, dan keputusan itu harus diambil sadar. */}
          <li className="text-tinta-redup">Formulir data diri dan catatan HRD tidak pernah ikut.</li>
          {/* Surat hasil ke user tidak bertembusan (lihat kirimHasilKeUser di mailer.ts), jadi
              dikatakan terang supaya tidak dicari di kotak masuk HRD. */}
          <li className="text-tinta-redup">HRD tidak menerima salinan surat ini.</li>
        </YangAkanTerjadi>

        {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-meta text-rose-700">{error}</p>}

        {kabar && (
          <ul className="space-y-1 rounded-lg border border-zinc-200 bg-white p-3 text-meta">
            {kabar.map((k, i) => (
              <li key={i} className={k.startsWith('✓') ? 'text-brand-800' : 'text-rose-700'}>
                {k}
              </li>
            ))}
          </ul>
        )}
      </div>

      <Kaki>
        <SebabMati>{sebabMati}</SebabMati>
        <button type="button" onClick={tutup} className={kelasTombol('sekunder', 'sedang')}>
          Tutup
        </button>
        <button
          type="button"
          onClick={() => setTanya(true)}
          disabled={busy || sebabMati !== null}
          className={kelasTombol('utama', 'sedang')}
        >
          {busy ? 'Mengirim…' : `Kirim ke ${pilih.length} user`}
        </button>
      </Kaki>

      {tanya && (
        <Penegasan
          judul={`Kirim hasil ${isi.namaKandidat}?`}
          keterangan="Link hasil dikirim lewat email ke setiap user di bawah."
          labelLanjut={`Ya, kirim ke ${pilih.length} user`}
          sedang={busy}
          galat={error}
          onBatal={() => setTanya(false)}
          onLanjut={async () => {
            await kirim();
            setTanya(false);
          }}
        >
          <ul className="m-0 max-h-60 list-none overflow-y-auto rounded-[10px] border border-zinc-200 px-3 py-2.5">
            {terpilih.map((u) => (
              <li key={u.id} className="break-words py-0.5">
                <span className="font-semibold">{u.nama}</span>{' '}
                <span className="break-all text-tinta-redup">&lt;{u.email}&gt;</span>
                <span className="text-meta text-tinta-redup"> — {sebutanIzin(bagianUser[u.id] ?? [])}</span>
              </li>
            ))}
          </ul>
          <p className="m-0 rounded-[10px] border border-amber-200 bg-amber-50 px-3 py-2.5 text-amber-900">
            {/* T097: link penilai interview tidak memakai angka hari. */}
            {terpilih.some((u) => !u.ikutProses)
              ? `Siapa pun yang memegang link bisa membukanya tanpa login selama ${hari} hari.`
              : 'Siapa pun yang memegang link bisa membukanya tanpa login.'}{' '}
            {terpilih.some((u) => u.ikutProses) && 'Link penilai interview berlaku selama proses kandidat berjalan. '}
            Suratnya tidak bisa ditarik, tapi link bisa dicabut.
          </p>
        </Penegasan>
      )}
    </>
  );
}

/**
 * Satu user = satu kartu (pola tampilan 20 November 2026 — pemilik: "berantakan
 * sekali"). Dulu centang, izin bagian, Salin/Cabut, dan masa berlaku bertumpuk
 * dalam baris yang muncul-hilang; sekarang tiga baris tetap: siapa + keadaan,
 * bagian yang boleh dibaca, lalu keterangan abu kecil. Aksi sekunder berupa
 * tautan kecil di kanan supaya tidak bersaing dengan tombol kirim di kaki.
 */
function KartuUser({
  u,
  dicentang,
  kelompok,
  bagian,
  salinTautan,
  tersalin,
  menanyaCabut,
  cabutSibuk,
  onCentang,
  onBagian,
  onSalin,
  onTanyaCabut,
  onBatalCabut,
  onCabut,
}: {
  u: UserBaris;
  dicentang: boolean;
  kelompok: ReturnType<typeof kelompokBagian>;
  bagian: BagianHasil[];
  salinTautan: boolean;
  tersalin: { teks: string; tautan?: string } | null;
  menanyaCabut: boolean;
  cabutSibuk: boolean;
  onCentang: () => void;
  onBagian: (k: readonly BagianHasil[]) => void;
  onSalin: () => void;
  onTanyaCabut: () => void;
  onBatalCabut: () => void;
  onCabut: () => void;
}) {
  const bolehSalin = salinTautan && u.tautanAda;
  const bolehCabut = !u.dicabut && u.keadaan !== 'BELUM';
  // Hanya kalau centangnya berbeda dari izin link yang sudah terbit
  // (12 November 2026): kalau sama, tulisannya cuma mengulang centang.
  const izinBerubah = u.izin.length > 0 && [...u.izin].sort().join() !== [...bagian].sort().join();

  const keterangan: string[] = [];
  if (u.dicabut) {
    keterangan.push(`Link dicabut${u.dicabut.oleh ? ` oleh ${u.dicabut.oleh}` : ''}, ${tanggal(u.dicabut.pada)}.`);
  } else if (u.penilai) {
    keterangan.push(
      `Penilai interview · ${u.ikutProses ? 'link berlaku selama proses kandidat berjalan' : 'masa berlaku tetap'} · ${
        u.mengisiPada ? `mengisi ${tanggal(u.mengisiPada)}` : 'belum mengisi'
      }.`,
    );
  }
  if (!u.dicabut && !u.ikutProses && u.tautanAda && u.berlakuSampai) {
    keterangan.push(`Link berlaku sampai ${tanggal(u.berlakuSampai)}.`);
  }

  return (
    <li className={`rounded-xl border px-4 py-3 ${dicentang ? 'border-brand-600 bg-brand-25' : 'border-zinc-200 bg-white'}`}>
      {/* Baris 1: centang kirim, nama · jabatan, keadaan, aksi kecil. */}
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1.5">
        <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
          <input type="checkbox" checked={dicentang} onChange={onCentang} className="mt-0.5 h-4 w-4 shrink-0 accent-brand-600" />
          <span className="min-w-0">
            <span className="block text-dasar font-medium text-tinta">
              {u.nama}
              {u.peran && <span className="font-normal text-tinta-redup"> · {u.peran}</span>}
            </span>
            <span className="block break-all text-meta text-tinta-redup">{u.email}</span>
          </span>
        </label>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-label font-semibold ${WARNA[u.keadaan]}`}>
          {LABEL_KEADAAN[u.keadaan]}
          {u.terakhirDikirim && ` · ${tanggal(u.terakhirDikirim)}`}
        </span>
        {(bolehSalin || bolehCabut) && !menanyaCabut && (
          <span className="flex shrink-0 items-center gap-3 text-meta">
            {bolehSalin && (
              <button
                type="button"
                onClick={onSalin}
                title="Hanya di lingkungan uji."
                className="font-medium text-brand-700 hover:underline"
              >
                Salin link
              </button>
            )}
            {bolehCabut && (
              <button type="button" onClick={onTanyaCabut} className="font-medium text-rose-700 hover:underline">
                Cabut link
              </button>
            )}
          </span>
        )}
      </div>

      {/* Baris 2: bagian yang boleh dibaca — selalu tampil supaya sejajar antar
          kartu; mati selama user-nya tidak dicentang. */}
      {kelompok.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 pl-[26px]">
          <span className="text-meta text-tinta-redup">Boleh membaca:</span>
          {kelompok.map((k) => (
            <label
              key={k.kunci}
              className={`inline-flex items-center gap-1.5 text-meta ${dicentang ? 'cursor-pointer text-tinta' : 'text-zinc-400'}`}
            >
              <input
                type="checkbox"
                disabled={!dicentang}
                checked={k.bagian.some((b) => bagian.includes(b))}
                onChange={() => onBagian(k.bagian)}
                className="h-3.5 w-3.5 accent-brand-600"
              />
              {k.label}
            </label>
          ))}
          {dicentang && izinBerubah && <span className="text-meta text-tinta-redup">· sebelumnya: {sebutanIzin(u.izin)}</span>}
        </div>
      )}

      {/* Baris 3: keterangan abu kecil satu baris. */}
      {keterangan.length > 0 && <p className="mt-1.5 pl-[26px] text-meta text-tinta-redup">{keterangan.join(' ')}</p>}

      {tersalin && (
        <div className="mt-1.5 pl-[26px] text-meta text-tinta">
          {tersalin.teks}
          {tersalin.tautan && (
            <input readOnly value={tersalin.tautan} aria-label="Link hasil" className={`${KELAS_ISIAN} mt-1 w-full`} />
          )}
        </div>
      )}

      {menanyaCabut && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-meta text-tinta">
          <span className="min-w-0 flex-1">
            <strong>Cabut link {u.nama}?</strong> Halaman hasilnya tidak bisa dibuka lagi. Penilaian yang sudah diisi
            tetap tersimpan.
          </span>
          <button type="button" onClick={onBatalCabut} disabled={cabutSibuk} className={kelasTombol('sekunder', 'kecil')}>
            Batal
          </button>
          <button type="button" onClick={onCabut} disabled={cabutSibuk} className={kelasTombol('bahaya', 'kecil')}>
            {cabutSibuk ? 'Mencabut…' : 'Cabut'}
          </button>
        </div>
      )}
    </li>
  );
}
