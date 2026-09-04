'use client';

import { useEffect, useState } from 'react';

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
  keadaan: 'BELUM' | 'TERKIRIM_BELUM_DIBUKA' | 'DIBUKA' | 'KEDALUWARSA' | 'DICABUT';
  terakhirDikirim: string | null;
  berlakuSampai: string | null;
};

type Isi = {
  namaKandidat: string;
  lowongan: string | null;
  labelBagian: string[];
  hariBawaan: number;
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
  BELUM: 'bg-slate-100 text-slate-600',
  TERKIRIM_BELUM_DIBUKA: 'bg-amber-100 text-amber-800',
  DIBUKA: 'bg-brand-100 text-brand-700',
  KEDALUWARSA: 'bg-slate-200 text-slate-500',
  DICABUT: 'bg-slate-200 text-slate-500',
};

function tanggal(iso: string | null): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(iso));
}

export function PanelKirimUser({ sessionId }: { sessionId: string }) {
  const [isi, setIsi] = useState<Isi | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pilih, setPilih] = useState<string[]>([]);
  const [hari, setHari] = useState(30);
  const [busy, setBusy] = useState(false);
  const [kabar, setKabar] = useState<string[] | null>(null);

  /**
   * Isinya dibaca saat panelnya DIBUKA, bukan saat jendelanya dibuka.
   *
   * Sebagian besar peninjauan hasil tidak berujung pada pengiriman — daftar
   * user dan keadaan tautannya cuma dibutuhkan orang yang benar-benar mengirim.
   */
  useEffect(() => {
    let batal = false;
    void (async () => {
      const res = await fetch(`/api/hrd/sessions/${sessionId}/kirim-hasil`, { cache: 'no-store' });
      const json = (await res.json().catch(() => ({}))) as Partial<Isi> & { message?: string };
      if (batal) return;
      if (!res.ok) {
        setError(json.message ?? 'Gagal memuat daftar user.');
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
      setPilih(data.users.filter((u) => u.keadaan === 'BELUM').map((u) => u.id));
    })();
    return () => {
      batal = true;
    };
  }, [sessionId]);

  async function kirim() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/hrd/sessions/${sessionId}/kirim-hasil`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userIds: pilih, hari }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      message?: string;
      hasil?: { nama: string; email: string; terkirim: boolean; alasan: string | null }[];
      gagal?: string[];
    };
    setBusy(false);
    if (!res.ok) {
      setError(json.message ?? 'Pengiriman gagal.');
      return;
    }
    /**
     * Hasil per orang disebut NAMANYA, bukan "3 terkirim". Yang gagal harus
     * bisa ditunjuk — kalau tidak, HRD menebak siapa yang perlu diulang.
     */
    setKabar([
      ...(json.hasil ?? []).map((h) =>
        h.terkirim
          ? `✓ ${h.nama} — terkirim ke ${h.email}`
          : `✗ ${h.nama} — GAGAL: ${h.alasan ?? 'tidak diketahui'}`,
      ),
      ...(json.gagal ?? []).map((g) => `✗ ${g}`),
    ]);
  }

  const adaHasil = (isi?.labelBagian.length ?? 0) > 0;

  if (error && !isi) {
    return (
      <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
        {error}
      </p>
    );
  }
  if (!isi) return <p className="text-xs text-slate-400">Memuat daftar user…</p>;

  return (
    <div>
      {/* Apa yang akan terbaca user disebut SEBELUM tombolnya ditekan. Tanpa
          itu HRD tidak punya cara tahu apakah kiriman ini membawa sesuatu yang
          baru atau mengulang yang sama. */}
      <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
          Yang bisa dibaca lewat tautannya
        </p>
        {adaHasil ? (
          <p className="mt-0.5 text-xs text-slate-700">{isi.labelBagian.join(' · ')}</p>
        ) : (
          <p className="mt-0.5 text-xs text-amber-800">
            Belum ada hasil yang bisa dikirim — psikotesnya belum selesai dihitung dan ujian
            tulisnya belum dijawab.
          </p>
        )}
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          Tautannya <strong>satu per orang dan tidak berganti</strong>. Kalau nanti ada hasil tahap
          berikutnya, kirim lagi dari sini — user membuka tautan yang sama dan menemukan semuanya.
        </p>
      </div>

      {isi.users.length === 0 ? (
        <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          Lowongan kandidat ini belum punya daftar user. Tambahkan di halaman{' '}
          <strong>Lowongan → Rincian</strong> lebih dulu — tanpa itu, tidak ada yang bisa dikirimi
          hasilnya.
        </p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {isi.users.map((u) => {
            const dicentang = pilih.includes(u.id);
            return (
              <li key={u.id}>
                <label
                  className={`flex cursor-pointer flex-wrap items-center gap-2 rounded-lg border px-3 py-1.5 ${
                    dicentang ? 'border-brand-500 bg-brand-50/50' : 'border-slate-200 bg-white'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={dicentang}
                    onChange={() =>
                      setPilih((p) =>
                        p.includes(u.id) ? p.filter((x) => x !== u.id) : [...p, u.id],
                      )
                    }
                    className="h-4 w-4 accent-brand-600"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-slate-800">
                      {u.nama}
                      {u.peran && <span className="font-normal text-slate-400"> · {u.peran}</span>}
                    </span>
                    <span className="block truncate text-[11px] text-slate-500">{u.email}</span>
                  </span>
                  <span
                    className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-medium ${WARNA[u.keadaan]}`}
                  >
                    {LABEL_KEADAAN[u.keadaan]}
                    {u.terakhirDikirim && ` · ${tanggal(u.terakhirDikirim)}`}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs text-slate-600">
          <span className="font-medium">Tautan berlaku</span>
          <input
            type="number"
            min={1}
            max={90}
            value={hari}
            onChange={(e) => setHari(Math.max(1, Math.min(90, Number(e.target.value) || 1)))}
            className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
          />
          <span className="text-[11px] text-slate-400">hari</span>
        </label>
        <button
          onClick={() => void kirim()}
          disabled={busy || pilih.length === 0 || !adaHasil}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-40"
        >
          {busy ? 'Mengirim…' : `Kirim ke ${pilih.length} user`}
        </button>
      </div>

      {error && (
        <p className="mt-2 rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-700">
          {error}
        </p>
      )}

      {/* Kalimat ini muncul SEBELUM tombolnya ditekan, bukan sesudah. Yang
          dikirim data pribadi orang, dan keputusan itu harus diambil sadar. */}
      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
        Suratnya memuat tautan tanpa login beserta peringatan bahwa skor DISC, Belbin, dan PAPI
        tidak boleh dipakai membandingkan kandidat. Form kandidat <strong>tidak ikut</strong> —
        yang terbaca hanya hasil psikotes dan jawaban ujian tulis.
      </p>

      {kabar && (
        <ul className="mt-2 space-y-1 rounded-lg border border-slate-200 bg-white p-2 text-xs">
          {kabar.map((k, i) => (
            <li key={i} className={k.startsWith('✓') ? 'text-brand-700' : 'text-red-700'}>
              {k}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
