'use client';

import { useEffect, useMemo, useState } from 'react';
import Modal, { KepalaModal } from './Modal';
import KonfirmasiKirim from './KonfirmasiKirim';
import {
  MAX_HARI,
  MIN_HARI,
  LABEL_BAGIAN_PENDEK,
  periksaHari,
  rencanaKirimMassal,
  terimaHasilTes,
  type KandidatMassal,
  type TerimaHasil,
} from '@/lib/hasil-user';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';
import { PESAN_GAGAL_MEMUAT, PESAN_KONEKSI_PUTUS } from '@/lib/galat-klien';
import { useTahanKeluar } from './useTahanKeluar';

/**
 * Mengirim hasil tes untuk BEBERAPA KANDIDAT sekaligus (16 September 2026).
 *
 * Keputusan HRD, beserta ketiga batasnya:
 *
 *   satu surat per kandidat        bukan satu surat berisi beberapa kandidat
 *   dikunci satu lowongan          penerimanya melekat pada lowongan
 *   yang sudah dikirimi dilewati   dasarnya apakah ada yang BARU
 *
 * ## Dua catatan lama yang dilewati jalur ini, dan itu disengaja
 *
 * **Tab Psikotes sengaja tidak punya tindakan massal** ("meninjau borongan
 * bukan meninjau"). Larangan itu soal **memutuskan nasib orang** tanpa membaca
 * hasilnya — dua belas orang diluluskan atau digugurkan tanpa satu pun angkanya
 * dibuka. Mengirim hasil bukan keputusan atas nasib siapa pun: yang membacanya
 * justru user departemen, dan HRD di situ meneruskan.
 *
 * **`PanelKirimUser` sengaja ditaruh di dalam jendela "Tinjau hasil"** karena
 * mengirim hasil diputuskan sesudah membacanya. Jalur ini memang melewati itu,
 * dan itulah yang ditukar dengan kecepatan. Keputusan HRD, 16 September 2026.
 *
 * Panel per-kandidat **tetap ada dan tidak berubah** — di sanalah pengiriman
 * yang menuntut pertimbangan dikerjakan.
 *
 * ## Satu permintaan per kandidat, berurutan
 *
 * Aturan yang sama dengan seluruh tindakan massal di halaman ini: dua belas
 * surat lewat SMTP dalam satu permintaan melewati batas umur function di
 * Vercel, dan yang terpotong di tengah meninggalkan sebagian orang bersurat
 * tanpa catatan. Yang gagal disebut NAMANYA — "3 dari 12 gagal" tanpa nama
 * berarti HRD menebak siapa yang perlu diulang.
 *
 * Batas kirim hosting bukan penghalang: 14 kandidat x 3 user = 42 surat,
 * sekitar 21% jatah satu jam (200). Lihat "Jebakan yang sudah ditemukan" di
 * `CLAUDE.md`.
 */

type UserBaris = { id: string; nama: string; email: string; peran: string | null } & TerimaHasil;

type Ringkasan = {
  lowongan: string | null;
  hariBawaan: number;
  users: UserBaris[];
  kandidat: KandidatMassal[];
};

type HasilSatu = { nama: string; email: string; terkirim: boolean; alasan: string | null };

export default function KirimHasilMassal({
  sessionIds,
  tutup,
  selesai,
}: {
  sessionIds: string[];
  tutup: () => void;
  /** Dipanggil sesudah pengiriman selesai, supaya daftarnya disegarkan. */
  selesai: (kabar: string) => void;
}) {
  const [ringkasan, setRingkasan] = useState<Ringkasan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pilihUser, setPilihUser] = useState<string[]>([]);
  const [hari, setHari] = useState(30);
  const [tanya, setTanya] = useState(false);
  const [maju, setMaju] = useState<{ selesai: number; total: number } | null>(null);
  // T017 (17 November 2026): perulangan kirim hidup di halaman ini. Menutup tab
  // atau pindah halaman dulu menghentikannya diam-diam — sekarang ditanyakan,
  // dan jendelanya tidak bisa ditutup selama mengirim (pola JendelaJadwal).
  const PESAN_TAHAN = 'Jangan tutup jendela ini sampai selesai.';
  useTahanKeluar(maju !== null, PESAN_TAHAN);
  const tutupAman = () => {
    if (maju === null) tutup();
  };
  const [kabar, setKabar] = useState<string[] | null>(null);

  useEffect(() => {
    let batal = false;
    void (async () => {
      const res = await fetch('/api/hrd/hasil-massal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionIds }),
      });
      const json = (await res.json().catch(() => ({}))) as Partial<Ringkasan> & {
        message?: string;
      };
      if (batal) return;
      if (!res.ok) {
        setError(json.message ?? PESAN_GAGAL_MEMUAT);
        return;
      }
      const data = json as Ringkasan;
      setRingkasan(data);
      setHari(data.hariBawaan);
      /**
       * SELURUH user dicentang lebih dulu, berbeda dari panel per-kandidat yang
       * hanya mencentang yang belum pernah dikirimi.
       *
       * Sebabnya: di sini "sudah pernah dikirimi" berbeda-beda tiap kandidat,
       * jadi tidak ada satu jawaban yang benar untuk seluruh daftar. Yang
       * menyaringnya bukan centangan melainkan `rencanaKirimMassal()`, yang
       * membuang pasangan kandidat x user yang memang tidak membawa apa-apa.
       */
      setPilihUser(data.users.map((u) => u.id));
    })();
    return () => {
      batal = true;
    };
  }, [sessionIds]);

  /**
   * Rencananya dihitung ULANG di layar tiap kali centangan user berubah,
   * memakai fungsi yang sama dengan yang dipakai server menyusun ringkasannya.
   * Bukan dua aturan — `hasil-user.ts` modul daun tanpa satu pun impor, jadi
   * layar dan server benar-benar membaca kode yang sama.
   */
  const rencana = useMemo(
    () =>
      ringkasan
        ? rencanaKirimMassal(
            ringkasan.kandidat,
            pilihUser,
            // Massal memakai "Terima hasil" tiap user apa adanya, tanpa matriks
            // per kandidat (Tahap H2). Pengecualian dikirim dari Tinjau hasil.
            Object.fromEntries(ringkasan.users.map((u) => [u.id, u])),
          )
        : null,
    [ringkasan, pilihUser],
  );

  const masalahHari = periksaHari(hari);
  const bolehKirim =
    !!rencana && rencana.kirim.length > 0 && pilihUser.length > 0 && !masalahHari && !maju;

  async function kirim() {
    if (!rencana || !ringkasan) return;
    setTanya(false);
    setError(null);
    setMaju({ selesai: 0, total: rencana.kirim.length });

    const baris: string[] = [];
    let surat = 0;

    for (const [i, k] of rencana.kirim.entries()) {
      const res = await fetch(`/api/hrd/sessions/${k.sessionId}/kirim-hasil`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userIds: k.userIds, hari, bagian: k.bagian }),
      }).catch(() => null);
      // T017: koneksi putus untuk satu kandidat dicatat lalu lanjut, bukan
      // melempar keluar dari perulangan tanpa ringkasan.
      const json = (res ? await res.json().catch(() => ({})) : { message: PESAN_KONEKSI_PUTUS }) as {
        message?: string;
        hasil?: HasilSatu[];
        gagal?: string[];
      };

      if (!res?.ok) {
        baris.push(`✗ ${k.nama}: ${json.message ?? 'pengiriman gagal'}`);
      } else {
        for (const h of json.hasil ?? []) {
          if (h.terkirim) {
            surat++;
            baris.push(`✓ ${k.nama} → ${h.nama} (${h.email})`);
          } else {
            baris.push(`✗ ${k.nama} → ${h.nama}: ${h.alasan ?? 'gagal'}`);
          }
        }
        for (const g of json.gagal ?? []) baris.push(`✗ ${k.nama} — ${g}`);
      }

      setMaju({ selesai: i + 1, total: rencana.kirim.length });
    }

    setMaju(null);
    setKabar(baris);
    selesai(`${surat} surat terkirim untuk ${rencana.kirim.length} kandidat.`);
  }

  const penerima = (ringkasan?.users ?? [])
    .filter((u) => pilihUser.includes(u.id))
    .map((u) => ({ nama: u.nama, email: u.email }));

  return (
    <>
      <Modal tutup={tutupAman} label="Kirim hasil ke user" tinggiTetap tahan={maju !== null}>
        <div className="flex h-full flex-col">
          <KepalaModal
            judul="Kirim hasil ke user"
            tutup={tutupAman}
            keterangan={
              ringkasan?.lowongan ? (
                <>
                  Lowongan <strong>{ringkasan.lowongan}</strong> · {sessionIds.length} kandidat
                  tercentang
                </>
              ) : (
                `${sessionIds.length} kandidat tercentang`
              )
            }
          />

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
            {error && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-meta text-rose-700">
                {error}
              </p>
            )}

            {!ringkasan && !error && (
              <p className="text-meta text-tinta-redup">Memuat ringkasan…</p>
            )}

            {ringkasan && kabar && (
              <ul className="space-y-1 text-meta">
                {kabar.map((b, i) => (
                  <li
                    key={i}
                    className={b.startsWith('✓') ? 'text-brand-800' : 'text-rose-700'}
                  >
                    {b}
                  </li>
                ))}
              </ul>
            )}

            {ringkasan && !kabar && (
              <>
                {ringkasan.users.length === 0 ? (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-meta text-amber-900">
                    Lowongan ini belum punya user. Tambahkan dulu di{' '}
                    <strong>Pengaturan lowongan → Rincian</strong>.
                  </p>
                ) : (
                  <>
                    <p className="text-label font-semibold uppercase tracking-label text-soil">
                      Penerima · {ringkasan.users.length} user lowongan ini
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {ringkasan.users.map((u) => (
                        <li key={u.id}>
                          <label className="flex items-start gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2">
                            <input
                              type="checkbox"
                              className="mt-0.5"
                              checked={pilihUser.includes(u.id)}
                              onChange={(e) =>
                                setPilihUser((s) =>
                                  e.target.checked ? [...s, u.id] : s.filter((x) => x !== u.id),
                                )
                              }
                            />
                            <span className="text-meta">
                              <strong className="text-tinta">{u.nama}</strong>
                              {u.peran ? (
                                <span className="text-tinta-redup"> · {u.peran}</span>
                              ) : null}
                              <br />
                              <span className="text-tinta-redup">{u.email}</span>
                              <br />
                              <span className="text-label text-tinta-redup">
                                Terima hasil:{' '}
                                {(
                                  [
                                    u.terimaPrescreening && LABEL_BAGIAN_PENDEK.PRESCREENING,
                                    terimaHasilTes(u) && 'Hasil tes',
                                  ].filter(Boolean) as string[]
                                ).join(', ') || 'tidak ada'}
                              </span>
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </>
                )}

                {rencana && (
                  <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2">
                    <p className="text-label font-semibold uppercase tracking-label text-soil">
                      Yang akan dikirim
                    </p>
                    <p className="mt-0.5 text-meta text-zinc-700">
                      <strong>{rencana.kirim.length} kandidat</strong> ·{' '}
                      <strong>{rencana.jumlahSurat} surat</strong>
                    </p>
                    {rencana.kirim.length > 0 && (
                      <ul className="mt-1 space-y-0.5">
                        {rencana.kirim.map((k) => (
                          <li key={k.sessionId} className="text-label leading-relaxed text-zinc-600">
                            <strong>{k.nama}</strong> —{' '}
                            {k.userIds
                              .map((id) => {
                                const u = ringkasan?.users.find((x) => x.id === id);
                                const b = (k.bagian[id] ?? []).map((x) => LABEL_BAGIAN_PENDEK[x]).join(', ');
                                return `${u?.nama ?? id} (${b})`;
                              })
                              .join(' · ')}
                          </li>
                        ))}
                      </ul>
                    )}

                    {rencana.dilewati.length > 0 && (
                      <>
                        <p className="mt-3 text-label font-semibold uppercase tracking-label text-soil">
                          Dilewati · {rencana.dilewati.length} orang
                        </p>
                        <ul className="mt-1 space-y-0.5">
                          {rencana.dilewati.map((d) => (
                            <li key={d.nama} className="text-label leading-relaxed text-zinc-600">
                              • <strong>{d.nama}</strong> — {d.alasan}
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </div>
                )}

                <label className="mt-4 flex items-center gap-2 text-meta text-zinc-600">
                  Link berlaku
                  <input
                    type="number"
                    min={MIN_HARI}
                    max={MAX_HARI}
                    value={hari}
                    onChange={(e) => setHari(Number(e.target.value))}
                    className={`${KELAS_ISIAN} w-20 text-meta`}
                  />
                  hari
                </label>
                {masalahHari && <p className="mt-1 text-label text-rose-700">{masalahHari}</p>}

                <p className="mt-3 text-label leading-relaxed text-tinta-redup">
                  Tiap kandidat dikirim dalam <strong>surat sendiri</strong>. Kalau ada hasil baru, kirim
                  lagi dari sini dengan link yang sama.
                </p>
              </>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-zinc-100 bg-zinc-50 px-6 py-4">
            <span className="text-meta text-tinta-redup">
              {maju ? `Mengirim ${maju.selesai}/${maju.total}… ${PESAN_TAHAN}` : ''}
            </span>
            <span className="flex gap-2">
              <button
                type="button"
                onClick={tutupAman}
                disabled={maju !== null}
                className={kelasTombol('sekunder', 'sedang')}
              >
                {kabar ? 'Tutup' : 'Batal'}
              </button>
              {!kabar && (
                <button
                  type="button"
                  disabled={!bolehKirim}
                  onClick={() => setTanya(true)}
                  className={kelasTombol('utama', 'sedang')}
                >
                  Kirim {rencana?.jumlahSurat ?? 0} surat
                </button>
              )}
            </span>
          </div>
        </div>
      </Modal>

      {tanya && rencana && (
        <KonfirmasiKirim
          judul={`Kirim hasil ${rencana.kirim.length} kandidat?`}
          jenisSurat="hasil tes ke user departemen"
          penerima={penerima}
          catatan={
            `${rencana.jumlahSurat} surat, satu per kandidat. ` +
            `Kandidatnya: ${rencana.kirim.map((k) => k.nama).join(', ')}.` +
            (rencana.dilewati.length > 0
              ? ` ${rencana.dilewati.length} orang dilewati dan tidak dikirimi apa pun.`
              : '')
          }
          labelLanjut="Ya, kirim sekarang"
          onBatal={() => setTanya(false)}
          onLanjut={() => void kirim()}
        />
      )}
    </>
  );
}
