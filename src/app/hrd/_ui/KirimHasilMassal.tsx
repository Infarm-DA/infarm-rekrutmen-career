'use client';

import { useEffect, useMemo, useState } from 'react';
import Modal from './Modal';
import { Bagian, Kaki, Kepala, Lipat, SebabMati, YangAkanTerjadi, tombolJendela, DaftarBagian, Info, KELAS_TAUTAN_JENDELA } from './PolaJendela';
import { PenegasanKuat, TanyaKaki } from './PenegasanTingkat';
import { tingkatKirimHasil } from '@/lib/penegasan';
import {
  LABEL_BAGIAN_PENDEK,
  periksaHari,
  rencanaKirimMassal,
  terimaHasilTes,
  type KandidatMassal,
  type TerimaHasil,
} from '@/lib/hasil-user';
import { PESAN_GAGAL_MEMUAT, PESAN_KONEKSI_PUTUS } from '@/lib/galat-klien';
import { useTahanKeluar } from './useTahanKeluar';
import { BulatanInisial, PilihMasaBerlaku, TanpaUser, TAUTAN_PENGATURAN_LOWONGAN } from './KirimHasilBersama';
import { fetchAtauGagal } from '@/lib/fetch-aman';
import { useBatasWaktu } from './BatasWaktuKonteks';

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
  const batasWaktu = useBatasWaktu();
  const [hari, setHari] = useState(batasWaktu.tautanUser);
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
      const res = await fetchAtauGagal('/api/hrd/hasil-massal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionIds }),
      }, PESAN_KONEKSI_PUTUS);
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

  // Sebab tombol utama mati (pola 6) — syaratnya sama dengan `bolehKirim`.
  const sebabMati = maju
    ? null
    : !ringkasan
      ? null
      : ringkasan.users.length === 0
        ? 'Lowongan ini belum punya user.'
        : pilihUser.length === 0
          ? 'Centang minimal satu user.'
          : masalahHari
            ? masalahHari
            : rencana && rencana.kirim.length === 0
              ? 'Tidak ada hasil baru untuk dikirim.'
              : null;

  const sub = `${sessionIds.length} kandidat${ringkasan?.lowongan ? ` · ${ringkasan.lowongan}` : ''}`;

  return (
    <>
      <Modal tutup={tutupAman} label="Kirim hasil ke user" lebar="kerja" tinggiTetap tahan={maju !== null}>
        <Kepala judul="Kirim hasil ke user" sub={sub} tutup={tutupAman} />

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-7 py-5">
          {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-meta text-jendela-merah">{error}</p>}

          {!ringkasan && !error && <p className="text-meta text-jendela-abu">Memuat ringkasan…</p>}

          {ringkasan && kabar && (
            <ul className="space-y-1 text-meta">
              {kabar.map((b, i) => (
                <li key={i} className={b.startsWith('✓') ? 'text-jendela-hijau' : 'text-jendela-merah'}>
                  {b}
                </li>
              ))}
            </ul>
          )}

          {ringkasan && !kabar && (
            <>
              <DaftarBagian>
              <Bagian
                nomor={1}
                judul="Pilih user penerima"
                inti="Tiap kandidat dikirim dalam surat sendiri. Bagian yang boleh dibaca mengikuti “Terima hasil” tiap user."
              >
                {ringkasan.users.length === 0 ? (
                  <TanpaUser />
                ) : (
                  <ul className="space-y-2.5">
                    {ringkasan.users.map((u) => {
                      const dicentang = pilihUser.includes(u.id);
                      const terima =
                        (
                          [
                            u.terimaPrescreening && LABEL_BAGIAN_PENDEK.PRESCREENING,
                            terimaHasilTes(u) && 'Hasil tes',
                          ].filter(Boolean) as string[]
                        ).join(', ') || 'tidak ada';
                      return (
                        <li key={u.id}>
                          {/* Bentuk kartu sama dengan J01 per kandidat. "Boleh
                              dibaca" di sini teks, bukan chip: massal memakai
                              "Terima hasil" tiap user apa adanya (Tahap H2). */}
                          <label
                            className={`flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 rounded-xl ${
                              dicentang
                                ? 'border-2 border-jendela-hijau bg-jendela-kartu-aktif px-[15px] py-[13px]'
                                : 'border border-jendela-garis-kartu bg-white px-4 py-3.5'
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="h-[18px] w-[18px] shrink-0 accent-jendela-hijau"
                              checked={dicentang}
                              onChange={(e) =>
                                setPilihUser((s) => (e.target.checked ? [...s, u.id] : s.filter((x) => x !== u.id)))
                              }
                            />
                            <BulatanInisial nama={u.nama} nyala={dicentang} />
                            <span className="min-w-0 flex-1">
                              <span className="block text-dasar font-medium text-jendela-teks">{u.nama}</span>
                              <span className="block break-all text-meta text-jendela-abu">
                                {u.email}
                                {u.peran && ` · ${u.peran}`}
                              </span>
                            </span>
                            <span className="shrink-0 text-meta text-jendela-abu">Boleh dibaca: {terima}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {ringkasan.users.length > 0 && (
                  <a
                    href={TAUTAN_PENGATURAN_LOWONGAN}
                    target="_blank"
                    rel="noopener"
                    className={`mt-3 inline-block ${KELAS_TAUTAN_JENDELA}`}
                  >
                    + Tambah user di Pengaturan lowongan ↗
                  </a>
                )}
              </Bagian>

              {ringkasan.users.length > 0 && (
                <Bagian nomor={2} judul="Link baru berlaku" kanan={<PilihMasaBerlaku hari={hari} ubah={setHari} />}>
                  <Info className="m-0">Kalau ada hasil baru, kirim lagi dari sini dengan link yang sama.</Info>
                  {masalahHari && <p className="mt-1 text-meta text-jendela-merah">{masalahHari}</p>}
                </Bagian>
              )}
              </DaftarBagian>

              {rencana && ringkasan.users.length > 0 && (
                <YangAkanTerjadi>
                  <li>
                    <strong>{rencana.jumlahSurat} surat</strong> untuk <strong>{rencana.kirim.length} kandidat</strong>
                    , satu surat per kandidat per user.
                  </li>
                  {rencana.kirim.map((k) => (
                    <li key={k.sessionId} className="break-words text-jendela-abu">
                      <strong className="text-jendela-teks">{k.nama}</strong> →{' '}
                      {k.userIds
                        .map((id) => {
                          const u = ringkasan.users.find((x) => x.id === id);
                          const b = (k.bagian[id] ?? []).map((x) => LABEL_BAGIAN_PENDEK[x]).join(', ');
                          return `${u?.nama ?? id} (${b})`;
                        })
                        .join(' · ')}
                    </li>
                  ))}
                  {rencana.dilewati.length > 0 && (
                    <li>
                      <Lipat ringkas={`${rencana.dilewati.length} kandidat dilewati — tidak dikirimi apa pun`}>
                        <ul className="space-y-0.5">
                          {rencana.dilewati.map((d) => (
                            <li key={d.nama} className="text-meta text-jendela-abu">
                              <strong className="text-jendela-teks">{d.nama}</strong> — {d.alasan}
                            </li>
                          ))}
                        </ul>
                      </Lipat>
                    </li>
                  )}
                  {/* Surat hasil ke user tidak bertembusan (lihat kirimHasilKeUser di mailer.ts). */}
                  <li className="text-jendela-abu">HRD tidak menerima salinan surat ini.</li>
                </YangAkanTerjadi>
              )}
            </>
          )}
        </div>

        <Kaki>
          {tanya && rencana && tingkatKirimHasil(rencana.jumlahSurat) === 1 ? (
            // Tingkat 1 di kaki (putaran 6): ≤ 20 email.
            <TanyaKaki
              pertanyaan={`Kirim ${rencana.jumlahSurat} surat hasil ke user?`}
              keterangan={`Kandidat: ${rencana.kirim.map((k) => k.nama).join(', ')}.${rencana.dilewati.length > 0 ? ` ${rencana.dilewati.length} dilewati.` : ''} Surat tidak bisa ditarik.`}
              labelYa="Ya, kirim"
              onBatal={() => setTanya(false)}
              onYa={() => void kirim()}
            />
          ) : (
          <>
          {maju ? (
            <span className="mr-auto text-meta text-jendela-abu">
              Mengirim {maju.selesai}/{maju.total}… {PESAN_TAHAN}
            </span>
          ) : (
            !kabar && <SebabMati>{sebabMati}</SebabMati>
          )}
          <button type="button" onClick={tutupAman} disabled={maju !== null} className={tombolJendela('sekunder')}>
            {kabar ? 'Tutup' : 'Batal'}
          </button>
          {!kabar && (
            <button
              type="button"
              disabled={!bolehKirim}
              onClick={() => setTanya(true)}
              className={tombolJendela('utama')}
            >
              Kirim {rencana?.jumlahSurat ?? 0} surat
            </button>
          )}
          </>
          )}
        </Kaki>
      </Modal>

      {/* Lebih dari 20 email = TINGKAT 2 (mockup PenegasanDaftar). */}
      {tanya && rencana && tingkatKirimHasil(rencana.jumlahSurat) === 2 && (
        <PenegasanKuat
          judul="Kirim hasil ke user?"
          daftar={penerima.map((p) => (
            <>
              <span className="font-semibold">{p.nama}</span>{p.email ? <span className="break-all text-jendela-abu"> &lt;{p.email}&gt;</span> : null}
            </>
          ))}
          akibat={
            <>
              {rencana.jumlahSurat} surat berangkat (satu per kandidat × user) dan <strong>tidak bisa ditarik</strong>. Kandidatnya:{' '}
              {rencana.kirim.map((k) => k.nama).join(', ')}.{rencana.dilewati.length > 0 ? ` ${rencana.dilewati.length} dilewati.` : ''}
            </>
          }
          centang={`Saya sudah memeriksa ${rencana.jumlahSurat} surat ini.`}
          labelYa="Ya, kirim sekarang"
          onBatal={() => setTanya(false)}
          onYa={() => void kirim()}
        />
      )}
    </>
  );
}
