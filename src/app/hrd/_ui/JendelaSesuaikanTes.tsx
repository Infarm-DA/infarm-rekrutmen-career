'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { MIN_ALASAN_BUKA, samaIsiTes, type RencanaSesuaikan } from '@/lib/sesi-buka';
import { IsianTanggal } from '@/app/_ui/IsianTanggal';
import { JendelaKerja } from './JendelaKerja';
import { Bagian, Info, SebabMati, YangAkanTerjadi, tombolJendela, KELAS_ISIAN_JENDELA, KELAS_AREA_JENDELA, KELAS_ISI_BERBAGIAN } from './PolaJendela';
import { kelasTombol } from './Tombol';
import { Lencana } from './Lencana';
import { PeringatanDuaHrd } from './PeringatanDuaHrd';
import { PESAN_GAGAL_MEMUAT, PESAN_KONEKSI_PUTUS } from '@/lib/galat-klien';

/**
 * "Ubah tes" untuk SATU kandidat yang link psikotesnya sudah terbit (keputusan
 * HRD 12 November 2026; menggantikan "Sesuaikan tes" 21 Oktober 2026). KHUSUS
 * ADMIN, alasan wajib (9i C7). Aturan PER TES: tes yang sudah dimulai/selesai
 * tampil tercentang dan terkunci; tes yang belum dimulai boleh ditambah atau
 * dibuang selama link berlaku dan sesinya belum selesai.
 *
 * **Link tetap sama.** Daftar tes kandidat dibaca dari database setiap kali
 * halamannya dibuka, jadi kandidat cukup memuat ulang. Sesudah berhasil,
 * pemanggilnya menawarkan "Kirim ulang undangan" (link yang sama).
 *
 * Tesnya boleh disamakan dengan paket lowongan ATAU disusun khusus. Yang khusus
 * ditandai di sesinya, dan tidak lagi dianggap "tidak cocok dengan paket
 * lowongan". Tes teknis tidak ikut (keputusan HRD, nomor 2).
 *
 * Pratinjau dibaca server (`PRATINJAU_SESUAIKAN`) dengan aturan yang SAMA
 * dengan pelaksananya (`rencanaSesuaikanTes()`), dan `versi` susunan yang dibaca
 * di sini dikirim balik: kalau admin lain sudah menyimpan, ditolak (penjaga dua admin).
 */
type Pratinjau = {
  lowongan: string;
  rencana: RencanaSesuaikan;
  versi: string;
  kini: string[];
  /** Sudah dimulai/selesai — terkunci. */
  terkunci: string[];
  paket: { kode: string; nama: string }[];
  bisaDikirim: { kode: string; nama: string }[];
  samaDenganPaket: boolean;
  khusus: boolean;
  /** T012: semua tes sudah selesai — jendela "Tambah tes". */
  selesai: boolean;
  /** Masa berlaku link sudah lewat — untuk sesi selesai, tanggal baru wajib. */
  kedaluwarsa: boolean;
  /** P6: sesi gabung, psikotes selesai semua, tes teknis belum dijawab (`tinggalTesTeknis()`). */
  tesTeknisMenunggu: boolean;
};

/**
 * P6 — keputusan pemilik 28 November 2026 sore (menggantikan "tes teknis dulu,
 * psikotes menyusul"): tes teknis yang sudah terbuka TIDAK dikunci lagi, dan tes baru
 * LANGSUNG bisa dikerjakan. Layar kandidat tidak menyebut apa-apa soal ini — HRD yang
 * mengabari. Keterangan, bukan peringatan.
 */
export const KALIMAT_TES_BARU_LANGSUNG = 'Tes teknis kandidat ini tetap bisa dilanjutkan. Tes baru langsung bisa dikerjakan — kabari kandidat.';

async function minta(sesiId: string, body: unknown) {
  const res = await fetch(`/api/hrd/sessions/${sesiId}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => null);
  const json = res ? await res.json().catch(() => ({})) : { message: PESAN_KONEKSI_PUTUS };
  return { ok: Boolean(res?.ok), json };
}

export default function JendelaSesuaikanTes({
  sesiId,
  lamaranId,
  nama,
  tutup,
  berhasil,
}: {
  sesiId: string;
  /** Untuk peringatan dua HRD (H7c). */
  lamaranId: string;
  nama: string;
  tutup: () => void;
  berhasil: (r: {
    ditambah: string[];
    dibuang: string[];
    khusus: boolean;
    berubah: boolean;
    selesai: boolean;
    /** Surat kirim ulang sesudah ini berbunyi undangan tes teknis (dari server). */
    tesTeknisSaja: boolean;
  }) => void;
}) {
  const [data, setData] = useState<Pratinjau | null>(null);
  const [pilih, setPilih] = useState<string[] | null>(null);
  const [rencana, setRencana] = useState<RencanaSesuaikan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [alasan, setAlasan] = useState('');
  const [berlakuSampai, setBerlakuSampai] = useState('');
  const [sibuk, setSibuk] = useState(false);
  /** T111: dinaikkan sesudah simpan DITOLAK — susunan yang berlaku dibaca ulang. */
  const [muatKe, setMuatKe] = useState(0);
  /**
   * R4 (uji manual 20 November 2026): pratinjau sedang dibaca server. Selama
   * itu tombol Simpan mati ±2 detik tanpa satu kata pun — terbaca seperti
   * tombol yang rusak.
   */
  const [pratinjauMemuat, setPratinjauMemuat] = useState(false);
  /**
   * Penolakan simpan, terpisah dari galat pratinjau: pratinjau yang berhasil
   * sesudah daftar dibaca ulang tidak boleh menghapus kalimat ini.
   */
  const [pesanSimpan, setPesanSimpan] = useState<string | null>(null);
  /** Pilihan saat simpan ditolak — dibandingkan dengan daftar yang dibaca ulang. */
  const gagalRef = useRef<{ pesan: string; pilih: string[]; nama: Map<string, string>; versi: string } | null>(null);

  // Bahan awal: susunan yang berlaku sekarang.
  useEffect(() => {
    let batal = false;
    void muatKe;
    void minta(sesiId, { action: 'PRATINJAU_SESUAIKAN' }).then(({ ok, json }) => {
      if (batal) return;
      if (!ok) {
        setError(json.message ?? PESAN_GAGAL_MEMUAT);
        return;
      }
      const d = json as Pratinjau;
      setData(d);
      const g = gagalRef.current;
      gagalRef.current = null;
      if (!g) {
        setPilih(d.kini);
        return;
      }
      // R4: daftar di jendela ini SUDAH dibaca ulang — kalimat server "tutup
      // jendelanya dan buka lagi" tidak berlaku lagi. Yang perlu dikatakan:
      // pilihan mana yang sudah tidak tersedia, atau bahwa admin lain baru menyimpan.
      const tersedia = new Set([...d.bisaDikirim.map((t) => t.kode), ...d.kini]);
      const hilang = g.pilih.filter((k) => !tersedia.has(k));
      if (d.versi !== g.versi) {
        setPilih(d.kini);
        setPesanSimpan(
          'Tidak tersimpan: tes kandidat ini baru saja diubah admin lain. Daftar di bawah sudah menampilkan susunan terbarunya. Periksa lagi, lalu simpan.',
        );
      } else if (hilang.length > 0) {
        setPilih([...new Set([...g.pilih.filter((k) => tersedia.has(k)), ...d.terkunci])]);
        setPesanSimpan(
          `Tidak tersimpan: ${hilang.map((k) => g.nama.get(k) ?? k).join(', ')} sudah tidak tersedia (tesnya baru saja dimatikan), jadi dikeluarkan dari pilihan. Periksa lagi, lalu simpan.`,
        );
      } else {
        setPilih(g.pilih);
        setPesanSimpan(g.pesan.replace(/\s*Tutup jendelanya dan buka lagi\.?/i, '').trim() || 'Tes gagal diubah. Coba lagi.');
      }
    });
    return () => {
      batal = true;
    };
  }, [sesiId, muatKe]);

  // Perubahannya dibaca ULANG dari server tiap kali centangnya berubah — aturan
  // yang sama dengan pelaksananya, bukan hitungan kedua di layar.
  const kunciPilih = (pilih ?? []).join(',');
  useEffect(() => {
    if (!data || !pilih || pilih.length === 0) {
      setRencana(null);
      return;
    }
    let batal = false;
    setPratinjauMemuat(true);
    void minta(sesiId, { action: 'PRATINJAU_SESUAIKAN', kode: pilih }).then(({ ok, json }) => {
      if (batal) return;
      setPratinjauMemuat(false);
      if (ok) {
        setRencana((json as Pratinjau).rencana);
        setError(null);
      } else setError(json.message ?? PESAN_GAGAL_MEMUAT);
    });
    return () => {
      batal = true;
      setPratinjauMemuat(false);
    };
    // `pilih` dibaca lewat kuncinya — larik baru dengan isi sama tidak perlu dibaca ulang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kunciPilih, data, sesiId]);

  const daftar = useMemo(() => {
    if (!data) return [];
    // Tes yang sedang dimatikan tapi masih ada di sesi tetap terlihat, supaya bisa dibuang.
    const ada = new Set(data.bisaDikirim.map((t) => t.kode));
    const lama = data.kini.filter((k) => !ada.has(k)).map((k) => ({ kode: k, nama: `${k} (dimatikan)` }));
    return [...data.bisaDikirim, ...lama];
  }, [data]);

  const kodePaket = data?.paket.map((t) => t.kode) ?? [];
  const samaPaket = pilih ? samaIsiTes(pilih, kodePaket) : false;
  // Berubah = isinya berbeda dari yang berlaku, atau penanda "khusus"-nya ikut berganti.
  const perluTanggal = Boolean(data?.selesai && data.kedaluwarsa);
  const berubah = Boolean(data && pilih && (!samaIsiTes(pilih, data.kini) || data.khusus === samaPaket));
  const bisa =
    berubah &&
    (pilih?.length ?? 0) > 0 &&
    rencana !== null &&
    !pratinjauMemuat &&
    rencana.tertahan.length === 0 &&
    alasan.trim().length >= MIN_ALASAN_BUKA &&
    !(perluTanggal && berlakuSampai === '');

  function centang(kode: string, nyala: boolean) {
    setPilih((p) => (p ? (nyala ? [...p, kode] : p.filter((k) => k !== kode)) : p));
  }

  async function simpan() {
    if (!data || !pilih) return;
    setSibuk(true);
    setError(null);
    setPesanSimpan(null);
    const { ok, json } = await minta(sesiId, {
      action: 'SESUAIKAN_TES',
      versi: data.versi,
      // Sama dengan paket lowongan = dikirim kosong: server menyamakan dan
      // melepas penanda "khusus".
      kode: samaPaket ? null : pilih,
      alasan: alasan.trim(),
      berlakuSampai: perluTanggal ? berlakuSampai : null,
    });
    setSibuk(false);
    if (!ok) {
      // Kalimatnya disusun sesudah daftar dibaca ulang (R4) — lihat efek pemuat.
      gagalRef.current = {
        pesan: json.message ?? 'Tes gagal diubah. Coba lagi.',
        pilih,
        nama: new Map(daftar.map((t) => [t.kode, t.nama])),
        versi: data.versi,
      };
      // T111 (18 November 2026): admin lain mungkin sudah mengubahnya — jendela
      // ini menampilkan susunan terbaru, bukan yang dibaca saat dibuka.
      setMuatKe((n) => n + 1);
      return;
    }
    berhasil({
      ditambah: json.ditambah ?? [],
      dibuang: json.dibuang ?? [],
      khusus: Boolean(json.khusus),
      berubah: !json.sudahCocok,
      selesai: Boolean(json.selesai),
      tesTeknisSaja: Boolean(json.tesTeknisSaja),
    });
  }

  /** Sebab tombol mati (pola 6) — satu kalimat jingga di kiri kaki. */
  const sebabMati =
    !data || !pilih
      ? null
      : pilih.length === 0
        ? 'Pilih minimal satu tes.'
        : !berubah
          ? 'Belum ada perubahan.'
          : rencana && rencana.tertahan.length > 0
            ? 'Ada tes yang sudah dikerjakan dan tidak bisa dikeluarkan.'
            : perluTanggal && berlakuSampai === ''
              ? 'Tanggal berlaku link belum diisi.'
              : alasan.trim().length < MIN_ALASAN_BUKA
                ? `Alasan minimal ${MIN_ALASAN_BUKA} huruf.`
                : null;
  const judul = data?.selesai ? 'Tambah tes' : 'Ubah tes';

  return (
    <JendelaKerja
      tutup={tutup}
      judul={judul}
      sub={data ? `${nama} · ${data.lowongan}` : nama}
      kaki={
        <>
          <SebabMati>{sebabMati}</SebabMati>
          <button type="button" onClick={tutup} className={tombolJendela('sekunder')}>
            Batal
          </button>
          <button
            type="button"
            onClick={() => void simpan()}
            disabled={!bisa || sibuk}
            className={tombolJendela('utama')}
          >
            {sibuk ? 'Menyimpan…' : pratinjauMemuat ? 'Menyiapkan pratinjau…' : data?.selesai ? 'Tambah tes' : 'Simpan tes'}
          </button>
        </>
      }
    >
      <div className={KELAS_ISI_BERBAGIAN}>
      <PeringatanDuaHrd lamaranIds={[lamaranId]} jendela="SESUAIKAN_TES" />
      {pesanSimpan && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">{pesanSimpan}</p>
      )}
      {error && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">{error}</p>}
      {!data && !error && <p className="text-isi text-jendela-abu">Membaca tes kandidat…</p>}
      {data && pilih && (
        <>
          <Bagian
            nomor={1}
            judul="Tes psikotes kandidat ini"
            inti={
              data.selesai
                ? 'Tes yang sudah dikerjakan tidak dibuka lagi; centang tes yang ditambahkan.'
                : 'Tes yang sudah dimulai terkunci. Yang belum dimulai boleh ditambah atau dikeluarkan.'
            }
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-meta text-jendela-abu">
                Paket lowongan: {data.paket.map((t) => t.nama).join(', ') || '—'}
              </span>
              {!samaPaket && kodePaket.length > 0 && (
                <button
                  type="button"
                  // Tes yang sudah dimulai tetap ikut walau tidak ada di paket.
                  onClick={() => setPilih([...new Set([...kodePaket, ...data.terkunci])])}
                  // T14 (23 November 2026): tombol sungguhan, bukan tautan teks kecil yang tidak terlihat.
                  className={kelasTombol('sekunder', 'kecil')}
                >
                  Samakan dengan paket lowongan
                </button>
              )}
            </div>
            <ul className="divide-y divide-jendela-garis-bagian rounded-xl border border-jendela-garis-kartu text-isi">
              {daftar.map((t) => (
                <li key={t.kode}>
                  <label className="flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2">
                    <span className="flex items-center gap-2 text-jendela-teks">
                      <input
                        type="checkbox"
                        checked={pilih.includes(t.kode)}
                        disabled={data.terkunci.includes(t.kode)}
                        onChange={(e) => centang(t.kode, e.target.checked)}
                      />
                      {t.nama}
                    </span>
                    <span className="flex gap-1.5">
                      {data.terkunci.includes(t.kode) && <Lencana nada="hijau">sudah dimulai, terkunci</Lencana>}
                      {kodePaket.includes(t.kode) && <Lencana nada="netral">paket lowongan</Lencana>}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            {pilih.length > 0 && !samaPaket && (
              <Info>
                Berbeda dari paket lowongan: kandidat ini ditandai “tes disusun khusus”. Paket lowongannya tidak
                berubah.
              </Info>
            )}
            {/* P6 (keputusan pemilik 28 November 2026): kandidat yang sudah di tes teknis
                tidak diinterupsi — tes baru menyusul sesudah tes teknis dikirim. Tampil hanya
                selama ada tes BARU yang dicentang. */}
            {data.tesTeknisMenunggu && pilih.some((k) => !data.kini.includes(k)) && <Info>{KALIMAT_TES_BARU_LANGSUNG}</Info>}
            {rencana && rencana.tertahan.length > 0 && (
              <p className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-isi text-jendela-merah">
                {rencana.tertahan.join(', ')} sudah dikerjakan, jadi tidak bisa dikeluarkan.
              </p>
            )}
          </Bagian>

          {perluTanggal && (
            <Bagian nomor={2} judul="Link berlaku sampai" inti="Link kandidat sudah lewat masa berlaku.">
              <IsianTanggal
                value={berlakuSampai}
                onChange={(v) => setBerlakuSampai(v)}
                className={`${KELAS_ISIAN_JENDELA} block`}
              />
            </Bagian>
          )}

          <Bagian nomor={perluTanggal ? 3 : 2} judul="Alasan" inti="Wajib, khusus admin, dan tercatat.">
            <textarea
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
              rows={2}
              aria-label="Alasan mengubah tes"
              placeholder="mis. kandidat ini tidak perlu CFIT"
              className={`${KELAS_AREA_JENDELA} w-full`}
            />
          </Bagian>

          <YangAkanTerjadi>
            {rencana && berubah && rencana.ditambah.length > 0 && (
              <li>Ditambahkan: {rencana.ditambah.map((t) => t.nama).join(', ')}.</li>
            )}
            {rencana && berubah && rencana.dibuang.length > 0 && (
              <li>Dikeluarkan: {rencana.dibuang.map((t) => t.nama).join(', ')}.</li>
            )}
            <li>Link tetap sama; kandidat cukup membuka ulang linknya.</li>
            <li>
              Tidak ada pesan yang dikirim otomatis. Sesudah disimpan, aplikasi menawarkan “Kirim ulang undangan”
              dengan link yang sama.
            </li>
          </YangAkanTerjadi>
        </>
      )}
      </div>
    </JendelaKerja>
  );
}
