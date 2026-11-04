'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import JadwalInterview, { type JadwalSesi } from '@/app/hrd/_ui/JadwalInterview';
import Modal from '@/app/hrd/_ui/Modal';
import { kelasTombol } from '@/app/hrd/_ui/Tombol';
import { Lencana } from '@/app/hrd/_ui/Lencana';

/**
 * Jadwal interview di halaman sesi (Lembar Kandidat, keputusan HRD T11).
 *
 * Formulir jadwal yang dulu ada di sini (`InterviewPanel`) DIBUANG: ia punya
 * aturannya sendiri (centang "kirim", tanpa saluran WhatsApp, formulir data
 * diri opsional) yang sudah berbeda dari jendela "Atur jadwal & kirim". Dua
 * tempat yang mengatur jadwal yang sama dengan aturan berbeda pasti menyimpang.
 * Yang tersisa ringkasan jadwal + satu tombol yang membuka jendela yang SAMA
 * dengan Progress rekrutmen — bahannya dari route yang sama (`…/jadwal`).
 */
export default function JadwalSesiPanel({
  sessionId,
  ringkas,
}: {
  sessionId: string;
  /** Jadwal tersimpan, sudah ditulis dalam WIB. null = belum dijadwalkan. */
  ringkas: { waktu: string; menit: number; lokasi: string | null; terkirimPada: string | null } | null;
}) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [bahan, setBahan] = useState<JadwalSesi | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [kabar, setKabar] = useState<string | null>(null);

  async function mulai() {
    setBuka(true);
    setBahan(null);
    setGalat(null);
    const res = await fetch(`/api/hrd/sessions/${sessionId}/jadwal`).catch(() => null);
    const json = await res?.json().catch(() => null);
    if (!res?.ok || !json?.jadwal) {
      setGalat(json?.message ?? 'Bahan jadwal gagal dibaca.');
      return;
    }
    // Route membungkusnya `{ ok, jadwal }` — sama dengan yang dibaca Progress
    // rekrutmen. Menyimpan `json` utuh (B1, audit 4 November 2026) membuat
    // jendelanya galat di `jadwal.users.filter` begitu tombolnya ditekan.
    setBahan(json.jadwal as JadwalSesi);
  }

  return (
    <section className="rounded-xl border border-zinc-100 bg-white p-5 shadow-kartu">
      <p className="text-label font-semibold uppercase tracking-label text-soil">Jadwal interview</p>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-dasar text-tinta">
        {ringkas ? (
          <>
            <span>
              {ringkas.waktu} WIB · {ringkas.menit} menit{ringkas.lokasi ? ` · ${ringkas.lokasi}` : ''}
            </span>
            {ringkas.terkirimPada ? (
              <Lencana nada="hijau">undangan terkirim {ringkas.terkirimPada}</Lencana>
            ) : (
              <Lencana nada="netral">undangan email ke kandidat belum dikirim</Lencana>
            )}
          </>
        ) : (
          <Lencana nada="amber">belum dijadwalkan</Lencana>
        )}
        <button type="button" onClick={() => void mulai()} className={`${kelasTombol(ringkas ? 'sekunder' : 'utama', 'sedang')} ml-auto`}>
          {ringkas ? 'Ubah jadwal' : 'Atur jadwal & kirim'}
        </button>
      </div>
      <p className="mt-2 text-meta text-tinta-redup">
        Jendelanya sama dengan Progress rekrutmen — saluran kandidat, formulir data diri, dan Lembar Kandidat untuk
        para penilai diatur di sana.
      </p>
      {kabar && <p className="mt-3 rounded-xl bg-brand-50 p-3 text-isi text-brand-800">{kabar}</p>}

      {buka && (
        <Modal tutup={() => setBuka(false)} label="Jadwal interview" tinggiTetap={Boolean(bahan) && !galat}>
          {galat ? (
            <p className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-isi text-rose-700">{galat}</p>
          ) : bahan ? (
            <JadwalInterview
              jadwal={bahan}
              tutup={() => setBuka(false)}
              segarkan={() => router.refresh()}
              selesai={(teks) => {
                setBuka(false);
                setKabar(teks);
                router.refresh();
              }}
            />
          ) : (
            <p className="m-5 text-meta text-tinta-redup">Memuat…</p>
          )}
        </Modal>
      )}
    </section>
  );
}
