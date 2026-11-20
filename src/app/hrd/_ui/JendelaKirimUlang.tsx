'use client';

import { useRef, useState } from 'react';
import { MASA_FORMULIR_HARI, type SaluranUndangan } from '@/lib/jadwal-massal';
import { tulisGagalKirim } from '@/lib/template-kiriman';
import Modal from './Modal';
import { kelasTombol } from './Tombol';
import { SaklarSegmen } from './SaklarSegmen';
import { Kaki, Kepala } from './JendelaJadwal';

/**
 * KIRIM ULANG UNDANGAN interview (9j jawaban benturan 3): jadwalnya TIDAK
 * berubah; saluran bawaan = saluran undangan terakhir, bisa diganti.
 *  - Email → `KIRIM_UNDANGAN` (jalan yang ada; tidak menaikkan revisi kalender).
 *  - WhatsApp → panel WA (template undangan, rotasi versi); membukanya mencatat
 *    "Undangan dibuka · WhatsApp".
 *  - Di luar aplikasi → `CATAT_LUAR` beserta keterangannya.
 */
export default function JendelaKirimUlang({
  sesiId,
  nama,
  saluranTerakhir,
  tutup,
  selesai,
}: {
  sesiId: string;
  nama: string;
  saluranTerakhir: string | null;
  tutup: () => void;
  /** `bukaAntrean`: pesan WhatsApp masuk antrean server — pemanggil membuka antrean bersama. */
  selesai: (kabar: string, bukaAntrean?: boolean) => void;
}) {
  const [saluran, setSaluran] = useState<SaluranUndangan>(
    saluranTerakhir === 'WHATSAPP' || saluranTerakhir === 'LUAR' ? saluranTerakhir : 'EMAIL',
  );
  const [keterangan, setKeterangan] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const jalanRef = useRef(false);

  async function kirim() {
    if (jalanRef.current) return;
    jalanRef.current = true;
    setSibuk(true);
    setGalat(null);
    const body =
      saluran === 'EMAIL'
        ? { action: 'KIRIM_UNDANGAN', sertakanForm: true, formValidForDays: MASA_FORMULIR_HARI, hanyaKandidat: true }
        : saluran === 'WHATSAPP'
          ? { action: 'SIAPKAN_WA_INTERVIEW' }
          : { action: 'CATAT_LUAR', keteranganLuar: keterangan.trim() };
    const res = await fetch(`/api/hrd/sessions/${sesiId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    const json = res ? await res.json().catch(() => ({})) : {};
    jalanRef.current = false;
    setSibuk(false);
    if (!res?.ok) return setGalat(json.message ?? 'Gagal.');
    const email = json.email as { terkirim?: boolean; alasan?: string; sebab?: string } | null | undefined;
    if (saluran === 'WHATSAPP') {
      const masuk = json.antrean?.nomorTerbaca !== false;
      selesai(
        masuk
          ? `Undangan untuk ${nama} masuk antrean WhatsApp. Statusnya tercatat saat pesannya dibuka.`
          : `Nomor WhatsApp ${nama} belum terbaca. Betulkan lewat Ubah data, lalu ulangi.`,
        masuk,
      );
      return;
    }
    selesai(
      saluran === 'EMAIL'
        ? email && email.terkirim === false
          ? tulisGagalKirim(nama, 'undangan tidak terkirim', email)
          : `Undangan interview dikirim ulang ke ${nama} lewat email.`
        : `Tercatat: ${nama} dikabari ulang di luar aplikasi.`,
    );
  }

  return (
    <Modal tutup={tutup} lebar="ulang" label="Kirim ulang undangan interview" tinggiTetap tahan={sibuk}>
      <Kepala judul="Kirim ulang undangan interview" sub={`${nama} · jadwalnya tidak berubah`} tutup={tutup} />
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-7 py-5">
        <div className="rounded-xl border border-zinc-200 bg-white p-[18px]">
          <p className="text-label font-semibold uppercase tracking-label text-soil-700">Kabari kandidat lewat</p>
          <div className="mt-3">
            <SaklarSegmen
              label="Kabari kandidat lewat"
              nilai={saluran}
              onPilih={setSaluran}
              pilihan={[
                { kunci: 'EMAIL', teks: 'Email' },
                { kunci: 'WHATSAPP', teks: 'WhatsApp' },
                { kunci: 'LUAR', teks: 'Sudah dikabari di luar aplikasi' },
              ]}
            />
          </div>
          <p className="mt-2 text-meta text-tinta-redup">
            Bawaannya saluran undangan terakhir{saluranTerakhir ? '' : ' (belum pernah tercatat, bawaan Email)'}. Penilai tidak
            dikirimi ulang lewat jendela ini.
          </p>
          {saluran === 'LUAR' && (
            <input
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              maxLength={200}
              placeholder="Bagaimana kandidat dikabari? (boleh kosong) mis. ditelepon 5/11 pukul 10.15"
              className="mt-3 h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-dasar outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-300"
            />
          )}
        </div>
        {saluran === 'WHATSAPP' && (
          <p className="rounded-xl bg-zinc-50 p-3 text-meta text-zinc-600">
            Pesan masuk <strong>antrean WhatsApp</strong> di bilah atas tabel. Anda yang membuka WhatsApp dan
            menekan kirim. Keterangan baris jadi “Undangan dibuka · WhatsApp” saat dibuka.
          </p>
        )}
      </div>
      <Kaki>
        {galat && <p className="mr-auto text-meta text-rose-700">{galat}</p>}
        <button
          type="button"
          onClick={tutup}
          disabled={sibuk}
          className={kelasTombol('sekunder', 'jendela')}
        >
          Batal
        </button>
        <button
            type="button"
            onClick={() => void kirim()}
            disabled={sibuk}
            className={kelasTombol('utama', 'jendela')}
          >
            {sibuk ? 'Mengirim…' : saluran === 'EMAIL' ? 'Kirim ulang lewat email' : saluran === 'WHATSAPP' ? 'Masukkan ke antrean WhatsApp' : 'Catat bahwa kandidat sudah dikabari'}
          </button>
      </Kaki>
    </Modal>
  );
}
