'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { periksaNaskahTerbit } from '@/lib/screening';
import { ubahGaya, ubahRata, type HasilSunting, type RataNaskah } from '@/lib/naskah-format';
import { NaskahTampil } from '@/app/_ui/NaskahTampil';
import Modal from '../_ui/Modal';
import { Panel, PanelHead, Pil } from '../_ui/Panel';
import { kotakIsian, labelIsian, tombolKecil, tombolUtama, waktuTampil } from './_ui';

export type VersiNaskah = {
  id: string;
  versi: number | null;
  judul: string;
  naskah: string;
  labelSetuju: string;
  labelTolak: string;
  pesanSelesai: string | null;
  terbitPada: string | null;
  /**
   * Versi INI yang diterima kandidat pada lowongan yang memakai naskah ini.
   *
   * Sengaja tidak lagi disebut "dipakai" di layar. Kata itu sudah dipakai untuk
   * hal lain di baris yang sama — berapa LOWONGAN memakai naskahnya — dan dua
   * arti yang berlawanan di satu baris ("Dipakai" bersebelahan dengan "0
   * lowongan") membuat orang berhenti memercayai keduanya. Di layar ia disebut
   * **berlaku**.
   */
  dipakai: boolean;
  disusunOleh: string | null;
  diubahPada: string;
  /** Berapa persetujuan yang merujuk versi ini. Yang > 0 tidak pernah dihapus. */
  persetujuan: number;
};

export type KeluargaNaskah = {
  /** Id baris pertama — inilah yang disimpan lowongan. */
  akarId: string;
  /** Judul versi yang berlaku sekarang. */
  judul: string;
  /** Berapa lowongan memakai naskah ini. */
  lowongan: number;
  versi: VersiNaskah[];
};

type Draf = {
  judul: string;
  naskah: string;
  labelSetuju: string;
  labelTolak: string;
  pesanSelesai: string;
};

function drafDari(v: VersiNaskah): Draf {
  return {
    judul: v.judul,
    naskah: v.naskah,
    labelSetuju: v.labelSetuju,
    labelTolak: v.labelTolak,
    pesanSelesai: v.pesanSelesai ?? '',
  };
}

/** Versi yang benar-benar diterima kandidat, atau yang paling mendekati. */
function versiBerlaku(k: KeluargaNaskah): VersiNaskah | null {
  return (
    k.versi.find((v) => v.dipakai) ??
    k.versi.find((v) => v.terbitPada !== null) ??
    k.versi[0] ??
    null
  );
}

function drafnya(k: KeluargaNaskah): VersiNaskah | undefined {
  return k.versi.find((v) => v.terbitPada === null);
}

/**
 * Pustaka naskah perjanjian — daftar di kiri, pratinjau di kanan.
 *
 * BENTUKNYA DUA BIDANG, bukan satu tabel (24 Agustus 2026). Gunanya pustaka ini
 * mengumpulkan banyak naskah supaya HRD bisa memilih yang mana untuk tiap
 * lowongan — dan memilih menuntut membaca isinya, bukan cuma judulnya. Pada
 * bentuk tabel, membaca satu naskah mendorong seluruh daftar ke bawah, jadi
 * membandingkan dua naskah berarti membuka-menutup bergantian sambil mengingat
 * isi yang barusan hilang dari layar. Dengan dua bidang, daftarnya tetap di
 * tempat dan yang berganti hanya isi kanannya.
 *
 * Satu naskah = satu keluarga baris berversi. Dua keadaan, dan bedanya harus
 * terlihat sekali pandang:
 *
 *  - **Draf** — bisa disunting bebas, belum bisa dibuka kandidat mana pun.
 *  - **Terbit** — beku. Yang tersedia bukan "sunting", melainkan "buat versi baru".
 *
 * Pemeriksaan penerbitan dijalankan di layar SEKALIGUS di server. Yang di layar
 * gunanya menunjukkan masalahnya sebelum orang menekan tombol; yang di server
 * yang benar-benar menjaga, karena panggilan langsung ke API tidak melewati
 * tombol mana pun.
 */
export default function NaskahManager({
  keluarga,
  isianBaku,
}: {
  keluarga: KeluargaNaskah[];
  isianBaku: { label: string; keterangan: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  /** Naskah yang isinya sedang dibaca di bidang kanan. */
  const [lihatAkar, setLihatAkar] = useState<string | null>(null);
  /** Versi mana dari naskah itu yang sedang dibaca. Null = versi yang berlaku. */
  const [lihatVersi, setLihatVersi] = useState<string | null>(null);

  /** Id draf yang sedang dibuka penyuntingnya. */
  const [sunting, setSunting] = useState<string | null>(null);
  const [draf, setDraf] = useState<Draf | null>(null);
  const [pratinjau, setPratinjau] = useState(false);

  /** Jendela "Tambah naskah". */
  const [tambah, setTambah] = useState(false);
  const [judulBaru, setJudulBaru] = useState('');

  /** Versi yang sedang dikonfirmasi penghapusannya. */
  const [hapus, setHapus] = useState<VersiNaskah | null>(null);
  /** Naskah UTUH yang sedang dikonfirmasi pembuangannya — seluruh versinya. */
  const [buang, setBuang] = useState<KeluargaNaskah | null>(null);

  // Tombol susunan perlu tahu bagian mana yang sedang disorot, dan sesudah
  // menyunting harus mengembalikan sorotannya ke tempat yang benar — dua hal
  // yang cuma bisa dibaca dari kotaknya sendiri, bukan dari nilai di state.
  const kotakNaskah = useRef<HTMLTextAreaElement>(null);

  const masalah = useMemo(
    () =>
      draf
        ? periksaNaskahTerbit({
            judul: draf.judul,
            naskah: draf.naskah,
            labelSetuju: draf.labelSetuju,
            labelTolak: draf.labelTolak,
            pesanSelesai: draf.pesanSelesai,
          })
        : [],
    [draf],
  );

  const semuaVersi = keluarga.flatMap((k) => k.versi);
  const versiPer = new Map(semuaVersi.map((v) => [v.id, v]));

  const keluargaDibaca = keluarga.find((k) => k.akarId === lihatAkar) ?? null;
  const versiDibaca = keluargaDibaca
    ? (lihatVersi ? keluargaDibaca.versi.find((v) => v.id === lihatVersi) : null) ??
      versiBerlaku(keluargaDibaca)
    : null;

  async function panggil(url: string, init: RequestInit, tag: string) {
    setBusy(tag);
    setError(null);
    setKabar(null);
    const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(json.message ?? 'Tindakan gagal.');
      return null;
    }
    router.refresh();
    return json as Record<string, unknown>;
  }

  function bukaPenyunting(v: VersiNaskah) {
    setSunting(v.id);
    setDraf(drafDari(v));
    setPratinjau(false);
  }

  function bacaNaskahIni(k: KeluargaNaskah, versiId?: string) {
    // Penyunting ditutup dulu. Dua isi di satu bidang berarti salah satunya
    // tertutup tanpa disadari, dan yang tertutup diam-diam adalah draf yang
    // sedang diketik.
    setSunting(null);
    setDraf(null);
    setLihatAkar(k.akarId);
    setLihatVersi(versiId ?? null);
  }

  async function tambahNaskah() {
    const out = await panggil(
      '/api/hrd/screening/naskah',
      { method: 'POST', body: JSON.stringify({ action: 'BARU', judul: judulBaru }) },
      'baru',
    );
    if (out && typeof out.id === 'string') {
      setTambah(false);
      setLihatAkar(null);
      setSunting(out.id);
      setDraf({
        judul: judulBaru.trim(),
        naskah: '',
        labelSetuju: 'Saya setuju dan bersedia lanjut',
        labelTolak: 'Saya tidak bersedia',
        pesanSelesai:
          'Terima kasih. Jawaban Anda sudah kami terima dan akan ditinjau tim HRD. ' +
          'Kalau lanjut, link tes akan kami kirim ke email Anda.',
      });
      setJudulBaru('');
      setKabar('Naskah baru dibuat. Isinya masih kosong — belum bisa dibuka kandidat mana pun.');
    }
  }

  /**
   * Tiga tindakan, dan bedanya harus tegas:
   *
   *  - `SIMPAN` — tetap draf. Boleh setengah jadi, boleh dilanjutkan besok.
   *  - `TERBIT` — dibekukan dan diberi nomor versi, tapi **belum berlaku**.
   *    Inilah yang membuat naskah pengganti bisa disiapkan jauh-jauh hari.
   *  - `TERBIT_BERLAKU` — dibekukan DAN langsung diterima kandidat.
   */
  async function simpan(mode: 'SIMPAN' | 'TERBIT' | 'TERBIT_BERLAKU') {
    if (!sunting || !draf) return;

    // Disimpan lebih dulu supaya yang terbit persis yang terlihat di layar.
    // Tanpa ini, suntingan terakhir yang belum disimpan hilang tanpa jejak dan
    // yang terbit adalah naskah versi sebelumnya.
    const tersimpan = await panggil(
      `/api/hrd/screening/naskah/${sunting}`,
      { method: 'POST', body: JSON.stringify({ action: 'SIMPAN', ...draf }) },
      mode === 'SIMPAN' ? 'simpan' : 'terbit',
    );
    if (!tersimpan) return;

    if (mode === 'SIMPAN') {
      setKabar('Draf tersimpan. Belum bisa dibuka kandidat — tekan Terbitkan untuk itu.');
      return;
    }

    const out = await panggil(
      `/api/hrd/screening/naskah/${sunting}`,
      {
        method: 'POST',
        body: JSON.stringify({
          action: 'TERBITKAN',
          berlakukan: mode === 'TERBIT_BERLAKU',
        }),
      },
      'terbit',
    );
    if (out) {
      setSunting(null);
      setDraf(null);
      setKabar(
        out.dipaksaBerlaku
          ? `Terbit sebagai versi ${out.versi}, dan langsung berlaku karena naskah ini belum punya versi berlaku sama sekali. Versi berikutnya tidak akan begitu.`
          : out.berlaku
            ? `Terbit sebagai versi ${out.versi} dan sejak sekarang inilah yang dibaca kandidat pada lowongan yang memakai naskah ini.`
            : `Terbit sebagai versi ${out.versi}, tapi BELUM berlaku — kandidat masih menerima versi yang lama. Tekan "Berlakukan versi ini" kalau sudah waktunya.`,
      );
    }
  }

  async function hapusVersi(v: VersiNaskah) {
    const out = await panggil(
      `/api/hrd/screening/naskah/${v.id}`,
      { method: 'DELETE' },
      `hapus-${v.id}`,
    );
    setHapus(null);
    if (!out) return;

    if (sunting === v.id) {
      setSunting(null);
      setDraf(null);
    }
    setLihatVersi(null);
    setKabar(
      v.versi === null
        ? 'Draf dibuang. Versi yang terbit tidak ikut berubah.'
        : `Versi ${v.versi} dihapus.` +
          (out.gantinya ? ` Versi ${out.gantinya} yang sekarang berlaku.` : ''),
    );
  }

  /**
   * Membuang seluruh naskah. Caranya ditentukan server, bukan di sini.
   *
   * Kabarnya menyebut lowongan yang dilepaskan **satu per satu**. Relasinya
   * `onDelete: SetNull`: kalau tidak disebutkan, lowongan itu kehilangan
   * naskahnya tanpa ada yang memberi tahu, dan yang ketahuan belakangan adalah
   * tautan screening yang berhenti bisa diterbitkan.
   */
  async function buangNaskah(k: KeluargaNaskah) {
    const out = await panggil(
      `/api/hrd/screening/naskah/${k.akarId}?keluarga=1`,
      { method: 'DELETE' },
      `buang-${k.akarId}`,
    );
    setBuang(null);
    if (!out) return;

    if (lihatAkar === k.akarId) setLihatAkar(null);
    if (sunting !== null && k.versi.some((v) => v.id === sunting)) {
      setSunting(null);
      setDraf(null);
    }
    setLihatVersi(null);

    const lowongan = Array.isArray(out.lowongan) ? (out.lowongan as string[]) : [];
    setKabar(
      (out.cara === 'ARSIP'
        ? `"${out.judul}" dikeluarkan dari pustaka. ${out.dipakaiKandidat} kandidat sudah menyetujuinya, jadi naskahnya TIDAK dihapus — jawaban mereka tetap bisa dibuka seperti semula. Yang hilang hanya tempatnya di daftar ini dan di halaman Lowongan.`
        : `"${out.judul}" dihapus beserta ${out.versi} versinya. Belum ada kandidat yang menyetujuinya, jadi tidak ada yang hilang.`) +
        (lowongan.length > 0
          ? ` Dilepaskan dari ${lowongan.length} lowongan: ${lowongan.join(', ')} — lowongan itu sekarang tanpa naskah, dan tautan screening-nya belum bisa diterbitkan sampai dipilihkan naskah lain.`
          : ''),
    );
  }

  return (
    <>
      {error && (
        <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </p>
      )}
      {kabar && (
        <p className="mt-4 rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
          {kabar}
        </p>
      )}

      {keluarga.length === 0 && !sunting ? (
        <Panel className="mt-5">
          <PanelHead judul="Naskah ketentuan" hitung="belum ada">
            <button
              onClick={() => setTambah(true)}
              disabled={busy !== null}
              className={tombolUtama}
            >
              + Tambah naskah
            </button>
          </PanelHead>
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-slate-600">Pustaka naskah masih kosong.</p>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
              Naskah ketentuan adalah yang disetujui kandidat sebelum tes. Kumpulkan semuanya di
              sini — satu naskah bisa dipakai beberapa lowongan, dan tiap lowongan memilih naskah
              mana yang dikirim ke pelamarnya di halaman <strong>Lowongan</strong>.
            </p>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">
              Isinya <strong>tidak</strong> kami isi dengan contoh: naskah ketentuan mengikat orang,
              dan contoh yang sudah terpasang cepat atau lambat terbit apa adanya.
            </p>
          </div>
        </Panel>
      ) : (
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,23rem)_minmax(0,1fr)]">
          {/* ---------------------------------------------------- KIRI: daftar */}
          <Panel>
            <PanelHead
              judul="Naskah"
              hitung={keluarga.length === 0 ? 'belum ada' : `${keluarga.length} naskah`}
            >
              <button
                onClick={() => setTambah(true)}
                disabled={busy !== null}
                className={tombolUtama}
              >
                + Tambah naskah
              </button>
            </PanelHead>

            <div className="max-h-[36rem] space-y-2 overflow-y-auto p-3">
              {keluarga.map((k) => {
                const berlaku = versiBerlaku(k);
                const draft = drafnya(k);
                const terbit = k.versi.filter((v) => v.terbitPada !== null).length;
                const menunggu = k.versi.filter((v) => v.terbitPada !== null && !v.dipakai);
                const terpilih = lihatAkar === k.akarId || (sunting !== null && draft?.id === sunting);

                return (
                  <div
                    key={k.akarId}
                    className={`rounded-xl border p-3 transition ${
                      terpilih
                        ? 'border-brand-400 bg-brand-50/60 ring-1 ring-brand-300'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <button
                      onClick={() => bacaNaskahIni(k)}
                      className="block w-full text-left text-sm font-semibold text-slate-900"
                    >
                      {k.judul || '(belum diberi judul)'}
                    </button>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {berlaku && berlaku.terbitPada !== null ? (
                        <Pil text={`${berlaku.versi} berlaku`} cls="bg-brand-100 text-brand-800" />
                      ) : (
                        <Pil text="Belum pernah terbit" cls="bg-slate-100 text-slate-600" />
                      )}

                      {/* Versi yang sudah terbit tapi BELUM berlaku harus
                          kelihatan di daftar. Tanpa ini, HRD menerbitkan v3 lalu
                          kartunya tetap berbunyi "v2 berlaku" — terbaca seolah
                          tombolnya tidak bekerja, dan yang berikutnya ditekan
                          adalah Terbitkan sekali lagi. */}
                      {menunggu.length > 0 && (
                        <Pil
                          text={`${menunggu.map((v) => `${v.versi}`).join(', ')} terbit, belum berlaku`}
                          cls="bg-sky-100 text-sky-800"
                        />
                      )}

                      {draft && <Pil text="Ada draf" cls="bg-amber-100 text-amber-800" />}
                    </div>

                    <p className="mt-1.5 text-xs text-slate-500">
                      {k.lowongan === 0 ? (
                        <span className="text-amber-700">Belum dipakai lowongan mana pun</span>
                      ) : (
                        <>
                          Dipakai <strong className="tabular-nums">{k.lowongan}</strong> lowongan
                        </>
                      )}
                      {terbit > 0 && ` · ${terbit} versi`}
                    </p>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <button onClick={() => bacaNaskahIni(k)} className={tombolKecil}>
                        Preview
                      </button>

                      {draft ? (
                        <button onClick={() => bukaPenyunting(draft)} className={tombolKecil}>
                          Sunting draf
                        </button>
                      ) : (
                        <button
                          onClick={async () => {
                            const out = await panggil(
                              '/api/hrd/screening/naskah',
                              {
                                method: 'POST',
                                body: JSON.stringify({ action: 'VERSI', akarId: k.akarId }),
                              },
                              `versi-${k.akarId}`,
                            );
                            if (out && typeof out.id === 'string') {
                              const sumber = versiBerlaku(k);
                              if (sumber) {
                                setLihatAkar(null);
                                setSunting(out.id);
                                setDraf(drafDari(sumber));
                                setPratinjau(false);
                                setKabar(
                                  'Draf baru dibuat, disalin dari versi yang berlaku. Versi lama tidak berubah.',
                                );
                              }
                            }
                          }}
                          disabled={busy !== null}
                          className={tombolKecil}
                        >
                          Buat versi baru
                        </button>
                      )}

                      {/* Membuang SELURUH naskah, semua versinya sekaligus.
                          Tombolnya di kartu — bukan di bidang kanan — karena yang
                          dibuang keluarganya, bukan versi yang sedang dibaca; di
                          sebelah pemilih versi ia terbaca sebagai "hapus yang ini". */}
                      <button
                        onClick={() => setBuang(k)}
                        disabled={busy !== null}
                        className="rounded-lg px-2.5 py-1 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                      >
                        Hapus naskah
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          {/* ------------------------------------------------- KANAN: pratinjau */}
          <div className="lg:sticky lg:top-4">
            {keluargaDibaca && versiDibaca ? (
              <Panel>
                <PanelHead
                  judul={keluargaDibaca.judul || '(belum diberi judul)'}
                  hitung={
                    versiDibaca.terbitPada === null
                      ? 'draf — belum bisa dibuka kandidat'
                      : versiDibaca.dipakai
                        ? `versi ${versiDibaca.versi} — inilah yang diterima kandidat`
                        : `versi ${versiDibaca.versi} — versi lama`
                  }
                >
                  <button onClick={() => setLihatAkar(null)} className={tombolKecil}>
                    Tutup
                  </button>
                </PanelHead>

                {/* Pemilih versi. Ada supaya HRD bisa membaca naskah lama apa adanya —
                    pertanyaan "apa yang sebenarnya disetujui orang ini" datang
                    berbulan-bulan setelah versinya diganti. */}
                <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 bg-slate-50/60 px-5 py-3">
                  <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Versi
                  </span>
                  {keluargaDibaca.versi.map((v) => {
                    const aktif = v.id === versiDibaca.id;
                    return (
                      <button
                        key={v.id}
                        onClick={() => setLihatVersi(v.id)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                          aktif
                            ? 'bg-brand-600 text-white'
                            : 'bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {v.versi === null ? 'Draf' : `${v.versi}`}
                        {v.dipakai && <span className="ml-1">•</span>}
                      </button>
                    );
                  })}

                  <span className="ml-auto flex flex-wrap items-center gap-1.5">
                    {versiDibaca.terbitPada !== null && !versiDibaca.dipakai && (
                      <button
                        onClick={async () => {
                          const out = await panggil(
                            `/api/hrd/screening/naskah/${versiDibaca.id}`,
                            { method: 'POST', body: JSON.stringify({ action: 'PAKAI' }) },
                            `pakai-${versiDibaca.id}`,
                          );
                          if (out) setKabar(`Kembali memakai versi ${out.versi}.`);
                        }}
                        disabled={busy !== null}
                        className={tombolKecil}
                      >
                        Berlakukan versi ini
                      </button>
                    )}
                    {versiDibaca.terbitPada === null && (
                      <button onClick={() => bukaPenyunting(versiDibaca)} className={tombolKecil}>
                        Sunting draf
                      </button>
                    )}

                    {/* Hapus per VERSI, bukan hanya draf. Yang menghalangi bukan
                        "sudah terbit atau belum" melainkan apakah ada rujukan
                        yang putus — dan itu diperiksa server, bukan di sini.
                        Tombolnya sengaja tetap muncul walau nanti ditolak:
                        alasannya (berapa orang sudah menyetujui, lowongan mana
                        yang memakainya) justru yang perlu dibaca HRD. */}
                    <button
                      onClick={() => setHapus(versiDibaca)}
                      disabled={busy !== null}
                      className="rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      Hapus versi
                    </button>
                  </span>
                </div>

                <p className="border-b border-slate-100 px-5 py-2 text-xs text-slate-500">
                  {versiDibaca.terbitPada
                    ? `Terbit ${waktuTampil(versiDibaca.terbitPada)}`
                    : `Draf, terakhir disimpan ${waktuTampil(versiDibaca.diubahPada)}`}
                  {versiDibaca.persetujuan > 0 &&
                    ` · ${versiDibaca.persetujuan} kandidat menyetujui versi ini`}
                  {versiDibaca.disusunOleh && ` · disusun ${versiDibaca.disusunOleh}`}
                </p>

                <div className="max-h-[34rem] overflow-y-auto">
                  <Pratinjau draf={drafDari(versiDibaca)} isianBaku={isianBaku} />
                </div>
              </Panel>
            ) : (
              <Panel>
                <div className="px-5 py-16 text-center">
                  <p className="text-sm font-medium text-slate-600">
                    Pilih satu naskah di sebelah kiri.
                  </p>
                  <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
                    Isinya muncul di sini persis seperti yang akan dibaca kandidat — termasuk tebal,
                    miring, dan perataannya.
                  </p>
                </div>
              </Panel>
            )}
          </div>
        </div>
      )}

      {/* ------------------------------------------------ JENDELA: penyunting draf
          Penyuntingnya jendela, bukan bidang di halaman. Menyusun naskah adalah
          satu pekerjaan utuh yang menuntut seluruh perhatian: selama mengetik,
          daftar naskah lain di belakangnya tidak menambah satu keterangan pun,
          sedangkan lebarnya yang terpotong bidang kiri justru mempersempit tempat
          membaca kalimat panjang. */}
      {sunting && draf && (
        <Modal
          tutup={() => {
            setSunting(null);
            setDraf(null);
          }}
          label="Draf naskah ketentuan"
        >
          <Panel className="border-brand-300">
            <PanelHead judul="Draf naskah" hitung="belum bisa dibuka kandidat">
              <button onClick={() => setPratinjau((v) => !v)} className={tombolKecil}>
                {pratinjau ? 'Kembali menyunting' : 'Pratinjau'}
              </button>
            </PanelHead>

            {masalah.length > 0 && (
              <div className="border-b border-amber-200 bg-amber-50 px-5 py-3">
                <p className="text-sm font-semibold text-amber-900">
                  Belum bisa diterbitkan — {masalah.length} hal perlu dibereskan:
                </p>
                <ul className="mt-1.5 space-y-0.5 text-sm text-amber-900">
                  {masalah.map((m, i) => (
                    <li key={i}>• {m.pesan}</li>
                  ))}
                </ul>
              </div>
            )}

            {pratinjau ? (
              <Pratinjau draf={draf} isianBaku={isianBaku} />
            ) : (
              <div className="space-y-4 px-5 py-5">
                <div>
                  <label className={labelIsian} htmlFor="judul-naskah">
                    Judul naskah
                  </label>
                  <input
                    id="judul-naskah"
                    value={draf.judul}
                    onChange={(e) => setDraf({ ...draf, judul: e.target.value })}
                    maxLength={200}
                    placeholder="Ketentuan Awal Kerja — Staff"
                    className={`mt-1 ${kotakIsian}`}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Inilah yang Anda baca saat memilih naskah di halaman <strong>Lowongan</strong>.
                    Sebutkan untuk siapa naskah ini — “Ketentuan 2” tidak bisa dibedakan dari yang
                    lain enam bulan lagi.
                  </p>
                </div>

                <div>
                  <label className={labelIsian} htmlFor="naskah">
                    Isi naskah
                  </label>

                  <BilahNaskah
                    kotak={kotakNaskah}
                    ubah={(naskah) => setDraf({ ...draf, naskah })}
                  />

                  <textarea
                    ref={kotakNaskah}
                    id="naskah"
                    value={draf.naskah}
                    onChange={(e) => setDraf({ ...draf, naskah: e.target.value })}
                    rows={14}
                    maxLength={20000}
                    placeholder="Tuliskan naskah lengkap yang akan disetujui pelamar."
                    className={`${kotakIsian} rounded-t-none font-mono text-[13px] leading-relaxed`}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Yang tersimpan tetap <strong>teks, bukan HTML</strong> — tombol di atas cuma
                    menaruh penanda seperti <code className="text-slate-600">**tebal**</code> yang
                    diterjemahkan aplikasi saat ditampilkan. Boleh ditempel langsung dari Word; yang
                    ikut cuma tulisannya, bukan formatnya. Lihat hasilnya di{' '}
                    <strong>Pratinjau</strong>.{' '}
                    <span className="tabular-nums">
                      {draf.naskah.length.toLocaleString('id-ID')}
                    </span>{' '}
                    huruf.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelIsian} htmlFor="setuju">
                      Tombol setuju
                    </label>
                    <input
                      id="setuju"
                      value={draf.labelSetuju}
                      onChange={(e) => setDraf({ ...draf, labelSetuju: e.target.value })}
                      maxLength={120}
                      className={`mt-1 ${kotakIsian}`}
                    />
                  </div>
                  <div>
                    <label className={labelIsian} htmlFor="tolak">
                      Tombol tidak bersedia
                    </label>
                    <input
                      id="tolak"
                      value={draf.labelTolak}
                      onChange={(e) => setDraf({ ...draf, labelTolak: e.target.value })}
                      maxLength={120}
                      className={`mt-1 ${kotakIsian}`}
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      Harus ada. Pilihan yang cuma satu arah bukan persetujuan.
                    </p>
                  </div>
                </div>

                <div>
                  <label className={labelIsian} htmlFor="selesai">
                    Kalimat penutup setelah kandidat mengirim
                  </label>
                  <textarea
                    id="selesai"
                    value={draf.pesanSelesai}
                    onChange={(e) => setDraf({ ...draf, pesanSelesai: e.target.value })}
                    rows={3}
                    maxLength={2000}
                    className={`mt-1 ${kotakIsian}`}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Jangan menjanjikan link tes langsung terkirim — jawabannya ditinjau dulu.
                  </p>
                </div>
              </div>
            )}

            {/* TIGA tombol, dan urutannya dari yang paling tidak berakibat.
                "Simpan draf" tidak mengubah apa pun di luar layar ini;
                "Terbitkan" membekukan; "Terbitkan & berlakukan" membuat seluruh
                kandidat lowongan yang memakai naskah ini langsung menerimanya. */}
            <div className="space-y-3 border-t border-slate-100 px-5 py-4">
              <div className="flex flex-wrap items-center justify-end gap-2">
                <span className="mr-auto text-xs text-slate-400">
                  {versiPer.get(sunting)
                    ? `Terakhir disimpan ${waktuTampil(versiPer.get(sunting)!.diubahPada)}`
                    : 'Belum pernah disimpan'}
                </span>

                <button
                  onClick={() => simpan('SIMPAN')}
                  disabled={busy !== null}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  {busy === 'simpan' ? 'Menyimpan…' : 'Simpan draf'}
                </button>

                <button
                  onClick={() => simpan('TERBIT')}
                  disabled={busy !== null || masalah.length > 0}
                  title={
                    masalah.length > 0
                      ? 'Masih ada yang perlu dibereskan — daftarnya di atas.'
                      : 'Dibekukan dan diberi nomor versi, tapi kandidat masih menerima versi yang berlaku sekarang.'
                  }
                  className="rounded-lg border border-brand-600 px-3 py-2 text-sm font-semibold text-brand-700 transition hover:bg-brand-50 disabled:opacity-50"
                >
                  Terbitkan
                </button>

                <button
                  onClick={() => simpan('TERBIT_BERLAKU')}
                  disabled={busy !== null || masalah.length > 0}
                  title={
                    masalah.length > 0
                      ? 'Masih ada yang perlu dibereskan — daftarnya di atas.'
                      : 'Sejak ditekan, inilah naskah yang diterima kandidat.'
                  }
                  className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
                >
                  {busy === 'terbit' ? 'Menerbitkan…' : 'Terbitkan & berlakukan'}
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-500">
                  <strong>Terbitkan</strong> membekukan naskahnya tanpa mengubah apa yang diterima
                  kandidat — berguna untuk menyiapkan naskah pengganti lebih dulu. Yang menggantinya
                  tombol <strong>Berlakukan versi ini</strong>, kapan pun.
                </p>
                <button
                  onClick={() =>
                    setHapus(
                      versiPer.get(sunting) ?? {
                        id: sunting,
                        versi: null,
                        judul: draf.judul,
                        naskah: draf.naskah,
                        labelSetuju: draf.labelSetuju,
                        labelTolak: draf.labelTolak,
                        pesanSelesai: draf.pesanSelesai,
                        terbitPada: null,
                        dipakai: false,
                        disusunOleh: null,
                        diubahPada: new Date().toISOString(),
                        persetujuan: 0,
                      },
                    )
                  }
                  disabled={busy !== null}
                  className="shrink-0 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                >
                  Buang draf
                </button>
              </div>
            </div>
          </Panel>
        </Modal>
      )}

      {/* ------------------------------------------------ JENDELA: hapus versi */}
      {hapus && (
        <Modal tutup={() => setHapus(null)} label="Hapus versi naskah">
          <div className="space-y-4 rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="font-semibold text-slate-900">
              {hapus.versi === null ? 'Buang draf ini?' : `Hapus versi ${hapus.versi}?`}
            </h2>

            <p className="text-sm text-slate-600">
              {hapus.judul || '(belum diberi judul)'} —{' '}
              {hapus.versi === null
                ? 'draf belum pernah terbit.'
                : `terbit ${hapus.terbitPada ? waktuTampil(hapus.terbitPada) : '—'}.`}
            </p>

            {hapus.persetujuan > 0 && (
              <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <strong>{hapus.persetujuan} kandidat sudah menyetujui versi ini.</strong> Server akan
                menolak menghapusnya. Naskah yang mereka baca harus tetap bisa dibuka — itulah yang
                membuktikan apa yang mereka setujui.
              </p>
            )}

            {hapus.dipakai && hapus.persetujuan === 0 && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                Ini versi yang <strong>sedang berlaku</strong>. Setelah dihapus, versi terbit
                tertinggi yang tersisa otomatis menggantikannya. Kalau tidak ada yang tersisa,
                naskah ini tidak punya versi berlaku sama sekali dan tautan screening yang
                memakainya berhenti bisa diterbitkan.
              </p>
            )}

            <p className="text-sm text-slate-500">Penghapusan ini tidak bisa dibatalkan.</p>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setHapus(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-500 underline"
              >
                Batal
              </button>
              <button
                onClick={() => hapusVersi(hapus)}
                disabled={busy !== null}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {busy?.startsWith('hapus-') ? 'Menghapus…' : 'Hapus'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* --------------------------------------- JENDELA: buang seluruh naskah */}
      {buang && (
        <Modal tutup={() => setBuang(null)} label="Hapus naskah">
          <div className="space-y-4 rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="font-semibold text-slate-900">
              Hapus “{buang.judul || '(belum diberi judul)'}” beserta semua versinya?
            </h2>

            {/* Yang menentukan hapus atau arsip adalah keadaannya, bukan pilihan
                HRD — jadi yang ditampilkan di sini bukan pertanyaan, melainkan
                apa yang akan terjadi. */}
            {(() => {
              const disetujui = buang.versi.reduce((n, v) => n + v.persetujuan, 0);
              return disetujui > 0 ? (
                <p className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
                  <strong>{disetujui} kandidat sudah menyetujui naskah ini,</strong> jadi naskahnya
                  tidak dihapus — hanya dikeluarkan dari pustaka. Jawaban yang sudah masuk tetap
                  bisa dibuka apa adanya, lengkap dengan naskah yang mereka baca. Yang hilang cuma
                  tempatnya di daftar ini dan pilihannya di halaman <strong>Lowongan</strong>.
                </p>
              ) : (
                <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                  Belum ada kandidat yang menyetujui naskah ini, jadi{' '}
                  <strong>
                    {buang.versi.length} versinya benar-benar dihapus dan tidak bisa dikembalikan
                  </strong>
                  .
                </p>
              );
            })()}

            {buang.lowongan > 0 && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <strong>{buang.lowongan} lowongan memakai naskah ini</strong> dan akan dilepaskan.
                Lowongan itu jadi tanpa naskah, dan tautan screening-nya{' '}
                <strong>berhenti bisa diterbitkan</strong> sampai dipilihkan naskah lain di halaman{' '}
                <strong>Lowongan</strong>. Namanya kami sebutkan setelah ini.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setBuang(null)}
                className="rounded-lg px-3 py-2 text-sm text-slate-500 underline"
              >
                Batal
              </button>
              <button
                onClick={() => buangNaskah(buang)}
                disabled={busy !== null}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50"
              >
                {busy?.startsWith('buang-') ? 'Memproses…' : 'Hapus naskah'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Jendela "Tambah naskah". Judulnya ditanyakan DI MUKA, bukan dibiarkan
          kosong lalu diisi di penyunting: naskah tanpa judul cuma bisa disebut
          "(belum diberi judul)" di daftar dan di halaman Lowongan, dan yang
          harus memilihnya di sana tidak punya cara membedakan dua di antaranya. */}
      {tambah && (
        <Modal tutup={() => setTambah(false)} label="Tambah naskah">
          <div className="space-y-4 rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="font-semibold text-slate-900">Tambah naskah ketentuan</h2>

            <p className="text-sm text-slate-600">
              Naskah baru dimulai dari <strong>kosong</strong>, bukan disalin dari yang sudah ada —
              untuk itu tombolnya <strong>Buat versi baru</strong> pada naskah yang bersangkutan.
            </p>

            <div>
              <label className={labelIsian} htmlFor="judul-baru">
                Judul naskah
              </label>
              <input
                id="judul-baru"
                value={judulBaru}
                onChange={(e) => setJudulBaru(e.target.value)}
                maxLength={200}
                autoFocus
                placeholder="Ketentuan Awal Kerja — Staff"
                className={`mt-1 ${kotakIsian}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && judulBaru.trim() !== '' && busy === null) tambahNaskah();
                }}
              />
              <p className="mt-1 text-xs text-slate-500">
                Sebutkan untuk siapa naskah ini. Judul inilah yang Anda baca saat memilih naskah di
                halaman <strong>Lowongan</strong> — “Ketentuan 2” tidak bisa dibedakan dari yang
                lain enam bulan lagi.
              </p>
            </div>

            <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
              Yang dibuat di sini masih <strong>draf</strong>: belum bisa dibuka kandidat mana pun,
              dan belum terpasang di lowongan mana pun. Keduanya butuh langkah tersendiri —
              Terbitkan di sini, lalu pilih naskahnya di halaman Lowongan.
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                onClick={() => setTambah(false)}
                className="rounded-lg px-3 py-2 text-sm text-slate-500 underline"
              >
                Batal
              </button>
              <button
                onClick={tambahNaskah}
                disabled={busy !== null || judulBaru.trim() === ''}
                title={judulBaru.trim() === '' ? 'Beri judul dulu.' : undefined}
                className={tombolUtama}
              >
                {busy === 'baru' ? 'Membuat…' : 'Buat draf'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

/**
 * Bilah tombol susunan di atas kotak naskah.
 *
 * Tombolnya TIDAK menyimpan keadaan sendiri. Ia membaca sorotan dari kotaknya,
 * menyerahkan olah teksnya ke `naskah-format.ts` yang murni, lalu memasang
 * hasilnya kembali. Kalau bilah ini menyimpan "sedang tebal" sendiri, keadaan
 * itu akan menyimpang begitu HRD menyunting langsung di kotaknya — dan yang
 * terlihat cuma tombol yang menyala padahal tulisannya tidak tebal.
 *
 * Sorotan dikembalikan lewat `requestAnimationFrame` karena React baru menulis
 * nilai barunya ke kotak setelah render berikutnya; memasang sorotan sebelum
 * itu akan mengenai tulisan yang lama.
 */
function BilahNaskah({
  kotak,
  ubah,
}: {
  kotak: React.RefObject<HTMLTextAreaElement>;
  ubah: (naskah: string) => void;
}) {
  function terapkan(olah: (teks: string, mulai: number, selesai: number) => HasilSunting) {
    const el = kotak.current;
    if (!el) return;

    const hasil = olah(el.value, el.selectionStart, el.selectionEnd);
    ubah(hasil.teks);

    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(hasil.mulai, hasil.selesai);
    });
  }

  const gaya = (penanda: '**' | '_') => () => terapkan((t, a, b) => ubahGaya(t, a, b, penanda));
  const rata = (r: RataNaskah) => () => terapkan((t, a, b) => ubahRata(t, a, b, r));

  const tombol =
    'rounded px-2 py-1 text-xs font-semibold text-slate-600 transition hover:bg-white hover:text-slate-900';

  return (
    <div className="mt-1 flex flex-wrap items-center gap-0.5 rounded-t-lg border border-b-0 border-slate-300 bg-slate-50 px-2 py-1.5">
      <button type="button" onClick={gaya('**')} className={`${tombol} font-bold`} title="Tebal">
        B
      </button>
      <button type="button" onClick={gaya('_')} className={`${tombol} italic`} title="Miring">
        I
      </button>

      <span className="mx-1 h-4 w-px bg-slate-300" aria-hidden />

      <button type="button" onClick={rata('KIRI')} className={tombol} title="Rata kiri">
        Kiri
      </button>
      <button type="button" onClick={rata('TENGAH')} className={tombol} title="Rata tengah">
        Tengah
      </button>
      <button type="button" onClick={rata('KANAN')} className={tombol} title="Rata kanan">
        Kanan
      </button>
      <button
        type="button"
        onClick={rata('RATA')}
        className={tombol}
        title="Rata kiri-kanan (justify)"
      >
        Kiri-kanan
      </button>

      <span className="ml-auto text-[11px] text-slate-400">
        menekan tombol yang sedang berlaku akan melepasnya
      </span>
    </div>
  );
}

/**
 * Tampilan naskah seperti yang dilihat kandidat.
 *
 * Ada supaya naskah yang keliru susunannya ditemukan HRD, bukan orang luar yang
 * sedang dinilai. Kotaknya sengaja MATI — ini pratinjau, bukan form yang bisa
 * diisi.
 *
 * SENGAJA bukan komponen yang sama dengan halaman kandidat: perubahan kecil pada
 * layar HRD tidak boleh merembet ke halaman yang dibaca pelamar. Yang dipakai
 * bersama hanya `NaskahTampil` — cara membaca naskahnya, dan itu memang wajib
 * sama persis.
 */
function Pratinjau({
  draf,
  isianBaku,
}: {
  draf: Draf;
  isianBaku: { label: string; keterangan: string }[];
}) {
  const mati =
    'mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-400';

  return (
    <div className="bg-brand-50/40 px-5 py-6">
      <p className="mb-4 text-xs uppercase tracking-wide text-slate-400">
        Pratinjau — kotaknya tidak bisa diisi di sini. Pertanyaan tambahan datang dari form yang
        dipilih di halaman Lowongan.
      </p>

      <div className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold text-slate-900">{draf.judul || '(judul kosong)'}</h2>

        {/* Penampil yang SAMA dengan halaman kandidat. Gunanya pratinjau adalah
            memperlihatkan apa yang akan dibaca pelamar; penampil sendiri di
            sini pasti berselisih suatu hari, dan yang menemukan selisihnya
            adalah pelamar — bukan HRD yang masih bisa memperbaikinya. */}
        {draf.naskah.trim() === '' ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-400">
            (naskah ketentuan masih kosong)
          </div>
        ) : (
          <NaskahTampil
            naskah={draf.naskah.trim()}
            className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700"
          />
        )}

        <div className="space-y-3">
          {isianBaku.map((i) => (
            <div key={i.label}>
              <span className="text-sm font-medium text-slate-700">{i.label}</span>
              <div className={mati}>—</div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          <span className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white opacity-60">
            {draf.labelSetuju || '(tombol setuju belum diberi tulisan)'}
          </span>
          <span className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-500">
            {draf.labelTolak || '(tombol tidak bersedia belum diberi tulisan)'}
          </span>
        </div>

        {draf.pesanSelesai.trim() && (
          <p className="rounded-xl border border-dashed border-slate-300 p-3 text-sm text-slate-500">
            <strong className="text-slate-600">Setelah mengirim:</strong> {draf.pesanSelesai}
          </p>
        )}
      </div>
    </div>
  );
}
