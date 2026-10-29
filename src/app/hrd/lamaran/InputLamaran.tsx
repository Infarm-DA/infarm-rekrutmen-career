'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import Modal, { KepalaModal } from '../_ui/Modal';
import { KELAS_PERINGATAN } from '../_ui/KotakPeringatan';
import { BilahTab } from '../_ui/Tab';
import { IsiManual } from './TambahManual';
import { IsiGlints } from './ImporGlints';
import type { LowonganPilihan } from './LamaranList';
import { kelasTombol } from '../_ui/Tombol';

/**
 * SATU jendela untuk ketiga cara lamaran masuk (29 Agustus 2026).
 *
 * Sebelumnya tiga tombol berjajar di kepala halaman — "Tarik email sekarang",
 * "+ Catat lamaran", "Impor CSV Glints" — dan dua di antaranya membuka
 * jendelanya masing-masing. Tiga tombol untuk satu pekerjaan yang sama menuntut
 * orang memilih caranya sebelum tahu bedanya apa, dan ketiganya memakan satu
 * baris penuh di halaman yang sebenarnya dibuka untuk membaca daftar lamaran.
 *
 * Bentuknya mengikuti `ui-reference/src/components/AddCandidateModal.tsx`: satu
 * jendela, tiga tab di dalamnya.
 *
 * **Tabnya memakai `BilahTab` yang sama dengan halaman Dokumen & Form**, bukan
 * bentuk tombol berlatar penuh pada mockup. Satu bentuk sub-tab untuk seluruh
 * dashboard; yang ditulis ulang tiap layar suatu hari ada satu yang beda
 * sendiri, dan yang menemukannya orang yang mengira sedang membuka layar lain.
 */
type TabInput = 'EMAIL' | 'MANUAL' | 'CSV';

export default function InputLamaran({
  mailAktif,
  lowongan,
}: {
  mailAktif: boolean;
  /**
   * Daftar lowongan beserta paket tesnya.
   *
   * Sampai ke sini karena tab "Ketik manual" bisa memasukkan kandidat langsung
   * di tahap psikotes, dan paket tesnya dibaca dari lowongan orang itu. Dibaca
   * sekali di halaman, bukan dijemput jendela ini saat dibuka: isinya sudah
   * dimuat untuk daftar di bawah, dan satu perjalanan ke server lagi hanya
   * menunda jendelanya terbuka.
   */
  lowongan: LowonganPilihan[];
}) {
  const [buka, setBuka] = useState(false);
  // Tab pembuka mengikuti apa yang benar-benar bisa dikerjakan: kalau mailbox
  // belum diatur, membuka jendela di tab yang tombolnya mati membuat orang
  // mengira seluruh jendelanya rusak.
  const [tab, setTab] = useState<TabInput>(mailAktif ? 'EMAIL' : 'MANUAL');

  /**
   * Dua tombol di kepala halaman, seperti mockup Oktober 2026: "Tarik email"
   * (sekunder) dan "+ Input lamaran" (utama). Keduanya membuka jendela yang
   * SAMA — yang pertama langsung di tab Tarik email, yang kedua di tab
   * pembukanya yang biasa. Tidak ada jalan tulis baru.
   */
  // Tombol pembuka TETAP dirender selama jendelanya terbuka (BUG-013): kalau
  // diganti jendelanya, tombol yang muncul lagi sesudah ditutup adalah elemen
  // baru, dan fokus papan ketik tidak punya tempat untuk kembali.
  const tombol = (
    <div className="flex flex-wrap gap-2">
      <button
        onClick={() => {
          setTab('EMAIL');
          setBuka(true);
        }}
        className={kelasTombol('sekunder', 'sedang')}
      >
        Tarik email
      </button>
      <button
        onClick={() => {
          setTab(mailAktif ? 'EMAIL' : 'MANUAL');
          setBuka(true);
        }}
        className={kelasTombol('utama', 'sedang')}
      >
        + Input lamaran
      </button>
    </div>
  );
  if (!buka) return tombol;

  return (
    <>
      {tombol}
      <Modal tutup={() => setBuka(false)} label="Input lamaran" lebar tinggiTetap>
        {/* Kepala dan bilah tab TIDAK ikut bergulir — pada tab CSV yang isinya
            bisa panjang (pratinjau puluhan baris), bilah tab yang ikut terdorong
            ke atas membuat jalan kembali ke tab lain hilang dari layar. */}
        <KepalaModal
          judul="Input lamaran"
          keterangan="Tiga cara memasukkan pelamar ke daftar. Hasilnya sama — yang berbeda cuma dari mana datanya datang."
          tutup={() => setBuka(false)}
        />
  
        <div className="shrink-0 px-6">
          <BilahTab<TabInput>
            label="Cara memasukkan lamaran"
            aktif={tab}
            onPilih={setTab}
            butir={[
              { kunci: 'EMAIL', teks: 'Tarik email' },
              { kunci: 'MANUAL', teks: 'Ketik manual' },
              { kunci: 'CSV', teks: 'CSV Glints' },
            ]}
          />
        </div>
  
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          {tab === 'EMAIL' && <IsiTarikEmail aktif={mailAktif} />}
          {tab === 'MANUAL' && <IsiManual lowongan={lowongan} />}
          {tab === 'CSV' && <IsiGlints />}
        </div>
      </Modal>
    </>
  );
}

/**
 * Tab "Tarik email" — pemicu utama penarikan sehari-hari.
 *
 * Cron di Vercel paket Hobby hanya bisa sekali sehari, jadi tombol ini bukan
 * pelengkap: inilah cara HRD mendapatkan lamaran terbaru saat sedang bekerja.
 * Karena itu ia jadi tab PERTAMA, dan jendelanya membuka langsung di sini —
 * memindahkannya ke dalam jendela sudah menambah satu ketukan, dan menaruhnya
 * di tab kedua akan menambah satu lagi.
 */
function IsiTarikEmail({ aktif }: { aktif: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Sudah berapa putaran, dan berapa yang masuk — ditampilkan selagi berjalan. */
  const [maju, setMaju] = useState<{ putaran: number; ditarik: number } | null>(null);
  /** Ditekan orangnya untuk berhenti di sela dua putaran. */
  const berhenti = useRef(false);

  /**
   * BATAS PUTARAN, bukan batas email.
   *
   * Server memproses paling banyak 25 pesan per panggilan — itu tuntutan Vercel
   * paket Hobby, tempat function berumur pendek. Jadi 200 putaran ≈ 5.000 email,
   * jauh di atas isi mailbox mana pun yang masuk akal.
   *
   * Ada batasnya sama sekali karena `masihAda` datang dari server: kalau suatu
   * hari ia tidak pernah berubah jadi `false` — mailbox yang penomorannya terus
   * bergeser, misalnya — perulangan tanpa batas akan menghantam server terus
   * menerus dari tab yang ditinggalkan terbuka.
   */
  const BATAS_PUTARAN = 200;

  /**
   * Menarik SAMPAI HABIS, bukan satu batch per penekanan.
   *
   * Sebelumnya satu penekanan = satu batch 25 pesan, dan layar cuma berkata
   * "masih ada sisa — tekan sekali lagi". Dengan tumpukan 700 email itu berarti
   * dua puluh delapan kali menekan tombol yang sama, dan yang berhenti di tengah
   * meninggalkan lamaran yang tidak pernah ditarik siapa pun — tanpa satu pun
   * layar yang menyebutkan berapa sisanya.
   *
   * Yang TIDAK diubah: batasnya tetap di server, dan tetap 25 per panggilan.
   * Perulangannya di sini, satu permintaan demi satu permintaan — pola yang sama
   * dengan tindakan massal di Progress rekrutmen, dan alasannya sama: satu
   * permintaan borongan akan melewati batas umur function, lalu yang terpotong
   * di tengah meninggalkan separuh pekerjaan tanpa ada yang tahu bagian mana.
   *
   * `router.refresh()` dipanggil SEKALI di akhir, bukan tiap putaran: memuat
   * ulang seluruh daftar dua puluh delapan kali membuat halamannya tersendat
   * justru selagi orangnya menunggu.
   */
  async function tarik() {
    setBusy(true);
    setError(null);
    setPesan(null);
    berhenti.current = false;

    let totalDitarik = 0;
    let totalDilewati = 0;
    let putaran = 0;
    let masihAda = false;
    let uidBerubah = false;
    let gagal = false;

    try {
      do {
        putaran += 1;
        setMaju({ putaran, ditarik: totalDitarik });

        const res = await fetch('/api/hrd/lamaran/sync', { method: 'POST' });
        const json = await res.json().catch(() => ({}));

        if (!res.ok) {
          setError(json.message ?? 'Penarikan gagal.');
          gagal = true;
          break;
        }

        totalDitarik += Number(json.ditarik ?? 0);
        totalDilewati += Number(json.dilewati ?? 0);
        masihAda = Boolean(json.masihAda);
        if (json.uidValidityBerubah) uidBerubah = true;
      } while (masihAda && !berhenti.current && putaran < BATAS_PUTARAN);
    } finally {
      setBusy(false);
      setMaju(null);
    }

    // Gagal di putaran pertama = tidak ada yang terbaca sama sekali; ringkasan
    // "0 lamaran baru · sudah tertarik sampai habis" di sebelah pesan error
    // terbaca seolah mailbox-nya memang kosong (21 Oktober 2026).
    if (gagal && putaran === 1) return;

    const bagian: string[] = [`${totalDitarik} lamaran baru`];
    if (totalDilewati) bagian.push(`${totalDilewati} dilewati (sudah pernah tercatat)`);
    if (uidBerubah) bagian.push('penomoran mailbox berubah, penarikan diulang dari awal');
    if (gagal) {
      bagian.push('berhenti karena gagal — sisanya belum ditarik');
    } else if (masihAda) {
      // Berhenti sebelum habis punya DUA sebab, dan bedanya perlu terbaca:
      // yang satu keputusan orangnya, yang lain batas pengaman di atas.
      bagian.push(
        berhenti.current
          ? 'dihentikan — masih ada sisa, tekan lagi untuk melanjutkan'
          : `berhenti di batas ${BATAS_PUTARAN} putaran — tekan lagi untuk melanjutkan`,
      );
    } else {
      bagian.push('mailbox sudah tertarik sampai habis');
    }
    setPesan(bagian.join(' · '));
    router.refresh();
  }

  return (
    <div>
      <p className="text-isi text-tinta-redup">
        Menarik lamaran baru dari mailbox rekrutmen. Aturan email mana yang ikut ditarik ada di
        keterangan “Aturan penarikan email” pada kepala halaman.
      </p>

      {!aktif && (
        <p className={`mt-3 ${KELAS_PERINGATAN} px-3.5 py-3 text-isi`}>
          Pengaturan mailbox belum diisi, jadi penarikan tidak bisa dijalankan. Isi{' '}
          <code>IMAP_HOST</code>, <code>IMAP_USER</code>, dan <code>IMAP_PASSWORD</code> lebih
          dulu. Dua cara lain di sebelah tetap bisa dipakai.
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          onClick={tarik}
          disabled={busy || !aktif}
          className={kelasTombol('utama', 'sedang')}
        >
          {busy ? 'Menarik…' : 'Tarik email sekarang'}
        </button>

        {/* Kemajuannya ditampilkan karena penarikan berurutan memang lambat —
            25 pesan per putaran — dan layar yang diam membuat orang menekan
            tombolnya dua kali atau menutup tabnya di tengah jalan. */}
        {busy && maju && (
          <span className="text-isi text-zinc-600">
            Putaran {maju.putaran} · {maju.ditarik} lamaran masuk…
          </span>
        )}

        {/* Berhentinya di SELA dua putaran, bukan memutus yang sedang berjalan:
            yang diputus di tengah meninggalkan batch yang separuh tercatat, dan
            posisi terakhirnya belum tersimpan. */}
        {busy && (
          <button
            onClick={() => {
              berhenti.current = true;
            }}
            className={kelasTombol('sekunder', 'sedang')}
          >
            Hentikan
          </button>
        )}
      </div>

      {pesan && <p className="mt-3 text-isi text-zinc-600">{pesan}</p>}
      {error && <p className="mt-3 text-isi text-rose-700">{error}</p>}
    </div>
  );
}
