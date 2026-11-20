'use client';

import Modal from './Modal';
import { tombolJendela } from './PolaJendela';
import { KotakPeringatan } from './KotakPeringatan';

/**
 * Penegasan sebelum surat BENAR-BENAR berangkat ke kandidat.
 *
 * Ditetapkan HRD 8 September 2026: **setiap tombol yang langsung mengirim email
 * ke kandidat harus bertanya lebih dulu.** Sebabnya satu kalimat — surat yang
 * sudah berangkat tidak bisa ditarik kembali, dan sebagian tombolnya duduk
 * berdampingan dengan tombol yang tidak mengirim apa pun.
 *
 * ## Kenapa BUKAN `window.confirm`
 *
 * Catatan lama di `CLAUDE.md` menolak `window.confirm` sebelum "Tidak lolos",
 * dan alasannya tetap berlaku persis: kotak bawaan peramban **tidak bisa
 * menyebut nama orangnya**. Penegasan yang cuma berbunyi "Anda yakin?" tidak
 * menambah satu keterangan pun — ia hanya menambah satu ketukan, lalu berhenti
 * dibaca setelah hari ketiga. Yang membuat penegasan ada gunanya justru isinya:
 * **surat apa, ke siapa, ke alamat mana.**
 *
 * Itu pula sebabnya alamatnya ditulis lengkap. Kejadian yang melahirkan seluruh
 * bagian "Membetulkan salah ketik" adalah undangan yang berangkat ke alamat
 * salah ketik yang domainnya benar — diterima server, tercatat "terkirim", dan
 * tidak pernah muncul di daftar surat gagal. Satu-satunya tempat kekeliruan itu
 * masih bisa dilihat orang adalah di sini, sebelum tombolnya ditekan.
 *
 * ## Yang TIDAK memakai ini
 *
 * Tombol yang tidak mengirim surat: Tandai lolos CV, Pertimbangkan, Buka
 * kembali, Lihat link, Sesuaikan tes, dan seluruh pencatatan tahap di
 * `pipeline.ts`. Penegasan pada tindakan yang tidak berakibat ke luar membuat
 * orang berhenti membaca penegasan yang berakibat.
 *
 * Jalur **WhatsApp** juga tidak: di sana aplikasi tidak mengirim apa pun —
 * yang menekan kirim terakhir manusia, di WhatsApp-nya sendiri.
 */

export type PenerimaSurat = {
  nama: string;
  /** Alamat tujuan. Null berarti tidak diketahui — lihat catatan di bawah. */
  email: string | null;
};

/** Berapa nama yang ditampilkan sebelum sisanya diringkas. */
const BATAS_TAMPIL = 8;

export default function KonfirmasiKirim({
  judul,
  jenisSurat,
  penerima,
  catatan,
  labelLanjut = 'Ya, kirim sekarang',
  sedang = false,
  onBatal,
  onLanjut,
}: {
  /** Pertanyaannya, mis. "Kirim undangan psikotes?" */
  judul: string;
  /** Surat apa yang berangkat, dalam bahasa yang dipakai HRD sehari-hari. */
  jenisSurat: string;
  penerima: PenerimaSurat[];
  /** Keterangan tambahan khusus tindakan ini — mis. penolakan tidak bisa ditarik. */
  catatan?: React.ReactNode;
  labelLanjut?: string;
  sedang?: boolean;
  onBatal: () => void;
  onLanjut: () => void;
}) {
  const tampil = penerima.slice(0, BATAS_TAMPIL);
  const sisa = penerima.length - tampil.length;
  /**
   * Penerima tanpa alamat dihitung terpisah dan disebut angkanya.
   *
   * Bukan hiasan: pada tindakan massal, satu baris tanpa alamat berarti satu
   * orang yang tidak akan menerima apa pun — dan itu paling mudah terlewat
   * justru saat dua belas baris dikirim sekaligus.
   */
  const tanpaAlamat = penerima.filter((p) => !p.email).length;

  return (
    <Modal
      lebar="kecil"
      tutup={onBatal}
      judul={judul}
      keterangan={
        <>
          Aplikasi akan mengirim <strong className="font-semibold text-jendela-teks">{jenisSurat}</strong> ke{' '}
          <strong className="font-semibold text-jendela-teks">
            {penerima.length === 1 ? '1 penerima' : `${penerima.length} penerima`}
          </strong>
          .
        </>
      }
      /**
       * Kalimat penutupnya sengaja bukan peringatan berwarna, dan tinggal di
       * kaki seperti mockup ("Sebelum berangkat, aplikasi menegaskan…").
       *
       * Ia benar pada SETIAP pengiriman, dan kotak merah yang muncul tiap kali
       * berhenti dibaca — lalu yang ikut berhenti dibaca peringatan yang
       * memang menuntut tindakan (mis. penerima tanpa alamat di bawah).
       */
      keteranganKaki="Surat yang sudah dikirim tidak bisa ditarik. Alamat salah ketik dengan domain yang benar tetap tercatat “terkirim”."
      kaki={
        <>
          <button type="button" className={tombolJendela('sekunder')} onClick={onBatal} disabled={sedang}>
            Batal
          </button>
          <button type="button" className={tombolJendela('utama')} onClick={onLanjut} disabled={sedang}>
            {sedang ? 'Mengirim…' : labelLanjut}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        {/* Daftar penerimanya, beserta ALAMATNYA — inilah isi yang membuat
            penegasan ini ada gunanya. Tanpa alamat, pertanyaannya cuma
            "Anda yakin?", dan itu berhenti dibaca. */}
        <div className="flex flex-col gap-1.5">
          <span className="text-meta text-jendela-abu">Penerima</span>
          <ul className="max-h-60 overflow-y-auto rounded-[10px] border border-jendela-garis-kartu px-3 py-2.5 text-isi">
            {tampil.map((p, i) => (
              <li key={`${p.email ?? 'tanpa'}-${i}`} className="py-0.5">
                <span className="font-semibold text-jendela-teks">{p.nama}</span>{' '}
                {p.email ? (
                  <span className="text-jendela-abu">&lt;{p.email}&gt;</span>
                ) : (
                  <span className="font-semibold text-jendela-amber-teks">(tidak punya alamat email)</span>
                )}
              </li>
            ))}
            {sisa > 0 && <li className="py-0.5 text-jendela-abu">…dan {sisa} lainnya</li>}
          </ul>
        </div>

        {tanpaAlamat > 0 && (
          <KotakPeringatan>
            {tanpaAlamat === penerima.length
              ? 'Tidak ada alamat email yang bisa dituju, jadi tidak ada surat yang dikirim.'
              : `${tanpaAlamat} di antaranya tidak punya alamat email dan akan dilewati.`}
          </KotakPeringatan>
        )}

        {catatan && (
          <div className="rounded-[10px] border border-jendela-garis-kartu bg-white px-3 py-2.5 text-meta text-jendela-abu">
            {catatan}
          </div>
        )}

        <p className="m-0 text-meta text-jendela-abu">Periksa alamatnya sekali lagi sebelum menekan kirim.</p>
      </div>
    </Modal>
  );
}
