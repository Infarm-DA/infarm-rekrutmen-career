'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { kelasTombol } from '../_ui/Tombol';
import { KELAS_ISIAN } from '../_ui/Isian';
import { KELAS_TABEL } from '../_ui/Tabel';
import { BAGIAN_TERIMA, LABEL_HASIL_TES, LABEL_BAGIAN_PENDEK, sempitkanIzin, terimaHasilTes, type BagianHasil } from '@/lib/hasil-user';

/**
 * Daftar user departemen pengguna ("user peminta") pada satu lowongan.
 *
 * Merekalah yang menerima hasil tes kandidat lewat tautan tanpa login, dan —
 * sejak Tahap H2 (23 Oktober 2026) — yang diundang lebih dulu sebagai tamu
 * interview. Tempatnya di halaman Rincian lowongan: siapa user-nya adalah
 * keterangan tentang lowongannya, bukan tentang kandidatnya.
 *
 * ## Kenapa daftar, bukan kotak alamat saat mengirim
 *
 * Kalau alamatnya diketik setiap kali hasil dikirim, ia diketik puluhan kali
 * untuk satu lowongan — dan alamat yang diketik berulang kali cepat atau lambat
 * salah ketik. Yang berangkat ke alamat yang salah di sini bukan undangan
 * melainkan **hasil psikometri seseorang**, dan tidak ada cara menariknya
 * kembali.
 *
 * ## "Ikut interview" & "Terima hasil" adalah BAWAAN, bukan kunci
 *
 * Keduanya cuma menentukan apa yang tercentang lebih dulu — tamu undangan saat
 * menjadwalkan, dan bagian hasil saat mengirim. HRD tetap bisa mengubahnya di
 * jendelanya masing-masing. Disimpan per centang, langsung: ia pengaturan
 * orangnya, bukan bagian dari draf pemetaan yang menunggu "Simpan perubahan".
 * Satu pengecualian, ke arah menyempit saja: mencabut "Terima …" juga
 * mencabut bagian itu dari tautan yang sudah terbit — lihat di bawah.
 *
 * ## Dinonaktifkan, tidak dihapus
 *
 * Tautan hasil yang sudah terbit merujuk barisnya (`onDelete: Restrict`).
 * Pertanyaan "waktu itu dikirim ke siapa" datang berbulan-bulan kemudian, dan
 * baris yang hilang tidak bisa menjawabnya.
 *
 * Menonaktifkan MENCABUT seluruh tautan hasil orang itu (H7b, 21 Oktober 2026)
 * — tanpa itu ia tetap bisa membuka hasil yang pernah dikirim kepadanya.
 * Mengaktifkan kembali tidak memulihkannya; tautan berikutnya diterbitkan baru.
 *
 * ## Mencabut centang "Terima …" ikut menyempitkan tautan yang sudah terbit
 *
 * Keputusan HRD 22 Oktober 2026 (K1): bagian itu hilang dari setiap tautan
 * hasil orang itu yang belum dicabut, dan tautan yang tidak menyisakan bagian
 * apa pun ikut dicabut. Karena tidak bisa dibalik dengan mencentang lagi,
 * ditegaskan dulu beserta angkanya — dihitung dengan `sempitkanIzin()`, aturan
 * yang sama dengan server. Mencentang kembali tidak melebarkan tautan lama.
 */

export type UserLowonganBaris = {
  id: string;
  nama: string;
  email: string;
  peran: string | null;
  aktif: boolean;
  ikutInterview: boolean;
  terimaPrescreening: boolean;
  terimaPsikotes: boolean;
  terimaUjian: boolean;
  /** Tautan hasil yang masih bisa dibuka orang ini — dicabut saat dinonaktifkan. */
  tautanBerlaku: number;
  /** Izin bagian tiap tautan yang belum dicabut — angka penegasan cabut izin. */
  bagianTautan: string[][];
};

type Atur = Pick<
  UserLowonganBaris,
  'ikutInterview' | 'terimaPrescreening' | 'terimaPsikotes' | 'terimaUjian'
>;

/** Bawaan user baru — sama dengan bawaan kolomnya di database. */
const ATUR_BAWAAN: Atur = {
  ikutInterview: true,
  terimaPrescreening: false,
  terimaPsikotes: true,
  terimaUjian: true,
};

type KunciTerima = 'terimaPrescreening' | 'terimaPsikotes' | 'terimaUjian';

/** Izin gabungan (9i butir 8): centang "Hasil tes" mewakili psikotes DAN tes teknis. */
function bagianDariTerima(kunci: KunciTerima): BagianHasil[] {
  return kunci === 'terimaPrescreening' ? [BAGIAN_TERIMA[kunci]] : ['PSIKOTES', 'UJIAN'];
}
function centangTerima(u: Pick<Atur, KunciTerima>, kunci: KunciTerima): boolean {
  return kunci === 'terimaPrescreening' ? u.terimaPrescreening : terimaHasilTes(u);
}

/** Tautan yang ikut berubah kalau satu izin bagian dicabut. */
function dampakCabut(u: UserLowonganBaris, kunci: KunciTerima) {
  let disempitkan = 0;
  let dicabut = 0;
  for (const b of u.bagianTautan) {
    const h = sempitkanIzin(b, bagianDariTerima(kunci));
    if (h.cabut) dicabut += 1;
    else if (h.berubah) disempitkan += 1;
  }
  return { disempitkan, dicabut };
}

const TERIMA: { kunci: KunciTerima; teks: string }[] = [
  { kunci: 'terimaPrescreening', teks: 'Prescreening' },
  // Satu centang untuk psikotes & tes teknis (9i butir 8); server menulis kedua kolomnya sama.
  { kunci: 'terimaPsikotes', teks: LABEL_HASIL_TES },
];

const kotak = `${KELAS_ISIAN} w-full`;
const centang = 'h-4 w-4 accent-brand-600';

export function UserLowongan({
  lowonganId,
  users,
}: {
  lowonganId: string;
  users: UserLowonganBaris[];
}) {
  const router = useRouter();
  const [tambahBuka, setTambahBuka] = useState(false);
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [peran, setPeran] = useState('');
  const [aturBaru, setAturBaru] = useState<Atur>(ATUR_BAWAAN);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** User yang sedang ditanyakan penonaktifannya — penegasan inline, dua langkah. */
  const [tanyaNonaktif, setTanyaNonaktif] = useState<string | null>(null);
  /**
   * Mengaktifkan lagi juga ditegaskan (27 Oktober 2026, permintaan HRD): yang
   * sering dikira terjadi — tautan hasil lama hidup lagi — justru TIDAK terjadi.
   */
  const [tanyaAktifkan, setTanyaAktifkan] = useState<string | null>(null);
  /** Centang "Terima …" yang sedang ditanyakan pencabutannya. */
  const [tanyaCabut, setTanyaCabut] = useState<{ userId: string; kunci: KunciTerima } | null>(null);

  async function kirim(body: unknown, tag: string) {
    setBusy(tag);
    setError(null);
    const res = await fetch(`/api/hrd/lowongan/${lowonganId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    setBusy(null);
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { message?: string };
      setError(json.message ?? 'Tindakan gagal.');
      return false;
    }
    router.refresh();
    return true;
  }

  async function tambah() {
    const ok = await kirim(
      {
        action: 'USER_TAMBAH',
        nama: nama.trim(),
        email: email.trim(),
        peran: peran.trim() || undefined,
        ...aturBaru,
      },
      'tambah',
    );
    if (ok) {
      setNama('');
      setEmail('');
      setPeran('');
      setAturBaru(ATUR_BAWAAN);
      setTambahBuka(false);
    }
  }

  const bisaTambah = nama.trim().length >= 2 && /.+@.+\..+/.test(email.trim());
  const urut = [...users.filter((u) => u.aktif), ...users.filter((u) => !u.aktif)];

  return (
    <div>
      {urut.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-200 px-3 py-4 text-center text-meta text-tinta-redup">
          Belum ada. Selama daftar ini kosong, hasil tes lowongan ini tidak bisa dikirim ke siapa
          pun, dan tidak ada tamu interview yang diisikan lebih dulu.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-zinc-100">
          <table className={KELAS_TABEL.tabel}>
            <thead>
              <tr>
                <th className={KELAS_TABEL.kepala}>Nama &amp; email</th>
                <th className={KELAS_TABEL.kepala}>Jabatan</th>
                <th className={KELAS_TABEL.kepala}>Ikut interview</th>
                <th className={KELAS_TABEL.kepala}>Terima hasil</th>
                <th className={KELAS_TABEL.kepala}>
                  <span className="sr-only">Tindakan</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {urut.map((u) => {
                const tag = `atur-${u.id}`;
                return (
                  <tr key={u.id} className={u.aktif ? '' : 'bg-zinc-50'}>
                    <td className={KELAS_TABEL.sel}>
                      <p className={`font-semibold ${u.aktif ? 'text-tinta' : 'text-zinc-400'}`}>
                        {u.nama}
                        {!u.aktif && <span className="font-normal"> · nonaktif</span>}
                      </p>
                      <p className="text-meta text-tinta-redup">{u.email}</p>
                    </td>
                    <td className={`${KELAS_TABEL.sel} text-tinta-redup`}>{u.peran ?? '—'}</td>
                    <td className={KELAS_TABEL.sel}>
                      <label className="inline-flex items-center gap-1.5 whitespace-nowrap text-meta">
                        <input
                          type="checkbox"
                          className={centang}
                          checked={u.ikutInterview}
                          disabled={!u.aktif || busy === tag}
                          onChange={(e) =>
                            void kirim(
                              { action: 'USER_ATUR', userId: u.id, ikutInterview: e.target.checked },
                              tag,
                            )
                          }
                        />
                        {u.ikutInterview ? 'Ya — jadi tamu undangan' : 'Tidak'}
                      </label>
                    </td>
                    <td className={KELAS_TABEL.sel}>
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {TERIMA.map((t) => (
                          <label
                            key={t.kunci}
                            className="inline-flex items-center gap-1.5 whitespace-nowrap text-meta"
                          >
                            <input
                              type="checkbox"
                              className={centang}
                              checked={centangTerima(u, t.kunci)}
                              disabled={!u.aktif || busy === tag}
                              onChange={(e) => {
                                const d = dampakCabut(u, t.kunci);
                                if (!e.target.checked && d.disempitkan + d.dicabut > 0) {
                                  setTanyaCabut({ userId: u.id, kunci: t.kunci });
                                  return;
                                }
                                void kirim(
                                  { action: 'USER_ATUR', userId: u.id, [t.kunci]: e.target.checked },
                                  tag,
                                );
                              }}
                            />
                            {t.teks}
                          </label>
                        ))}
                      </div>
                      {tanyaCabut?.userId === u.id &&
                        (() => {
                          const d = dampakCabut(u, tanyaCabut.kunci);
                          const bagian =
                            tanyaCabut.kunci === 'terimaPrescreening' ? LABEL_BAGIAN_PENDEK.PRESCREENING : LABEL_HASIL_TES;
                          return (
                            <div className="mt-2 max-w-sm rounded-lg border border-amber-200 bg-amber-50 p-2 text-meta text-amber-900">
                              <p>
                                <strong className="tabular-nums">{d.disempitkan + d.dicabut}</strong> tautan
                                hasil milik {u.nama} akan kehilangan bagian <strong>{bagian}</strong>
                                {d.dicabut > 0 && (
                                  <>
                                    {' '}— <strong className="tabular-nums">{d.dicabut}</strong> di antaranya
                                    tidak menyisakan bagian apa pun dan ikut dicabut
                                  </>
                                )}
                                . Mencentang kembali tidak mengembalikannya; hasilnya harus dikirim ulang.
                              </p>
                              <div className="mt-2 flex justify-end gap-2">
                                <button
                                  type="button"
                                  disabled={busy !== null}
                                  onClick={() => setTanyaCabut(null)}
                                  className={kelasTombol('sekunder', 'kecil')}
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  disabled={busy !== null}
                                  onClick={() =>
                                    void kirim(
                                      { action: 'USER_ATUR', userId: u.id, [tanyaCabut.kunci]: false },
                                      tag,
                                    ).then((ok) => ok && setTanyaCabut(null))
                                  }
                                  className={kelasTombol('bahaya', 'kecil')}
                                >
                                  {busy === tag ? 'Menyimpan…' : 'Ya, cabut izinnya'}
                                </button>
                              </div>
                            </div>
                          );
                        })()}
                    </td>
                    <td className={`${KELAS_TABEL.sel} text-right`}>
                      {/* Menonaktifkan MENCABUT tautan hasilnya (H7b) dan tidak bisa
                          dipulihkan dengan mengaktifkan lagi — jadi ditegaskan dulu,
                          dengan angkanya. Mengaktifkan juga ditegaskan (27 Okt 2026). */}
                      {u.aktif && tanyaNonaktif === u.id ? (
                        <div className="ml-auto max-w-xs rounded-lg border border-rose-200 bg-rose-50 p-2 text-left text-meta text-rose-900">
                          <p>
                            {u.tautanBerlaku > 0 ? (
                              <>
                                <strong className="tabular-nums">{u.tautanBerlaku}</strong> tautan hasil
                                milik {u.nama} akan dicabut — halaman hasilnya tidak bisa dibuka lagi.
                              </>
                            ) : (
                              <>{u.nama} belum memegang tautan hasil yang masih berlaku.</>
                            )}{' '}
                            Mengaktifkan kembali tidak memulihkan tautan lama; hasil harus dikirim ulang.
                          </p>
                          <div className="mt-2 flex justify-end gap-2">
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() => setTanyaNonaktif(null)}
                              className={kelasTombol('sekunder', 'kecil')}
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() =>
                                void kirim({ action: 'USER_AKTIF', userId: u.id, aktif: false }, tag).then(
                                  (ok) => ok && setTanyaNonaktif(null),
                                )
                              }
                              className={kelasTombol('bahaya', 'kecil')}
                            >
                              {busy === tag ? 'Menonaktifkan…' : 'Ya, nonaktifkan'}
                            </button>
                          </div>
                        </div>
                      ) : !u.aktif && tanyaAktifkan === u.id ? (
                        <div className="ml-auto max-w-xs rounded-lg border border-zinc-200 bg-zinc-50 p-2 text-left text-meta text-tinta">
                          <p>
                            {u.nama} aktif lagi: bisa dipilih saat mengirim hasil dan menjadwalkan interview.{' '}
                            <strong>Tautan hasil lamanya tidak pulih</strong> — kirim ulang hasilnya kalau perlu.
                          </p>
                          <div className="mt-2 flex justify-end gap-2">
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() => setTanyaAktifkan(null)}
                              className={kelasTombol('sekunder', 'kecil')}
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() =>
                                void kirim({ action: 'USER_AKTIF', userId: u.id, aktif: true }, tag).then(
                                  (ok) => ok && setTanyaAktifkan(null),
                                )
                              }
                              className={kelasTombol('utama', 'kecil')}
                            >
                              {busy === tag ? 'Mengaktifkan…' : 'Ya, aktifkan'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => (u.aktif ? setTanyaNonaktif(u.id) : setTanyaAktifkan(u.id))}
                          className={kelasTombol('sekunder', 'kecil', 'shrink-0')}
                        >
                          {u.aktif ? 'Nonaktifkan' : 'Aktifkan lagi'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Dikatakan terang-terangan: tombol "Simpan perubahan" halaman ini TIDAK
          menyimpan bagian ini. Dua bagian yang tersimpan dengan cara berbeda di
          satu layar adalah tempat paling mudah untuk mengira pekerjaan sudah
          tersimpan padahal belum. */}
      <p className="mt-2 text-meta leading-relaxed text-tinta-redup">
        Pilihan &ldquo;Terima hasil&rdquo; jadi centang bawaan saat HRD mengirim hasil; tetap bisa
        diubah saat mengirim. Mencabut centangnya juga menghapus bagian itu dari tautan hasil yang
        sudah terkirim ke orang itu. <strong>Formulir data diri tidak pernah dikirim ke user</strong>, dan
        dari prescreening yang terbaca hanya keputusan serta sikap SoW — catatan HRD tidak ikut.
        Setiap centang tersimpan langsung, tidak ikut tombol &ldquo;Simpan perubahan&rdquo;.
      </p>

      {tambahBuka ? (
        <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Nama"
              aria-label="Nama user"
              className={kotak}
            />
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              type="email"
              aria-label="Email user"
              className={kotak}
            />
            <input
              value={peran}
              onChange={(e) => setPeran(e.target.value)}
              placeholder="Jabatan (boleh kosong)"
              aria-label="Jabatan user"
              className={kotak}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-meta">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                className={centang}
                checked={aturBaru.ikutInterview}
                onChange={(e) => setAturBaru({ ...aturBaru, ikutInterview: e.target.checked })}
              />
              Ikut interview
            </label>
            <span className="text-tinta-redup">Terima hasil:</span>
            {TERIMA.map((t) => (
              <label key={t.kunci} className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  className={centang}
                  checked={centangTerima(aturBaru, t.kunci)}
                  onChange={(e) =>
                    setAturBaru(
                      t.kunci === 'terimaPrescreening'
                        ? { ...aturBaru, terimaPrescreening: e.target.checked }
                        : { ...aturBaru, terimaPsikotes: e.target.checked, terimaUjian: e.target.checked },
                    )
                  }
                />
                {t.teks}
              </label>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={!bisaTambah || busy !== null}
              onClick={() => void tambah()}
              className={kelasTombol('utama', 'kecil')}
            >
              {busy === 'tambah' ? 'Menyimpan…' : 'Tambah user'}
            </button>
            <button
              type="button"
              onClick={() => setTambahBuka(false)}
              className={kelasTombol('sekunder', 'kecil')}
            >
              Batal
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setTambahBuka(true)}
          className={kelasTombol('sekunder', 'kecil', 'mt-3')}
        >
          + Tambah user
        </button>
      )}

      {error && (
        <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-meta text-amber-900">
          {error}
        </p>
      )}
    </div>
  );
}
