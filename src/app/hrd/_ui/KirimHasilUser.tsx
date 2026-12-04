'use client';

import { useEffect, useState } from 'react';
import { PenegasanKuat, TanyaKaki } from './PenegasanTingkat';
import { tingkatKirimHasil } from '@/lib/penegasan';
import {
  Bagian,
  DaftarBagian,
  Info,
  Kaki,
  Kepala,
  KELAS_CENTANG_JENDELA,
  KELAS_ISIAN_JENDELA,
  KELAS_TAUTAN_JENDELA,
  SebabMati,
  YangAkanTerjadi,
  tombolJendela,
  tombolJendelaKecil,
} from './PolaJendela';
import { BulatanInisial, PilihMasaBerlaku, TanpaUser, tanggalPendek, tautanLowongan } from './KirimHasilBersama';
import { LABEL_BAGIAN, kelompokBagian, sebutanIzin, type BagianHasil } from '@/lib/hasil-user';
import { PESAN_GAGAL_MEMUAT } from '@/lib/galat-klien';
import { fetchAtauGagal } from '@/lib/fetch-aman';
import { useBatasWaktu } from './BatasWaktuKonteks';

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
  positionId?: string | null;
  users: UserBaris[];
};

/**
 * Lencana keadaan di kanan kartu (mockup J01): yang dibaca HRD adalah "link
 * ini masih hidup sampai kapan", bukan nama keadaannya. **"Terkirim, belum
 * dibuka" tetap amber**, bukan hijau — itu pertanda paling awal bahwa suratnya
 * tidak sampai atau alamatnya keliru, dan hijau di situ terbaca sebagai beres.
 * "Belum pernah dikirimi" teks polos tanpa latar: tidak ada yang perlu dicermati.
 */
function lencana(u: UserBaris): { teks: string; kelas: string; judul?: string } {
  const sampai = u.ikutProses ? 'selama proses' : u.berlakuSampai ? `s.d. ${tanggalPendek(u.berlakuSampai)}` : '';
  switch (u.keadaan) {
    case 'BELUM':
      return { teks: 'Belum pernah dikirimi', kelas: 'text-jendela-abu' };
    case 'TERKIRIM_BELUM_DIBUKA':
      return {
        teks: `Terkirim${u.terakhirDikirim ? ` ${tanggalPendek(u.terakhirDikirim)}` : ''}, belum dibuka`,
        kelas: 'rounded-full bg-jendela-amber-muda px-2.5 py-[3px] font-medium text-jendela-amber-tua',
        judul: sampai ? `Link aktif ${sampai}` : undefined,
      };
    case 'DIBUKA':
      return {
        teks: sampai ? `Link aktif ${sampai}` : 'Sudah dibuka',
        kelas: 'rounded-full bg-jendela-hijau-muda px-2.5 py-[3px] font-medium text-jendela-hijau',
        judul: u.terakhirDikirim ? `Terakhir dikirim ${tanggal(u.terakhirDikirim)}, sudah dibuka` : undefined,
      };
    case 'KEDALUWARSA':
      return {
        teks: `Link kedaluwarsa${u.berlakuSampai ? ` ${tanggalPendek(u.berlakuSampai)}` : ''}`,
        kelas: 'rounded-full bg-jendela-inisial px-2.5 py-[3px] text-jendela-abu',
      };
    case 'DICABUT':
      return {
        teks: `Link dicabut${u.dicabut ? ` ${tanggalPendek(u.dicabut.pada)}` : ''}`,
        kelas: 'rounded-full bg-jendela-inisial px-2.5 py-[3px] text-jendela-abu',
        judul: u.dicabut?.oleh ? `Dicabut oleh ${u.dicabut.oleh}` : undefined,
      };
  }
}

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
  const batasWaktu = useBatasWaktu();
  const [hari, setHari] = useState(batasWaktu.tautanUser);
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
      const res = await fetchAtauGagal(`/api/hrd/sessions/${sessionId}/kirim-hasil`, { cache: 'no-store' });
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
    const res = await fetchAtauGagal(`/api/hrd/sessions/${sessionId}/kirim-hasil`, {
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
            <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-meta text-jendela-merah">{error}</p>
          ) : (
            <p className="text-meta text-jendela-abu">Memuat daftar user…</p>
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
      <div className="min-h-0 flex-1 overflow-y-auto px-7 py-5">
        <DaftarBagian>
        <Bagian
          nomor={1}
          judul="Pilih user dan yang boleh dibaca"
          inti="Satu link per user. Hasil baru dikirim lagi dengan link yang sama."
        >
          {isi.users.length === 0 ? (
            <TanpaUser positionId={isi.positionId} />
          ) : (
            <>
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
            {/* Tab baru: jendela ini dan hasil yang sedang dibaca tidak hilang. */}
            <a
              href={tautanLowongan(isi.positionId)}
              target="_blank"
              rel="noopener"
              className={`mt-3 inline-block ${KELAS_TAUTAN_JENDELA}`}
            >
              + Tambah user di Pengaturan lowongan ↗
            </a>
            </>
          )}
          {!adaHasil && <Info>Belum ada hasil yang bisa dikirim untuk kandidat ini.</Info>}
        </Bagian>

        {/* Bagian 2 & "Yang akan terjadi" hanya berarti kalau ada user yang bisa
            dipilih — tanpa user keduanya cuma derau di bawah kotak kosong. */}
        {isi.users.length > 0 && (
          <Bagian nomor={2} judul="Link baru berlaku" kanan={<PilihMasaBerlaku hari={hari} ubah={setHari} />}>
            <Info className="m-0">Berlaku juga untuk link lama yang dikirim ulang.</Info>
            {isi.users.some((u) => u.ikutProses && !u.dicabut) && (
              <Info>
                Link penilai interview tidak memakai angka ini: link itu berlaku selama proses berjalan, sampai{' '}
                {batasWaktu.lembarSesudahKeluar} hari sesudah kandidat keluar.
              </Info>
            )}
          </Bagian>
        )}
        </DaftarBagian>

        {/* Apa yang akan terbaca user disebut SEBELUM tombolnya ditekan. Tanpa
            itu HRD tidak punya cara tahu apakah kiriman ini membawa sesuatu yang
            baru atau mengulang yang sama. */}
        {isi.users.length > 0 && (
        <YangAkanTerjadi>
          {terpilih.length === 0 ? (
            <li className="text-jendela-abu">Belum ada user yang dicentang.</li>
          ) : (
            terpilih.map((u) => (
              <li key={u.id} className="break-words">
                <strong>{u.nama}</strong> <span className="break-all text-jendela-abu">‹{u.email}›</span> menerima
                email berisi link ke: {sebutanIzin(bagianUser[u.id] ?? []) || '—'}
                {u.izin.length > 0 && ' (izin link lamanya diganti centang ini)'}.
              </li>
            ))
          )}
          {bagianTerbaca.length > 0 && (
            <li className="text-jendela-abu">
              Yang terbaca lewat link: {bagianTerbaca.map((b) => LABEL_BAGIAN[b]).join(' · ')}.
            </li>
          )}
          {/* Muncul SEBELUM tombolnya ditekan, bukan sesudah. Yang dikirim data
              pribadi orang, dan keputusan itu harus diambil sadar. */}
          <li className="text-jendela-abu">
            Formulir data diri yang sudah dikirim kandidat ikut terbaca di link ini. Catatan HRD tidak pernah ikut.
          </li>
          {/* Surat hasil ke user tidak bertembusan (lihat kirimHasilKeUser di mailer.ts), jadi
              dikatakan terang supaya tidak dicari di kotak masuk HRD. */}
          <li className="text-jendela-abu">HRD tidak menerima salinan surat ini.</li>
        </YangAkanTerjadi>
        )}

        {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-2 text-meta text-jendela-merah">{error}</p>}

        {kabar && (
          <ul className="space-y-1 rounded-lg border border-jendela-garis-kartu bg-white p-3 text-meta">
            {kabar.map((k, i) => (
              <li key={i} className={k.startsWith('✓') ? 'text-jendela-hijau' : 'text-jendela-merah'}>
                {k}
              </li>
            ))}
          </ul>
        )}
      </div>

      <Kaki>
        {tanya && tingkatKirimHasil(pilih.length) === 1 ? (
          // Tingkat 1 di kaki (putaran 6): ≤ 20 email, penerima sudah terlihat di jendela ini.
          <TanyaKaki
            pertanyaan={`Kirim hasil ${isi.namaKandidat} ke ${pilih.length} user?`}
            keterangan={`${terpilih.map((u) => u.nama).join(', ')}. Suratnya tidak bisa ditarik, tapi link bisa dicabut.`}
            labelYa="Ya, kirim"
            sedang={busy}
            onBatal={() => setTanya(false)}
            onYa={async () => {
              await kirim();
              setTanya(false);
            }}
          />
        ) : (
        <>
        <SebabMati>{sebabMati}</SebabMati>
        <button type="button" onClick={tutup} className={tombolJendela('sekunder')}>
          {kabar ? 'Tutup' : 'Batal'}
        </button>
        <button
          type="button"
          onClick={() => setTanya(true)}
          disabled={busy || sebabMati !== null}
          className={tombolJendela('utama')}
        >
          {busy ? 'Mengirim…' : `Kirim ke ${pilih.length} user`}
        </button>
        </>
        )}
      </Kaki>

      {/* Lebih dari 20 email = TINGKAT 2 (mockup PenegasanDaftar). */}
      {tanya && tingkatKirimHasil(pilih.length) === 2 && (
        <PenegasanKuat
          judul={`Kirim hasil ${isi.namaKandidat}?`}
          daftar={terpilih.map((u) => (
            <>
              <span className="font-semibold">{u.nama}</span> <span className="break-all text-jendela-abu">&lt;{u.email}&gt;</span>
            </>
          ))}
          akibat={
            <>
              {pilih.length} email berangkat dan <strong>tidak bisa ditarik</strong>. Siapa pun yang memegang link bisa membukanya tanpa login; link bisa dicabut.
            </>
          }
          centang={`Saya sudah memeriksa ${pilih.length} penerima ini.`}
          labelYa={`Ya, kirim ke ${pilih.length} user`}
          sedang={busy}
          galat={error}
          onBatal={() => setTanya(false)}
          onYa={async () => {
            await kirim();
            setTanya(false);
          }}
        />
      )}
    </>
  );
}

/**
 * Satu user = satu kartu (mockup J01, putaran 3 — 20 November 2026).
 *
 * Baris 1 selalu tampil: centang kirim, inisial, nama, "email · jabatan", dan
 * lencana link di kanan. Baris 2: chip bagian yang boleh dibaca HANYA untuk
 * user yang dicentang (satu per KELOMPOK `kelompokBagian()` — aturannya kenal
 * "Prescreening" dan "Hasil tes", bukan per tes). Bagi yang tidak dicentang,
 * izin itu tidak sedang diputuskan, jadi menampilkannya cuma membuat daftar
 * berderet chip mati.
 *
 * **"Cabut" SELALU tampil untuk link yang masih aktif, dicentang atau tidak**
 * (putaran 5, disetujui pemilik — putaran 4 sempat menyembunyikannya bagi yang
 * tidak dicentang). Mencabut bukan mengirim: HRD yang ingin mematikan link
 * seorang user tidak boleh dipaksa mencentangnya sebagai penerima dulu.
 *
 * User yang link-nya dicabut dipudarkan selama tidak dicentang: ia tetap bisa
 * dikirimi lagi, tapi bukan penerima yang sedang aktif.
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
  positionId?: string | null;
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
  // (12 November 2026): kalau sama, tulisannya cuma mengulang chip.
  const izinBerubah = u.izin.length > 0 && [...u.izin].sort().join() !== [...bagian].sort().join();
  const l = lencana(u);
  const pudar = u.keadaan === 'DICABUT' && !dicentang;

  // Keterangan penilai tetap disebut: pemegang link itu penilai interview, dan
  // link-nya hidup mengikuti proses, bukan angka hari di bagian 2.
  const penilai = u.penilai
    ? `Penilai interview · ${u.mengisiPada ? `mengisi ${tanggal(u.mengisiPada)}` : 'belum mengisi'}`
    : null;

  return (
    <li
      className={`rounded-xl ${
        dicentang
          ? 'border-2 border-jendela-hijau bg-jendela-hijau-sangat-muda px-[15px] py-[13px]'
          : `border border-jendela-garis-kartu px-4 py-3.5 ${pudar ? 'bg-jendela-panel' : 'bg-white'}`
      }`}
    >
      {/* Baris 1: centang, inisial, siapa, lencana link. */}
      <label className={`flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1.5 ${pudar ? 'opacity-70' : ''}`}>
        <input
          type="checkbox"
          checked={dicentang}
          onChange={onCentang}
          className={KELAS_CENTANG_JENDELA}
          aria-label={`Kirim ke ${u.nama}`}
        />
        <BulatanInisial nama={u.nama} nyala={dicentang} />
        <span className="min-w-0 flex-1">
          <span className="block text-dasar font-medium text-jendela-teks">{u.nama}</span>
          <span className="block break-all text-meta text-jendela-abu">
            {u.email}
            {u.peran && ` · ${u.peran}`}
          </span>
          {penilai && <span className="block text-meta text-jendela-abu">{penilai}</span>}
        </span>
        <span title={l.judul} className={`shrink-0 text-meta ${l.kelas}`}>
          {l.teks}
        </span>
      </label>

      {/* Baris 2: hanya untuk yang dicentang. Indentasi = centang + inisial. */}
      {((dicentang && kelompok.length > 0) || bolehSalin || bolehCabut) && !menanyaCabut && (
        <div className="mt-3 flex flex-wrap items-center gap-2 sm:pl-16">
          {dicentang && kelompok.length > 0 && <span className="mr-0.5 text-meta text-jendela-abu">Boleh dibaca:</span>}
          {(dicentang ? kelompok : []).map((k) => {
            const nyala = k.bagian.some((b) => bagian.includes(b));
            return (
              <button
                key={k.kunci}
                type="button"
                aria-pressed={nyala}
                onClick={() => onBagian(k.bagian)}
                className={`rounded-full px-3 py-1 text-dasar transition ${
                  nyala
                    ? 'border border-jendela-hijau bg-jendela-hijau text-white hover:bg-jendela-hijau-sentuh'
                    : 'border border-jendela-garis-isian bg-white text-jendela-teks hover:border-jendela-radio'
                }`}
              >
                {nyala ? `✓ ${k.label}` : k.label}
              </button>
            );
          })}
          {izinBerubah && <span className="text-meta text-jendela-abu">· sebelumnya: {sebutanIzin(u.izin)}</span>}
          {(bolehSalin || bolehCabut) && (
            <span className="ml-auto flex items-center gap-3.5 text-dasar">
              {bolehSalin && (
                <button
                  type="button"
                  onClick={onSalin}
                  title="Hanya di lingkungan uji."
                  className="text-jendela-hijau underline hover:text-jendela-hijau-sentuh"
                >
                  Salin link
                </button>
              )}
              {bolehCabut && (
                <button type="button" onClick={onTanyaCabut} className="text-jendela-merah underline">
                  Cabut
                </button>
              )}
            </span>
          )}
        </div>
      )}

      {tersalin && (
        <div className="mt-1.5 text-meta text-jendela-teks sm:pl-16">
          {tersalin.teks}
          {tersalin.tautan && (
            <input readOnly value={tersalin.tautan} aria-label="Link hasil" className={`${KELAS_ISIAN_JENDELA} mt-1 w-full`} />
          )}
        </div>
      )}

      {menanyaCabut && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-jendela-garis-kartu bg-white px-3 py-2 text-isi text-jendela-teks">
          <span className="min-w-0 flex-1">
            <strong>Cabut link {u.nama}?</strong> Halaman hasilnya tidak bisa dibuka lagi. Penilaian yang sudah diisi
            tetap tersimpan.
          </span>
          <button type="button" onClick={onBatalCabut} disabled={cabutSibuk} className={tombolJendelaKecil('sekunder')}>
            Batal
          </button>
          <button type="button" onClick={onCabut} disabled={cabutSibuk} className={tombolJendelaKecil('bahaya')}>
            {cabutSibuk ? 'Mencabut…' : 'Cabut'}
          </button>
        </div>
      )}
    </li>
  );
}
