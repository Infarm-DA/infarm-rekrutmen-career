'use client';

import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { useState } from 'react';
import { ISIAN_PROFIL, PENDIDIKAN, perluKeteranganPendidikan, periksaPendidikan } from '@/lib/profil-kandidat';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';
import { KELAS_ISIAN_KANDIDAT } from '@/app/hrd/_ui/Isian';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import { PESAN_GAGAL_MENYIMPAN } from '@/lib/galat-klien';
import { useSiap } from '@/app/_ui/useSiap';
import { fetchAtauGagal } from '@/lib/fetch-aman';

/**
 * Formulir data diri kandidat.
 *
 * Tiga isian datang TERISI dari apa yang sudah diketahui aplikasi (4 September
 * 2026), dan ketiganya berbeda perlakuan:
 *
 *   Email     terisi dari alamat lamarannya   — boleh diubah
 *   No. WA    terisi dari yang diketik HRD    — boleh diubah
 *   Posisi    terisi dari pemetaan HRD        — TIDAK boleh diubah
 *
 * Bedanya bukan kerapian. Email dan nomor adalah milik kandidat: dialah yang
 * paling tahu mana yang benar, dan yang salah membuat kabar berikutnya tidak
 * pernah sampai. Posisi adalah keputusan HRD — kandidat yang menggantinya
 * sendiri akan mengerjakan tes satu lowongan sambil tercatat melamar lowongan
 * lain, dan tidak ada layar yang bisa menerangkan selisihnya. Ketidaksesuaian
 * di sana diselesaikan orang, bukan kotak isian.
 *
 * Perubahan email/nomor **benar-benar berakibat** — lihat `emailKandidat()` dan
 * `nomorKandidat()` di `src/lib/profil-kandidat.ts`. Kalimat di layar
 * menyebutkannya sebelum diubah, bukan sesudah: kandidat yang mengetik alamat
 * kantornya sekadar supaya kotaknya terisi perlu tahu ke situlah surat
 * penolakan atau undangan interviewnya akan berangkat.
 */

const field =
  `${KELAS_ISIAN_KANDIDAT} w-full`;
const label = 'mb-1 block text-dasar font-medium text-tinta';

export default function ProfileForm({
  token,
  defaultName,
  defaultEmail,
  defaultPhone,
  posisiTerpetakan,
  posisiKetikan,
}: {
  token: string;
  /** Nama dari lamaran (T042) — kosong kalau tidak ada. */
  defaultName: string;
  /** Alamat yang dipakai HRD mengundang — dari lamaran yang ditarik. */
  defaultEmail: string;
  /** Nomor yang diketik HRD saat menandai lolos CV. Kosong kalau belum ada. */
  defaultPhone: string;
  /**
   * Lowongan yang dipetakan HRD untuk sesi ini. Kalau ada, kotaknya terkunci —
   * ini keputusan orang, bukan isian.
   */
  posisiTerpetakan: string | null;
  /** Yang ditulis pelamar sendiri, dipakai sebagai bawaan kalau belum dipetakan. */
  posisiKetikan: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendidikan, setPendidikan] = useState('');
  const siap = useSiap();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const form = new FormData(e.currentTarget);
    const data = Object.fromEntries(form.entries());

    /**
     * Diperiksa di layar DULU supaya kandidat tidak menekan tombol lalu menerima
     * penolakan tanpa tahu apa yang kurang. Yang benar-benar menjaga tetap
     * server — aturannya satu fungsi yang sama, jadi keduanya tidak bisa
     * menyimpang.
     */
    const masalah = periksaPendidikan(
      String(data.lastEducation ?? ''),
      String(data.lastEducationLainnya ?? ''),
    );
    if (masalah) {
      setError(masalah);
      return;
    }

    setSaving(true);
    const res = await fetchAtauGagal(`/api/candidate/${token}/profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({ message: PESAN_GAGAL_MENYIMPAN }));
      setError(body.message ?? PESAN_GAGAL_MENYIMPAN);
      setSaving(false);
      return;
    }
    /**
     * `refresh()` WAJIB ikut, dan urutannya refresh dulu baru pindah.
     *
     * Halaman `/t/[token]` server component, dan App Router menyimpan hasil
     * render-nya di browser. Tanpa `refresh()`, yang digambar setelah pindah
     * adalah salinan LAMA — yang disusun sebelum formulir ini diisi. Akibatnya
     * persis yang dikeluhkan: daftar tes masih berbunyi "Isi sekarang" untuk
     * formulir yang barusan dikirim, dan tombol Mulai tidak bisa ditekan sampai
     * kandidat menekan muat ulang sendiri.
     *
     * Tidak ada error yang muncul saat itu terjadi — halamannya tergambar
     * sempurna, isinya saja yang tertinggal satu langkah. Yang menemukannya
     * kandidat, di tengah tes yang sedang dinilai.
     *
     * `refresh()` dipanggil LEBIH DULU supaya pembaruan datanya sudah berjalan
     * saat halaman tujuannya digambar; kalau sesudah `push()`, kandidat sempat
     * melihat halaman lama sekejap lalu isinya berubah sendiri.
     *
     * DIGANTI muat penuh (31 Oktober 2026, uji manual 9i): `refresh()` + `push()`
     * TETAP kadang menggambar salinan lama — `refresh()` menyegarkan halaman
     * profil ini, bukan salinan daftar tes yang sudah tersimpan. Muat penuh selalu
     * membaca server; ongkosnya satu muat ulang, sekali per kandidat.
     */
    window.location.assign(`/t/${token}`);
  }

  return (
    <form
      method="post"
      onSubmit={onSubmit}
      className="mt-6 space-y-4 rounded-xl border border-zinc-100 bg-white p-6 shadow-kartu"
    >
      {/* Seluruh isian mati sampai halaman siap (16 November 2026, uji klik di HP
          lambat). Yang diketik sebelum siap terlihat di kotak tapi tidak masuk
          state — tanggal lahir terkirim kosong, pilihan pendidikan terhapus saat
          hidrasi. method="post": kalau sampai terkirim dengan cara bawaan
          peramban, data diri tidak boleh masuk ke alamat. Fieldset membawa
          `space-y-4` sendiri karena isian kini anaknya, bukan anak form. */}
      <fieldset disabled={!siap} className="min-w-0 space-y-4">
      <div>
        <label className={label} htmlFor="fullName">
          {ISIAN_PROFIL.fullName} *
        </label>
        {/* T042: terisi dari lamaran, boleh dikoreksi. */}
        <input id="fullName" name="fullName" required defaultValue={defaultName} className={field} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="email">
            {ISIAN_PROFIL.email} *
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            defaultValue={defaultEmail}
            className={field}
          />
        </div>
        <div>
          <label className={label} htmlFor="phone">
            {ISIAN_PROFIL.phone} *
          </label>
          <input id="phone" name="phone" required defaultValue={defaultPhone} className={field} />
        </div>
      </div>

      {/* Akibat mengubah kedua kotak di atas DIKATAKAN, dan dikatakan sebelum
          diubah. Kandidat yang mengetik alamat asal-asalan supaya kotaknya
          terisi perlu tahu ke situlah surat berikutnya berangkat — dan kalau
          nomornya keliru, tidak ada catatan pengiriman apa pun di WhatsApp yang
          bisa memberi tahu bahwa pesannya sampai ke orang lain. */}
      <p className="rounded-lg border border-brand-200 bg-brand-25 p-3 text-meta text-brand-800">
        Email dan nomor di atas kami ambil dari data lamaran Anda.{' '}
        <strong>Boleh Anda ubah</strong> kalau keliru. Semua kabar rekrutmen berikutnya{' '}
        <strong>dikirim ke email dan nomor ini</strong>, termasuk undangan interview dan hasil
        akhir.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="birthDate">
            {ISIAN_PROFIL.birthDate} *
          </label>
          <IsianTanggal id="birthDate" name="birthDate" required className={field} />
        </div>
        <div>
          <label className={label} htmlFor="gender">
            {ISIAN_PROFIL.gender} *
          </label>
          <Pilihan id="gender" name="gender" required defaultValue="" className={field}>
            <option value="" disabled>
              Pilih…
            </option>
            <option value="MALE">Laki-laki</option>
            <option value="FEMALE">Perempuan</option>
          </Pilihan>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="lastEducation">
            {ISIAN_PROFIL.lastEducation}
          </label>
          <Pilihan
            id="lastEducation"
            name="lastEducation"
            value={pendidikan}
            onChange={(e) => setPendidikan(e.target.value)}
            className={field}
          >
            <option value="">Pilih…</option>
            {PENDIDIKAN.map((p) => (
              <option key={p.kunci} value={p.kunci}>
                {p.label}
              </option>
            ))}
          </Pilihan>

          {/* Kotak keterangan muncul HANYA saat "Lainnya" dipilih. Kotak yang
              selalu ada tapi hampir selalu kosong cuma mengajak orang
              mengisinya dua kali. */}
          {perluKeteranganPendidikan(pendidikan) && (
            <input
              name="lastEducationLainnya"
              placeholder="Tuliskan pendidikan terakhir Anda"
              className={`${field} mt-2`}
              maxLength={100}
            />
          )}
        </div>
        <div>
          <label className={label} htmlFor="major">
            {ISIAN_PROFIL.major}
          </label>
          <input id="major" name="major" className={field} />
        </div>
      </div>

      <div>
        <label className={label} htmlFor="positionApplied">
          {ISIAN_PROFIL.positionApplied}
        </label>
        {posisiTerpetakan ? (
          <>
            {/*
              Terkunci, dan terlihat terkunci. `disabled` sengaja TIDAK dipakai
              sendirian: kotak yang redup tanpa keterangan terbaca seperti
              halaman yang belum selesai termuat. Nilainya juga tidak dikirim
              dari sini — server membacanya dari pemetaan HRD, karena apa pun
              yang dikirim browser bisa diganti sebelum dikirim.
            */}
            <p className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-dasar text-zinc-700">
              {posisiTerpetakan}
            </p>
            <p className="mt-1 text-meta text-tinta-redup">
              Diisi tim rekrutmen dan tidak bisa diubah di sini. Kalau ini bukan posisi yang Anda
              lamar, <strong>hubungi tim rekrutmen</strong> dulu sebelum mengerjakan tes.
            </p>
          </>
        ) : (
          <>
            <input
              id="positionApplied"
              name="positionApplied"
              defaultValue={posisiKetikan}
              className={field}
            />
            <p className="mt-1 text-meta text-tinta-redup">
              Posisi Anda belum dicatat tim rekrutmen. Tuliskan posisi yang Anda lamar.
            </p>
          </>
        )}
      </div>

      <div>
        <label className={label} htmlFor="address">
          {ISIAN_PROFIL.address}
        </label>
        <textarea id="address" name="address" rows={3} className={field} />
      </div>

      {error && <p className="rounded-lg bg-rose-50 p-3 text-dasar text-rose-700">{error}</p>}

      <button
        type="submit"
        disabled={saving || !siap}
        aria-busy={!siap || saving}
        className={kelasTombol('utama', 'besar', 'w-full text-dasar')}
      >
        {!siap ? 'Memuat…' : saving ? 'Menyimpan…' : 'Simpan & lanjut'}
      </button>
      </fieldset>
    </form>
  );
}
