'use client';

import { useState } from 'react';
import { JendelaKerja } from './JendelaKerja';
import { Bagian, Info, SebabMati, YangAkanTerjadi, tombolJendela, KELAS_ISIAN_JENDELA, KELAS_ISI_BERBAGIAN } from './PolaJendela';
import { Lencana } from './Lencana';
import { kelasTombol } from './Tombol';
import { PilihPosisiKandidat, TerapkanPosisiSemua, posisiAwal, type KandidatPemetaan } from './PemilihLowonganKandidat';
import { bacaNomor } from '@/lib/whatsapp';
import { tujuanSetelahLolosCv, type PaketTahap } from '@/lib/tahap';
import { tabLamaranLabel } from '@/lib/labels';
import { kalimatBelumDicek } from '@/lib/daftar-hitam';
import { TebalBlacklist } from './TebalBlacklist';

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
  /** Template prescreening WA lowongan ini memakai {{sow}}. */
  templatePakaiSow: boolean;
};

export default function PindahLolosCv({
  kandidat,
  lowongan,
  tutup,
  simpan,
  belumDicek = [],
}: {
  /**
   * Kandidat yang masih "Perlu dicek" (putaran 4, mockup LolosCvPeringatan): kotak kuning
   * di ujung isi — PERINGATAN saja, tombol Pindahkan tetap bisa ditekan.
   */
  belumDicek?: { nama: string; sebab: string }[];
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
    <JendelaKerja
      tutup={tutup}
      judul="Pindahkan ke Lolos CV"
      sub={kandidat.length === 1 ? kandidat[0].nama : `${kandidat.length} kandidat`}
      kaki={
        <>
          <SebabMati>{kosong > 0 ? `${kosong} posisi belum dipilih` : null}</SebabMati>
          <button onClick={tutup} className={tombolJendela('sekunder')}>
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
            className={tombolJendela('utama')}
          >
            {kandidat.length === 1 ? 'Pindahkan ke Lolos CV' : `Pindahkan ${kandidat.length} kandidat`}
          </button>
        </>
      }
    >
      <div className={KELAS_ISI_BERBAGIAN}>
        <Bagian
          nomor={1}
          judul="Posisi"
          inti="Wajib per kandidat: dari sinilah SoW, prescreening, dan paket tesnya dibaca."
        >
        {lowongan.length === 0 && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-isi text-amber-900">
            Belum ada lowongan. Buat dulu lewat “Buka lowongan baru” di Pengaturan lowongan.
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

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse text-isi">
            <thead>
              <tr className="text-left text-meta font-semibold text-jendela-abu">
                <th className="w-[30%] border-b border-jendela-garis-kartu px-2 py-2">Kandidat &amp; subjek email</th>
                <th className="w-[40%] border-b border-jendela-garis-kartu px-2 py-2">
                  Posisi <span className="text-jendela-merah">*</span>
                </th>
                <th className="border-b border-jendela-garis-kartu px-2 py-2">
                  No. WhatsApp <span className="font-normal">(opsional)</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {kandidat.map((k) => {
                const dipilih = posisi[k.id];
                const nomor = telepon[k.id].trim() ? bacaNomor(telepon[k.id]) : null;
                return (
                  <tr key={k.id} className="align-top">
                    <td className="border-b border-jendela-garis-bagian px-2 py-3">
                      <p className="font-semibold text-jendela-teks">{k.nama}</p>
                      {k.subjek && <p className="mt-0.5 break-words text-meta text-jendela-abu">{k.subjek}</p>}
                    </td>
                    <td className="border-b border-jendela-garis-bagian px-2 py-3">
                      <PilihPosisiKandidat
                        kandidat={k}
                        lowongan={lowongan}
                        nilai={dipilih}
                        ubah={(id) => setPosisi((x) => ({ ...x, [k.id]: id }))}
                      />
                    </td>
                    <td className="border-b border-jendela-garis-bagian px-2 py-3">
                      <input
                        value={telepon[k.id]}
                        onChange={(e) => setTelepon((s) => ({ ...s, [k.id]: e.target.value }))}
                        placeholder="Boleh kosong"
                        inputMode="tel"
                        aria-label={`Nomor WhatsApp ${k.nama}`}
                        className={`${KELAS_ISIAN_JENDELA} w-full`}
                      />
                      {nomor && (
                        <p className={`mt-1 text-meta ${nomor.ok ? 'text-jendela-hijau' : 'text-jendela-amber-teks'}`}>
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

        <Info>Posisi tidak ditanyakan lagi di tahap berikutnya. Usulan dari subjek email sudah terisi; periksa sebelum menyimpan.</Info>
        </Bagian>

        {/* Pola 5 — per kandidat, aturan yang SAMA dengan perhitungan tab. */}
        <YangAkanTerjadi judul="Yang terjadi setelah disimpan">
          <li className="text-jendela-abu">Tidak ada pesan yang dikirim dari jendela ini.</li>
            {kandidat.map((k) => {
              const l = posisi[k.id] ? lowonganPer.get(posisi[k.id]) : undefined;
              if (!l) {
                return (
                  <li key={k.id} className="text-jendela-abu">
                    <strong className="text-jendela-teks">{k.nama.split(' ')[0]}</strong> — posisi belum dipilih.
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
                          <strong className="text-jendela-amber-teks">belum ada — belum bisa dikirim</strong>
                        )}
                        . Link SoW (Google Docs):{' '}
                        {l.sowUrl ? (
                          'ada'
                        ) : l.templatePakaiSow ? (
                          <span className="text-jendela-amber-teks">belum ada, baris {'{{sow}}'} tidak ikut terkirim</span>
                        ) : (
                          'tidak dipakai'
                        )}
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
        </YangAkanTerjadi>
        {(() => {
          const k = kalimatBelumDicek(belumDicek);
          return k ? (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-isi text-amber-900" role="note" data-belum-dicek>
              <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-px shrink-0 text-amber-700">
                <path d="M12 9v4M12 17h.01" />
                <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
              </svg>
              <span>
                <strong className="font-semibold">{k.tebal}</strong> <TebalBlacklist teks={k.sisa} />
              </span>
            </div>
          ) : null;
        })()}
      </div>
    </JendelaKerja>
  );
}
