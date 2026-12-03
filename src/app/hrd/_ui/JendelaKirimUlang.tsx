'use client';

import { useEffect, useRef, useState } from 'react';
import { type SaluranUndangan } from '@/lib/jadwal-massal';
import { useBatasWaktu } from './BatasWaktuKonteks';
import { tulisGagalKirim } from '@/lib/template-kiriman';
import Modal from './Modal';
import { Bagian, KartuPilih, Kaki, Kepala, YangAkanTerjadi, tombolJendela, KELAS_ISIAN_JENDELA, KELAS_KISI_KARTU, KELAS_LABEL_JENDELA } from './PolaJendela';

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
  const masaFormulir = useBatasWaktu().formulir;
  const [saluran, setSaluran] = useState<SaluranUndangan>(
    saluranTerakhir === 'WHATSAPP' || saluranTerakhir === 'LUAR' ? saluranTerakhir : 'EMAIL',
  );
  const [keterangan, setKeterangan] = useState('');
  // Uji akhir 21 Nov 2026 (T07): alamat tujuan ditulis sebelum dikirim (aturan penegasan
  // 8 Sept). Dibaca dari route jadwal = `emailKandidat(sesi)`, alamat yang benar-benar dipakai server.
  const [tujuan, setTujuan] = useState<string | null>(null);
  useEffect(() => {
    let batal = false;
    fetch(`/api/hrd/sessions/${sesiId}/jadwal`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!batal) setTujuan((j?.jadwal?.tujuan as string | null | undefined) ?? null);
      })
      .catch(() => undefined);
    return () => {
      batal = true;
    };
  }, [sesiId]);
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
        ? { action: 'KIRIM_UNDANGAN', sertakanForm: true, formValidForDays: masaFormulir, hanyaKandidat: true }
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
    <Modal tutup={tutup} lebar="kerja" label="Kirim ulang undangan interview" tinggiTetap tahan={sibuk}>
      <Kepala judul="Kirim ulang undangan interview" sub={`${nama} · jadwalnya tidak berubah`} tutup={tutup} />
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-7 py-5">
        <Bagian
          nomor={1}
          judul="Kabari kandidat"
          inti={`Bawaannya saluran undangan terakhir${saluranTerakhir ? '' : ' (belum pernah tercatat, jadi Email)'}.`}
        >
          <div className={KELAS_KISI_KARTU} role="radiogroup" aria-label="Kabari kandidat">
            <KartuPilih
              aktif={saluran === 'EMAIL'}
              onPilih={() => setSaluran('EMAIL')}
              judul="Email"
              ket="Undangan dikirim ulang oleh aplikasi."
            />
            <KartuPilih
              aktif={saluran === 'WHATSAPP'}
              onPilih={() => setSaluran('WHATSAPP')}
              judul="WhatsApp"
              ket="Anda mengirim pesannya dari antrean."
            />
            <KartuPilih
              aktif={saluran === 'LUAR'}
              onPilih={() => setSaluran('LUAR')}
              judul="Sudah dikabari di luar aplikasi"
              ket="Hanya dicatat."
            />
          </div>
          {saluran === 'LUAR' && (
            <label className="mt-3 block">
              <span className={KELAS_LABEL_JENDELA}>Bagaimana kandidat dikabari? (boleh kosong)</span>
              <input
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                maxLength={200}
                placeholder="mis. ditelepon 5/11 pukul 10.15"
                className={`${KELAS_ISIAN_JENDELA} w-full`}
              />
            </label>
          )}
        </Bagian>

        <YangAkanTerjadi>
          {saluran === 'EMAIL' && (
            <li>
              {nama} (kandidat) menerima ulang email undangan interview
              {tujuan ? (
                <>
                  {' '}di <strong>{tujuan}</strong>
                </>
              ) : null}
              , beserta link formulir data diri (link yang sama; kalau sudah diisi, kandidat melihat &ldquo;Jawaban
              sudah terkirim&rdquo;).
            </li>
          )}
          {saluran === 'WHATSAPP' && (
            <li>
              Pesan masuk antrean WhatsApp di bilah atas tabel. Anda yang membuka WhatsApp dan menekan kirim; baris
              jadi “Undangan dibuka · WhatsApp” saat dibuka.
            </li>
          )}
          {saluran === 'LUAR' && <li>Hanya dicatat bahwa {nama} sudah dikabari ulang. Tidak ada yang dikirim.</li>}
          {/* `hanyaKandidat: true` → surat internal tidak dikirim, jadi tidak ada
              salinan untuk HRD maupun penilai — dikatakan apa adanya. */}
          <li>Penilai dan kotak surat HRD tidak dikirimi apa pun lewat jendela ini.</li>
        </YangAkanTerjadi>
      </div>
      <Kaki>
        {galat && <p className="mr-auto text-meta text-jendela-merah">{galat}</p>}
        <button type="button" onClick={tutup} disabled={sibuk} className={tombolJendela('sekunder')}>
          Batal
        </button>
        <button type="button" onClick={() => void kirim()} disabled={sibuk} className={tombolJendela('utama')}>
          {sibuk
            ? 'Mengirim…'
            : saluran === 'EMAIL'
              ? 'Kirim ulang lewat email'
              : saluran === 'WHATSAPP'
                ? 'Masukkan ke antrean WhatsApp'
                : 'Catat bahwa kandidat sudah dikabari'}
        </button>
      </Kaki>
    </Modal>
  );
}
