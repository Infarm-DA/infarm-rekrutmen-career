'use client';

import Modal from './Modal';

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
    <Modal tutup={onBatal} label={judul}>
      <div className="p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">{judul}</h2>

        <p className="mt-1 text-sm text-slate-600">
          Aplikasi akan mengirim <strong className="text-slate-800">{jenisSurat}</strong> ke{' '}
          <strong className="text-slate-800">
            {penerima.length === 1 ? '1 kandidat' : `${penerima.length} kandidat`}
          </strong>
          .
        </p>

        {/* Daftar penerimanya, beserta ALAMATNYA — inilah isi yang membuat
            penegasan ini ada gunanya. Tanpa alamat, pertanyaannya cuma
            "Anda yakin?", dan itu berhenti dibaca. */}
        <ul className="mt-3 max-h-60 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
          {tampil.map((p, i) => (
            <li key={`${p.email ?? 'tanpa'}-${i}`} className="py-0.5">
              <span className="font-medium text-slate-800">{p.nama}</span>{' '}
              {p.email ? (
                <span className="text-slate-500">&lt;{p.email}&gt;</span>
              ) : (
                <span className="font-semibold text-amber-700">— tidak punya alamat email</span>
              )}
            </li>
          ))}
          {sisa > 0 && <li className="py-0.5 text-slate-500">…dan {sisa} lainnya</li>}
        </ul>

        {tanpaAlamat > 0 && (
          <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            {tanpaAlamat === penerima.length
              ? 'Tidak ada alamat email yang bisa dituju — tidak ada surat yang akan berangkat.'
              : `${tanpaAlamat} di antaranya tidak punya alamat email dan akan dilewati.`}
          </p>
        )}

        {catatan && (
          <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
            {catatan}
          </div>
        )}

        {/**
         * Kalimat penutupnya sengaja bukan peringatan berwarna.
         *
         * Ia benar pada SETIAP pengiriman, dan kotak merah yang muncul tiap kali
         * berhenti dibaca — lalu yang ikut berhenti dibaca peringatan yang
         * memang menuntut tindakan (mis. penerima tanpa alamat di atas).
         */}
        <p className="mt-3 text-xs text-slate-500">
          Periksa alamatnya sekali lagi. Surat yang sudah berangkat tidak bisa ditarik kembali, dan
          alamat yang salah ketik tapi domainnya benar tetap tercatat sebagai “terkirim”.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onBatal}
            disabled={sedang}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onLanjut}
            disabled={sedang}
            className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-50"
          >
            {sedang ? 'Mengirim…' : labelLanjut}
          </button>
        </div>
      </div>
    </Modal>
  );
}
