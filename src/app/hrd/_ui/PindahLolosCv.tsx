'use client';

import { useState } from 'react';
import Modal from './Modal';
import { Lencana } from './Lencana';
import { kelasTombol } from './Tombol';
import { KELAS_ISIAN } from './Isian';
import { PilihPosisiKandidat, TerapkanPosisiSemua, posisiAwal, type KandidatPemetaan } from './PemilihLowonganKandidat';
import { bacaNomor } from '@/lib/whatsapp';
import { tujuanSetelahLolosCv, type PaketTahap } from '@/lib/tahap';
import { tabLamaranLabel } from '@/lib/labels';

/**
 * Pop-up "Pindahkan ke Lolos CV" (20 Oktober 2026, mockup
 * `Inbox-PindahLolosCV`). SATU komponen untuk tombol baris (1 kandidat) dan
 * tindakan massal (banyak) — menggantikan dua jendela "Tandai lolos CV" yang
 * dulu berbeda bentuk (yang massal mengenakan satu posisi ke semua orang).
 *
 * Empat hal yang jangan diubah tanpa membaca ini:
 *
 *  - **Posisi WAJIB per kandidat.** Pemetaan dilakukan SEKALI di sini; dari
 *    situlah SoW, prescreening, dan paket tes orang itu dibaca. Simpan mati
 *    selama masih ada yang kosong, dan menyebut berapa.
 *  - **Usulan dari subjek terisi lebih dulu dan DITANDAI** — tebakan yang
 *    tetap harus dilihat orang sebelum tombolnya ditekan.
 *  - **"Yang terjadi setelah disimpan" memakai `tujuanSetelahLolosCv()`** —
 *    aturan yang SAMA dengan perhitungan tab. Jendela yang menjanjikan
 *    "langsung ke Psikotes" untuk orang yang lalu muncul di Lolos CV adalah
 *    jendela yang berhenti dipercaya. `cek:tahap` menguncinya.
 *  - **Tidak mengirim apa pun.** "Lolos" hanya memindahkan (keputusan HRD
 *    bagian 2); tombol kirim ada di tab tujuan.
 */

export type KandidatPindah = KandidatPemetaan & { telepon: string | null };

export type LowonganPindah = {
  id: string;
  sebutan: string;
  isActive: boolean;
  memakai: PaketTahap;
  /** SoW PUSTAKA (judul naskah) — hanya dibaca untuk mode aplikasi. */
  sow: string | null;
  prescreening: string[];
  /**
   * Mode WhatsApp (T2.8, 22 Oktober 2026): yang menentukan bisa-tidaknya
   * prescreening dikirim adalah template lowongannya, dan SoW-nya tautan Google
   * Docs di Rincian lowongan (`{{sow}}`), bukan pustaka SoW.
   */
  adaTemplateWa: boolean;
  templatePrescreeningKurang: boolean;
  sowUrl: string | null;
};

export default function PindahLolosCv({
  kandidat,
  lowongan,
  tutup,
  simpan,
}: {
  kandidat: KandidatPindah[];
  lowongan: LowonganPindah[];
  tutup: () => void;
  /**
   * Menjalankan `LOLOS_CV` per kandidat (lewat `massal()` milik pemanggil —
   * satu permintaan per lamaran, berurutan, yang gagal disebut namanya).
   */
  simpan: (isian: { id: string; positionId: string; telepon: string | null }[]) => void;
}) {
  const [posisi, setPosisi] = useState<Record<string, string>>(
    Object.fromEntries(kandidat.map((k) => [k.id, posisiAwal(k)])),
  );
  const [telepon, setTelepon] = useState<Record<string, string>>(
    Object.fromEntries(kandidat.map((k) => [k.id, k.telepon ?? ''])),
  );
  const [semua, setSemua] = useState('');

  const kosong = kandidat.filter((k) => !posisi[k.id]).length;
  const sekarang = new Date();
  const lowonganPer = new Map(lowongan.map((l) => [l.id, l]));

  return (
    <Modal
      tutup={tutup}
      label="Pindahkan ke Lolos CV"
      tinggiTetap
      lebar={kandidat.length > 1 ? true : 'sedang'}
      judul="Pindahkan ke Lolos CV"
      keterangan={`${kandidat.length} kandidat · posisi dipetakan sekarang dan tidak ditanyakan lagi di tahap berikutnya`}
      keteranganKaki={
        kosong > 0 ? (
          <span className="font-semibold text-amber-800">{kosong} posisi belum dipilih</span>
        ) : (
          'Tidak ada pesan yang dikirim dari jendela ini.'
        )
      }
      kaki={
        <>
          <button onClick={tutup} className={kelasTombol('sekunder', 'sedang')}>
            Batal
          </button>
          <button
            onClick={() =>
              simpan(
                kandidat.map((k) => ({
                  id: k.id,
                  positionId: posisi[k.id],
                  telepon: telepon[k.id].trim() || null,
                })),
              )
            }
            disabled={kosong > 0}
            className={kelasTombol('utama', 'sedang')}
          >
            Simpan &amp; pindahkan {kandidat.length} kandidat
          </button>
        </>
      }
    >
      {/* Padding & guliran sudah dari IsiModal (prop `judul`) — yang kedua di
          sini dulu membuat jarak tepinya dobel (27 Oktober 2026). */}
      <div className="space-y-4">
        {lowongan.length === 0 && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
            Belum ada lowongan. Buka lowongannya dulu di Pengaturan lowongan — posisi wajib dipilih.
          </p>
        )}

        {kandidat.length > 1 && (
          <TerapkanPosisiSemua
            jumlah={kandidat.length}
            lowongan={lowongan}
            nilai={semua}
            ubah={setSemua}
            terapkan={() => setPosisi(Object.fromEntries(kandidat.map((k) => [k.id, semua])))}
          />
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse text-isi">
            <thead>
              <tr className="text-left text-label font-semibold uppercase tracking-kolom text-tinta-redup">
                <th className="w-[30%] border-b border-zinc-200 px-2 py-2">Kandidat &amp; subjek email</th>
                <th className="w-[40%] border-b border-zinc-200 px-2 py-2">
                  Posisi <span className="text-rose-600">*</span>
                </th>
                <th className="border-b border-zinc-200 px-2 py-2">
                  No. WhatsApp <span className="normal-case tracking-normal">(opsional)</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {kandidat.map((k) => {
                const dipilih = posisi[k.id];
                const nomor = telepon[k.id].trim() ? bacaNomor(telepon[k.id]) : null;
                return (
                  <tr key={k.id} className="align-top">
                    <td className="border-b border-zinc-100 px-2 py-3">
                      <p className="font-semibold text-tinta">{k.nama}</p>
                      {k.subjek && <p className="mt-0.5 break-words text-meta text-tinta-redup">{k.subjek}</p>}
                    </td>
                    <td className="border-b border-zinc-100 px-2 py-3">
                      <PilihPosisiKandidat
                        kandidat={k}
                        lowongan={lowongan}
                        nilai={dipilih}
                        ubah={(id) => setPosisi((x) => ({ ...x, [k.id]: id }))}
                      />
                    </td>
                    <td className="border-b border-zinc-100 px-2 py-3">
                      <input
                        value={telepon[k.id]}
                        onChange={(e) => setTelepon((s) => ({ ...s, [k.id]: e.target.value }))}
                        placeholder="Kosong — kirim lewat email"
                        inputMode="tel"
                        aria-label={`Nomor WhatsApp ${k.nama}`}
                        className={`${KELAS_ISIAN} w-full`}
                      />
                      {nomor && (
                        <p className={`mt-1 text-meta ${nomor.ok ? 'text-brand-800' : 'text-amber-800'}`}>
                          {nomor.ok ? `terbaca ${nomor.tampil}` : nomor.alasan}
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border border-zinc-200 p-3.5">
          <p className="text-label font-semibold uppercase tracking-label text-soil">Yang terjadi setelah disimpan</p>
          <ul className="mt-2 space-y-2 text-isi">
            {kandidat.map((k) => {
              const l = posisi[k.id] ? lowonganPer.get(posisi[k.id]) : undefined;
              if (!l) {
                return (
                  <li key={k.id} className="text-tinta-redup">
                    <strong className="text-tinta">{k.nama.split(' ')[0]}</strong> — posisi belum dipilih.
                  </li>
                );
              }
              const tujuan = tujuanSetelahLolosCv(l.memakai, sekarang);
              const label = tabLamaranLabel[tujuan].text;
              return (
                <li key={k.id} className="flex flex-wrap items-start gap-2">
                  <Lencana nada={tujuan === 'LOLOS_CV' ? 'netral' : 'hijau'}>{label}</Lencana>
                  <span className="min-w-0 flex-1">
                    <strong>{k.nama.split(' ')[0]}</strong> — {l.sebutan}{' '}
                    {tujuan === 'LOLOS_CV' && l.memakai.modePrescreening === 'WHATSAPP' ? (
                      <>
                        memakai prescreening <strong>lewat WhatsApp</strong>
                        {l.prescreening.length > 0 && (
                          <>
                            {' '}(soal: {l.prescreening.map((p, i) => (
                              <span key={p}>
                                {i > 0 && ', '}
                                <em>{p}</em>
                              </span>
                            ))}
                            )
                          </>
                        )}
                        . Template:{' '}
                        {l.adaTemplateWa ? (
                          'ada'
                        ) : (
                          <strong className="text-amber-800">belum ada — belum bisa dikirim</strong>
                        )}
                        . Tautan SoW (Google Docs):{' '}
                        {l.sowUrl ? 'ada' : <span className="text-amber-800">belum ada — {'{{sow}}'} akan kosong</span>}
                        . Menunggu dikirim dari tab Lolos CV.
                      </>
                    ) : tujuan === 'LOLOS_CV' ? (
                      <>
                        memakai prescreening lewat aplikasi{' '}
                        {[
                          ...l.prescreening.map((p) => (
                            <em key={p}>{p}</em>
                          )),
                          ...(l.sow ? [<em key="sow">{l.sow}</em>] : []),
                        ].reduce<React.ReactNode[]>((acc, x, i) => (i === 0 ? [x] : [...acc, ' dan ', x]), [])}
                        {l.prescreening.length === 0 && !l.sow && 'soal prescreening yang belum terbit'}. Menunggu
                        dikirim dari tab Lolos CV.
                      </>
                    ) : (
                      <>
                        tidak memakai prescreening
                        {tujuan !== 'PSIKOTES' && ', dan tanpa psikotes'}, jadi tahap Lolos CV dilewati dan ia
                        langsung masuk tab {label} (belum ada yang dikirim).
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </Modal>
  );
}
