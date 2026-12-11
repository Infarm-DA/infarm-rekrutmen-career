// Pecahan dari LamaranList.tsx (30 November 2026): satu bagian JSX halaman Progress rekrutmen,
// dipindah apa adanya. Dipanggil sebagai fungsi (bukan komponen) supaya pohon React sama persis.
import { DICEK, PENEGASAN } from './tipe-lamaran';
import { Fragment, type MouseEvent as PeristiwaMouse } from 'react';
import { IconCatatan } from '../_ui/Icons';
import { tabLamaranLabel } from '@/lib/labels';
import { naskahScreeningWa } from '@/lib/whatsapp';
import { sebutanPosisi, tandaLowonganTutup } from '@/lib/lowongan';
import { kelasTombol } from '../_ui/Tombol';
import { JUDUL_KHUSUS, LEBAR_TABEL_CSS, kolomTab, lebarCss, TAB_TANPA_KHUSUS, TAB_TANPA_STATUS } from '@/lib/kerangka-tabel';
import { Lencana } from '../_ui/Lencana';
import { KELAS_KARTU } from '../_ui/Kartu';
import { KELAS_TABEL } from '../_ui/Tabel';
import { KELAS_ISIAN } from '../_ui/Isian';
import { TombolTitikTiga } from '../_ui/MenuBaris';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import { pasangTautan } from '@/lib/naskah-undangan';
import { isiTemplateKiriman } from '@/lib/template-kiriman';
import type { HasilKirim } from './tipe-lamaran';
import { adaKapsulOrang, KapsulOrang, penandaStrip, SelStatus, susunStatus } from './SelStatus';
import { KonteksLamaran } from './useLamaranList';
import { Lampiran, samakan, usulanPosisi, waktuDibuka } from './bantu-baris';
import { MASSAL_TAB, statusLabel } from './aturan-baris';
import { PanelWa, TombolHalaman } from './PanelWa';

export function gambarBagianTabel(k: KonteksLamaran) {
  // Posisi = urutan tuple di useLamaranList(); yang bertanda komentar tidak dipakai bagian ini.
  const [
    /* posisiTersedia */,
    lowongan,
    totalLamaran,
    tab,
    /* urutKotak */,
    /* posisiDipilih */,
    /* cariDipilih */,
    /* berjalanDitutup */,
    /* sesiTanpaLamaran */,
    /* gandaCocok */,
    urutDibuka,
    /* perKeadaan */,
    /* keadaanDipilih */,
    /* perLencana */,
    /* lencanaDipilih */,
    /* perAlasan */,
    /* alasanDipilih */,
    /* sorot */,
    /* dariTab */,
    router,
    setMemuat,
    pindah,
    /* error */,
    setError,
    /* notice */,
    setNotice,
    alamatKe,
    /* dilewati */,
    setPilih,
    /* massalBusy */,
    jumlah,
    /* teksCari */,
    /* setTeksCari */,
    /* lompatKeHasil */,
    /* totalHasilCari */,
    /* jumlahSeluruhTab */,
    /* selisihHitungan */,
    /* perluTinjau */,
    tampil,
    /* tabKotakMasuk */,
    alamatDengan,
    terpilih,
    /* setJadwalBaru */,
    /* posisiDari */,
    /* setPindahFor */,
    /* setTanyaCadangan */,
    /* setKirimFor */,
    /* setTanyaPindah */,
    /* setTanyaKeputusanTes */,
    /* setTanyaOffering */,
    /* setKeluarFor */,
    /* antreanTerbuka */,
    /* setAntreanTerbuka */,
    /* antreanTab */,
    /* muatAntrean */,
    /* terputus */,
    /* setTerputus */,
    /* setHasilMassalFor */,
    /* lowonganTerurut */,
    sekarangMs,
    ukuranHalaman,
    halaman,
    dibukaTerakhir,
    siap,
    memuat,
    busy,
    setBusy,
    sorotAktif,
    setTanyaKirim,
    penerimaDari,
    pilih,
    barisMaks,
    setBarisMaks,
    menuFor,
    setMenuFor,
    pemicuRef,
    tolakFor,
    setRincianFor,
    waFor,
    setWaFor,
    waHari,
    setWaHari,
    waLewat,
    setWaLewat,
    waHasil,
    setWaHasil,
    waNaskah,
    setWaNaskah,
    waVersi,
    setWaVersi,
    waVersiId,
    setWaVersiId,
    jumlahDitampilkan,
    totalHalaman,
    pisahTindakan,
    baruTerkirim,
    setPerpanjangFor,
    sebutanUntuk,
  ] = k;
  // Posisi 201 — Perlu dicek & daftar hitam (putaran 4).
  const dicek = k[DICEK];
  // Posisi 202 — penegasan tingkat 1 di baris (putaran 6).
  const tanya = k[PENEGASAN];
  /** Satu baris tampil (dipakai tabel DAN kartu ponsel). */
  type Baris = (typeof tampil)[number];

  /**
   * Bahan satu baris yang dibaca tabel DAN kartu ponsel (10 Desember 2026).
   * Satu penyusun, supaya posisi, penanda "berbeda", dan susunan Status di
   * kartu tidak pernah menyimpang dari yang tertulis di tabel.
   */
  const dataBaris = (it: Baris) => {
    // Lamaran dari email tidak membawa posisi; subjeknya ditebak di sini
    // hanya untuk ditampilkan, tidak pernah disimpan tanpa dilihat HRD.
    const usulan = it.positionApplied ? null : usulanPosisi(it.subject);

    /**
     * Sebutan posisinya, lewat SATU fungsi bersama (`sebutanPosisi()`).
     *
     * Dipakai kolom ini, jendela tinjauan, dan naskah surat. Kalau masing-
     * masing menyusunnya sendiri, penyimpangannya muncul sebagai kandidat
     * yang di tabel tertulis "Internship Data Analyst" sementara surat
     * undangannya menyebut "Data Analyst" — lalu orangnya bertanya mana yang
     * benar.
     */
    const lowonganTerpetakan = it.positionId
      ? (lowongan.find((l) => l.id === it.positionId) ?? null)
      : null;
    const sebutan = sebutanPosisi(
      lowonganTerpetakan
        ? {
            name: lowonganTerpetakan.name,
            jabatan: lowonganTerpetakan.jabatan,
            posisi: lowonganTerpetakan.posisi,
          }
        : null,
      it.positionApplied ?? usulan,
    );

    /**
     * Bagian mana dari data diri kandidat yang tidak cocok dengan lamarannya.
     *
     * Nama yang di lamaran memang kosong TIDAK dihitung berbeda — banyak
     * akun email tidak memasang nama tampilan, dan menandainya sebagai
     * "berbeda" akan menyalakan peringatan pada hampir semua pelamar sampai
     * peringatannya berhenti berarti apa-apa.
     */
    const beda: string[] = [];
    if (it.kandidat) {
      if (it.applicantName && samakan(it.kandidat.nama) !== samakan(it.applicantName)) {
        beda.push('nama');
      }
      if (samakan(it.kandidat.email) !== samakan(it.applicantEmail)) beda.push('email');
    }
    const status = susunStatus(
      it,
      beda,
      sekarangMs,
      baruTerkirim.has(it.id),
      // Lowongan mode WhatsApp yang memasang prescreening tapi belum punya
      // template (H7b): kandidatnya TERTAHAN di Lolos CV, dan yang menahannya
      // perlu terbaca beserta jalan keluarnya. Sejak 27 Nov 2026 di kolom
      // Status (baris 2) — di kolom Posisi yang sempit ia terpotong.
      it.tab === 'LOLOS_CV' && it.keadaan === 'BELUM_DIKIRIM' && lowonganTerpetakan?.templatePrescreeningKurang
        ? `/hrd/template-pesan?tab=prescreening&lowongan=${encodeURIComponent(lowonganTerpetakan.id)}`
        : null,
    );
    return { lowonganTerpetakan, sebutan, beda, status };
  };

  /** Tombol ⋯ tabel DAN kartu ponsel membuka menu yang sama lewat sini. */
  const bukaMenu = (it: Baris, e: PeristiwaMouse<HTMLButtonElement>) => {
    if (menuFor?.id === it.id) {
      setMenuFor(null);
      return;
    }
    // Letaknya dicatat dari tombolnya, dan menunya digambar
    // `fixed` di luar tabel. Menu yang digambar di dalam sel
    // akan TERPOTONG — pembungkus tabel ini bergulir mendatar,
    // dan wadah yang bergulir memotong apa pun yang keluar dari
    // batasnya, termasuk ke bawah.
    const r = e.currentTarget.getBoundingClientRect();
    // Dekat dasar layar: menu dibuka ke ATAS supaya tidak terpotong (putaran 7).
    const ruangBawah = window.innerHeight - r.bottom;
    setMenuFor(
      ruangBawah < 280 && r.top > ruangBawah
        ? { id: it.id, x: r.right, y: r.top, bawah: window.innerHeight - r.top + 4 }
        : { id: it.id, x: r.right, y: r.bottom + 4 },
    );
  };

  /**
   * Penghubung `pemicuRef` ke tombol ⋯ yang TERLIHAT (kartu ponsel, 10 Desember 2026).
   *
   * Setiap baris kini punya dua tombol ⋯ — satu di tabel, satu di kartu — dan
   * salah satunya selalu tersembunyi (`display: none`). `tempelMenu()` membaca
   * letak menu dari `pemicuRef`; kalau yang terpasang tombol yang tersembunyi,
   * letaknya 0,0 dan menunya muncul di pojok layar. Karena itu hanya tombol
   * yang benar-benar digambar yang dipasang.
   */
  const refPemicu = (it: Baris) => (el: HTMLButtonElement | null) => {
    if (!el || menuFor?.id !== it.id || el.getClientRects().length === 0) return;
    pemicuRef.current = el;
    return () => {
      if (pemicuRef.current === el) pemicuRef.current = null;
    };
  };

  /**
   * Panel yang terbuka dari menu Tindakan (naskah WhatsApp, tautan yang baru
   * terbit) beserta catatan tersimpan. Digambar di baris panel tabel DAN di
   * kartu ponsel — satu sumber, jadi yang dilihat di HP sama dengan di laptop.
   */
  const gambarPanel = (it: Baris, sedang: boolean) => (
    <>
      {waFor === it.id && (
        <PanelWa
          it={it}
          hari={waHari}
          setHari={setWaHari}
          lewat={waLewat}
          setLewat={setWaLewat}
          hasil={waHasil?.id === it.id ? waHasil : null}
          naskah={waNaskah}
          setNaskah={setWaNaskah}
          versi={
            waHasil?.id === it.id && waVersi.length > 0
              ? {
                  daftar: waVersi,
                  id: waVersiId,
                  ganti: (id) => {
                    const v = waVersi.find((x) => x.id === id);
                    if (!v || !waHasil) return;
                    setWaVersiId(id);
                    setWaNaskah(
                      pasangTautan(
                        isiTemplateKiriman(v.isi, {
                          nama: it.applicantName,
                          posisi: sebutanUntuk(it),
                          tenggat: waHasil.berlakuSampai,
                        }).teks,
                        waHasil.link,
                      ),
                    );
                  },
                }
              : null
          }
          sedang={sedang}
          tutup={() => {
            setWaFor(null);
            setWaHasil(null);
          }}
          /**
           * Lewat EMAIL, aplikasi yang mengirim — jadi ditegaskan dulu.
           * Lewat WhatsApp tidak ada yang dikirim aplikasi: tautannya
           * cuma disiapkan, dan yang menekan kirim terakhir HRD sendiri
           * di WhatsApp-nya.
           */
          minta={
            waLewat === 'EMAIL'
              ? (lanjut) =>
                  setTanyaKirim({
                    judul:
                      it.tab === 'TES_TEKNIS'
                        ? 'Kirim link tes teknis?'
                        : 'Kirim link form?',
                    jenisSurat:
                      it.tab === 'TES_TEKNIS' ? 'link tes teknis' : 'link form',
                    // Link ujian/form dikirim ke email LAMARAN (api/hrd/screening/tautan).
                    penerima: [{ ...penerimaDari(it), email: it.applicantEmail }],
                    labelLanjut: 'Ya, terbitkan dan kirim',
                    catatan: (
                      <>
                        Linknya <strong>baru diterbitkan sekarang</strong> dan berlaku{' '}
                        {waHari} hari. Kalau orang ini sudah pernah dikirimi link sejenis,{' '}
                        <strong>yang lama mati</strong>.
                      </>
                    ),
                    jalankan: lanjut,
                  })
              : null
          }
          terbitkan={async () => {
            setBusy(it.id);
            setError(null);
            setNotice(null);
            try {
              const res = await fetch('/api/hrd/screening/tautan', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                // Jenis tautan ditentukan TAB tempat orangnya berada — bukan
                // pilihan di layar. Sejak form kandidat berangkat bersama
                // undangan interview (29 Agustus 2026), panel ini cuma
                // dipakai tab Tes teknis; percabangannya tetap ditulis
                // supaya jenis ketiga nanti tidak diam-diam jadi FORM.
                body: JSON.stringify({
                  applicationId: it.id,
                  validForDays: waHari,
                  jenis: it.tab === 'TES_TEKNIS' ? 'UJIAN' : 'FORM',
                  kirimEmail: waLewat === 'EMAIL',
                }),
              });
              const out = await res.json().catch(() => null);
              if (!res.ok) {
                setError(out?.message ?? 'Link gagal dibuat.');
                return;
              }
              const berlakuSampai = new Intl.DateTimeFormat('id-ID', {
                dateStyle: 'long',
                timeZone: 'Asia/Jakarta',
              }).format(new Date(String(out.expiresAt)));
              setWaHasil({
                id: it.id,
                link: String(out.link),
                berlakuSampai,
                // Apa adanya dari server: `null` kalau memang tidak
                // diminta dikirim. Layar tidak menyimpulkan sendiri dari
                // pilihan salurannya — yang tahu suratnya berangkat atau
                // tidak cuma yang mencoba mengirimkannya.
                email: (out.email as HasilKirim | null) ?? null,
              });
              let naskahWa = naskahScreeningWa({
                nama: it.applicantName,
                posisi: sebutanUntuk(it),
                tautan: String(out.link),
                berlakuSampai,
                // Dari jawaban server, bukan tebakan layar: yang tahu
                // naskah mana yang benar-benar ikut adalah yang
                // membekukannya saat tautan diterbitkan.
                adaNaskah: out.naskahJudul !== null,
              });
              // Tautan UJIAN (27 Oktober 2026): bunyinya dari template
              // "Tes teknis" di Template pesan — satu versi WhatsApp aktif
              // dipilih acak. Naskah kode di atas tinggal cadangan.
              setWaVersi([]);
              setWaVersiId(null);
              if (it.tab === 'TES_TEKNIS') {
                const tpl = (await fetch('/api/hrd/kiriman', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ action: 'TEMPLATE_PSIKOTES', jenis: 'UJIAN' }),
                })
                  .then((r) => (r.ok ? r.json() : null))
                  .catch(() => null)) as { wa?: { id: string; sebutan: string; isi: string }[] } | null;
                const versi = tpl?.wa ?? [];
                if (versi.length > 0) {
                  const v = versi[Math.floor(Math.random() * versi.length)];
                  setWaVersi(versi);
                  setWaVersiId(v.id);
                  naskahWa = pasangTautan(
                    isiTemplateKiriman(v.isi, {
                      nama: it.applicantName,
                      posisi: sebutanUntuk(it),
                      tenggat: berlakuSampai,
                    }).teks,
                    String(out.link),
                  );
                }
              }
              setWaNaskah(naskahWa);
              // Kolom keadaan di kartu ikut berubah. Dimuat ulang supaya
              // kartu tidak tetap menunjukkan keadaan sebelum tautan ini
              // ada — HRD yang membaca layar basi akan menerbitkan dua kali.
              router.refresh();
            } catch {
              setError(
                'Koneksi terputus, tapi linknya mungkin sudah dibuat. Muat ulang halaman dan periksa dulu sebelum membuat lagi.',
              );
            } finally {
              setBusy(null);
            }
          }}
          perpanjang={() => {
            // Tautan yang diperpanjang SELALU yang tersimpan di barisnya.
            const target = it.ujian;
            if (!target) return;
            setWaFor(null);
            setPerpanjangFor({
              sasaran: { jenis: 'TAUTAN', tautanId: target.id, sebutan: 'tautan tes teknis' },
              nama: it.applicantName ?? it.applicantEmail,
              tenggatLama: target.expiresAt,
            });
          }}
          salin={async (teks: string) => {
            try {
              await navigator.clipboard.writeText(teks);
              setNotice('Tersalin.');
            } catch {
              setError('Browser menolak menyalin. Blok teksnya, lalu salin manual.');
            }
          }}
        />
      )}

      {it.note && (
        <p className="mt-2 text-meta text-tinta-redup">
          {it.status === 'IGNORED' ? 'Alasan tidak lolos' : 'Catatan'}: {it.note}
        </p>
      )}
    </>
  );

  return (
    <>


      {/**
       * Tingginya dibatasi ±20 baris lalu bergulir SENDIRI (permintaan HRD).
       *
       * Yang bergulir isinya, bukan halamannya — jadi bilah tab dan tombol
       * tindakan massal tetap terlihat selagi menelusuri daftar panjang. Kepala
       * kolomnya `sticky` supaya tidak ikut hilang saat digulir; tabel yang
       * kehilangan kepala kolom di baris ketujuh puluh berhenti bisa dibaca.
       *
       * Tingginya TETAP sejak tabel pakem (9j, 5 November 2026) — dulu `max-h`,
       * sehingga tab pendek membuat seluruh area di bawahnya melompat naik.
       */}
      <div className={`${KELAS_KARTU} overflow-hidden`}>
      {/* `scrollbar-gutter: stable` (26 Oktober 2026): scrollbar tegak wadah ini
          dulu hanya muncul kalau barisnya lebih dari ±20, dan di Windows ia
          memakan ±17px — kolom berlebar sisa ikut menyempit tiap pindah tab atau
          saringan. Ruangnya sekarang selalu disediakan. */}
      {/* TABEL PAKEM (9j, keputusan pemilik 5 November 2026) — SATU kerangka
          kolom untuk semua tab (`KOLOM_PAKEM`, kerangka-tabel.ts, dikunci
          cek:tahap). Lebar tetap; hanya Pelamar & Posisi yang melebar di layar
          > 1440 (satuan `cqw` wadah ini). Tinggi area tetap (kepala 45 + 8 baris
          × 78) dan ruang scrollbar selalu disediakan, jadi pindah tab, halaman,
          atau saringan tidak menggeser apa pun — yang berubah hanya isi. */}
      {/* Di bawah `sm` (640px) tabel disembunyikan dan diganti kartu (di bawah),
          10 Desember 2026: lebar pakem tetap dipertahankan di ponsel, jadi nama
          pelamar terpotong jadi "Kandi…". Mulai `sm` tabelnya persis seperti dulu. */}
      <div className="hidden h-[669px] overflow-auto [container-type:inline-size] [scrollbar-gutter:stable] sm:block">
      <table className={`${KELAS_TABEL.tabel} table-fixed`} style={{ width: LEBAR_TABEL_CSS }}>
        <colgroup>
          {kolomTab(tab).map((k) => (
            <col key={k.kunci} style={{ width: lebarCss(k) }} />
          ))}
        </colgroup>
        {/* `sticky` supaya kepala kolom tetap terlihat selagi isinya digulir.
            `z-10` menahannya di atas isi baris. */}
        <thead className="sticky top-0 z-10">
          <tr>
            {/* Centang SELALU ada (tabel pakem): di tab tanpa aksi massal ia
                tampil mati, supaya kolom Pelamar tidak bergeser.
                Centang & Pelamar menempel di kiri hanya mulai `sm` (putaran 3):
                di HP 360px lebar keduanya + kolom Tindakan yang menempel di
                kanan melebihi layar, dan Pelamar menutupi tombol baris. */}
            <th scope="col" className={`${KELAS_TABEL.kepalaPakem} sm:sticky sm:left-0 z-20 pl-4`}>
              <input
                type="checkbox"
                aria-label={`Pilih semua yang ditampilkan (${tampil.length})`}
                title={
                  !siap
                    ? 'Memuat…'
                    : MASSAL_TAB[tab].length > 0
                      ? `Pilih semua yang ditampilkan (${tampil.length})`
                      : 'Tab ini tidak punya tindakan massal'
                }
                disabled={tampil.length === 0 || MASSAL_TAB[tab].length === 0 || memuat || !siap}
                checked={terpilih.length === tampil.length && tampil.length > 0}
                onChange={(e) => setPilih(e.target.checked ? tampil.map((i) => i.id) : [])}
                className="h-4 w-4 accent-brand-600 disabled:opacity-40"
              />
            </th>
            <th scope="col" className={`${KELAS_TABEL.kepalaPakem} sm:sticky sm:left-[44px] z-20`}>Pelamar</th>
            {TAB_TANPA_STATUS.includes(tab) ? null : <th scope="col" className={KELAS_TABEL.kepalaPakem}>Status</th>}
            {TAB_TANPA_KHUSUS.includes(tab) ? null : (
            <th scope="col" className={`${KELAS_TABEL.kepalaPakem} truncate`}>
              {JUDUL_KHUSUS[tab]}
              {tab === 'INTERVIEW' && <span aria-hidden> ▲</span>}
            </th>
            )}
            <th scope="col" className={KELAS_TABEL.kepalaPakem}>Posisi</th>
            <th scope="col" className={KELAS_TABEL.kepalaPakem}>Diterima</th>
            <th scope="col" className={KELAS_TABEL.kepalaPakem}>CV</th>
            {/* T055: di layar < 1440px (mis. 1366) Tindakan menempel di kanan, seperti
                Centang + Pelamar di kiri — lebar pakem kolom tidak diubah. */}
            <th scope="col" className={`${KELAS_TABEL.kepalaPakem} sticky right-0 z-20 pr-4 text-right`}>Tindakan</th>
          </tr>
        </thead>
        <tbody>
      {/* BARIS KERANGKA selama memuat (tabel pakem 9j) — setinggi baris biasa,
          kolom yang sama, jadi tidak ada yang melompat saat data tiba. */}
      {memuat ? (
        Array.from({ length: 8 }, (_, i) => (
          <tr key={`kerangka-${i}`} aria-hidden className="h-[78px] bg-white">
            {kolomTab(tab).map((k) => (
              <td key={k.kunci} className={`${KELAS_TABEL.selPakem} overflow-hidden`}>
                {k.kunci === 'pilih' ? (
                  <span className="mt-0.5 block h-4 w-4 rounded bg-zinc-100" />
                ) : k.kunci === 'tindakan' ? (
                  <span className="ml-auto block h-9 w-40 animate-pulse rounded-lg bg-zinc-100" />
                ) : (
                  <>
                    <span className="block h-4 w-3/4 animate-pulse rounded bg-zinc-100" />
                    <span className="mt-2 block h-3 w-1/2 animate-pulse rounded bg-zinc-100" />
                  </>
                )}
              </td>
            ))}
          </tr>
        ))
      ) : (
      <>
      {/* Kosongnya tab yang menunggu HRD adalah KABAR BAIK, dan kalimatnya
          sebaiknya mengatakan begitu — bukan "tidak ada data", yang terbaca
          seperti sesuatu yang hilang.

          Satu-satunya keadaan kosong di halaman ini (27 Oktober 2026): kartu
          kosong terpisah di atas tabel dibuang, karena mengulang baris ini.
          "Belum ada lamaran tercatat" hanya kalau SELURUH database kosong —
          `items` cuma berisi tab yang dibuka, jadi tab kosong biasa dulu ikut
          berbunyi begitu. */}
      {tampil.length === 0 && (
        <tr>
          <td colSpan={kolomTab(tab).length} className="px-4 py-12 text-center text-isi text-tinta-redup">
            {totalLamaran === 0
              ? 'Belum ada lamaran. Tekan “+ Input lamaran” untuk menarik email, mengetik manual, atau mengimpor CSV.'
              : tab === 'BELUM_SCREENING'
                ? 'Tidak ada lamaran yang menunggu diputuskan.'
                : `Belum ada lamaran di “${tabLamaranLabel[tab].text}”.`}
          </td>
        </tr>
      )}

      {tampil.map((it) => {
        const badge = statusLabel[it.status];
        const sedang = busy === it.id;
        const { lowonganTerpetakan, sebutan, status } = dataBaris(it);

        /**
         * Apakah baris kedua di bawah lamaran ini perlu digambar sama sekali.
         *
         * Baris itu hanya wadah untuk panel yang terbuka dari menu Tindakan —
         * kotak alasan, naskah WhatsApp, tautan yang baru terbit — beserta
         * catatan yang sudah tersimpan. Sejak "Rincian lamaran" pindah jadi
         * jendela mengambang, isinya kosong pada hampir semua baris, dan sel
         * kosong yang tetap digambar tetap memakan tinggi `pb-3`-nya: tiga
         * ratus lamaran berarti separuh daftar tergeser keluar layar tanpa satu
         * pun keterangan tambahan yang didapat.
         */
        const adaPanel =
          tolakFor === it.id ||
          waFor === it.id;
        const penanda = penandaStrip(it.tab, status);
        const berkapsul = adaKapsulOrang(it) || penanda.length > 0;
        const latar =
          sorotAktif === it.id ? 'bg-amber-50' : pilih.includes(it.id) ? KELAS_TABEL.terpilih : 'bg-white hover:bg-zinc-50';
        // Baris + strip kapsulnya terbaca SATU kandidat: latarnya ikut bersama saat disorot.
        const sorotBersama = sorotAktif !== it.id && !pilih.includes(it.id);

        return (
          <Fragment key={it.id}>
            {/* Baris yang dicentang berlatar hijau sangat muda (mockup Oktober
                2026) — yang akan terkena tindakan massal terbaca sekilas. */}
            <tr
              id={`lamaran-${it.id}`}
              className={`align-top transition-colors duration-700 ${latar} ${
                sorotAktif === it.id ? 'shadow-[inset_0_0_0_2px_theme(colors.amber.300)]' : ''
              } ${
                // Tanpa garis di antara baris dan strip kapsulnya.
                berkapsul
                  ? `h-[58px] [&>td]:border-b-0 [&>td]:pb-1 ${sorotBersama ? '[&:has(+tr:hover)]:bg-zinc-50' : ''}`
                  : 'h-[78px]'
              }`}
            >
              {/* Kolom centang selalu ada walau tabnya tidak punya tindakan
                  massal — kolom yang muncul-hilang membuat lebar seluruh tabel
                  bergeser tiap ganti tab, dan mata kehilangan tempat membaca. */}
              {/* Pilih + Pelamar menempel di kiri saat digulir menyamping;
                  latarnya `inherit` dari baris (putih / disentuh / terpilih). */}
              <td className={`${KELAS_TABEL.selPakem} sm:sticky sm:left-0 z-[1] bg-inherit pl-4`}>
                {/* Selalu ada (tabel pakem); mati di tab tanpa aksi massal. Fieldset
                    mati sampai siap: centang sebelum itu tampak tanpa masuk `pilih`. */}
                <fieldset disabled={!siap} className="contents">
                <input
                  type="checkbox"
                  aria-label={`Pilih ${it.applicantName ?? it.applicantEmail}`}
                  disabled={MASSAL_TAB[it.tab].length === 0}
                  title={
                    MASSAL_TAB[it.tab].length === 0
                      ? 'Tab ini tidak punya tindakan massal'
                      : !siap
                        ? 'Memuat…'
                        : undefined
                  }
                  checked={pilih.includes(it.id)}
                  onChange={(e) =>
                    setPilih((lama) =>
                      e.target.checked ? [...lama, it.id] : lama.filter((x) => x !== it.id),
                    )
                  }
                  className="mt-0.5 h-4 w-4 accent-brand-600 disabled:opacity-40"
                />
                </fieldset>
              </td>

              {/* PELAMAR — nama, alamat, nomor. Ketiganya satu kolom karena
                  ketiganya menjawab satu pertanyaan: ini siapa. */}
              <td className={`${KELAS_TABEL.selPakem} sm:sticky sm:left-[44px] z-[1] bg-inherit overflow-hidden`}>
                {/* Tanpa ubin inisial sejak mockup Oktober 2026: nama 13/600
                    di atas alamat 12px sudah cukup jadi jangkar mata, dan ubin
                    itu memakan lebar kolom yang justru dibutuhkan nama panjang. */}
                <div className="min-w-0">
                  {/* Nama boleh DUA baris (26 Oktober 2026), lalu dipotong;
                      utuhnya di tooltip dan Rincian. */}
                  {/* Ikon catatan (keputusan pemilik 5 November 2026): kandidat yang punya
                      catatan HRD diberi ikon kecil di samping namanya — isinya saat
                      disorot (dipotong), lengkapnya di Detail kandidat. Ikon 14px di
                      baris nama yang sama: tinggi baris & lebar kolom tidak berubah. */}
                  <p className="flex min-w-0 items-center gap-1 font-bold text-tinta">
                    <span className="truncate" title={it.applicantName ?? it.applicantEmail}>
                      {it.applicantName ?? it.applicantEmail}
                    </span>
                    {it.note && (
                      <span
                        className="shrink-0 text-tinta-redup"
                        title={`Catatan: ${it.note.length > 200 ? `${it.note.slice(0, 200)}…` : it.note}`}
                        aria-label="Ada catatan HRD"
                      >
                        <IconCatatan className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </p>
                  {/* Alamat dan nomor SATU baris (21 Oktober 2026): baris tabel
                      paling tinggi dua baris. Utuhnya di tooltip dan Rincian.
                      Kapsul "Lamaran ganda" / "Pernah melamar …" (R-01, 27 Nov 2026,
                      menggantikan keping ⧉) di strip selebar tabel di bawah baris ini
                      (8 Desember 2026, keputusan pemilik): di kolom ini terpotong. */}
                  <p className="flex min-w-0 items-center text-meta text-tinta-redup">
                    <span className="truncate" title={[it.applicantEmail, it.phone].filter(Boolean).join(' · ')}>
                      {it.applicantEmail}
                      {it.phone && <> · {it.phone}</>}
                    </span>
                  </p>
                </div>
              </td>

              {/* KEADAAN — seluruh penanda dikumpulkan di satu kolom, paling tinggi
                  DUA baris. Sejak 13 November 2026 susunannya diputuskan
                  `susunStatus()` + `susunPenanda()`, bukan `flex-wrap`: yang
                  tidak muat dikumpulkan di "+N" bertooltip, bukan terpotong
                  diam-diam (dulu "Diam N hari", "Cek nama", dan "Penilaian
                  berubah" hilang tanpa tanda). */}
              {TAB_TANPA_STATUS.includes(it.tab) ? null : (
              <td className={`${KELAS_TABEL.selPakem} overflow-hidden`}>
                <SelStatus s={status} />
              </td>
              )}
              {/* KOLOM KHUSUS TAB (tabel pakem 9j) — slot dan lebar yang sama di
                  semua tab; isinya dihitung server (`isiKolomKhusus()`): Sumber ·
                  Prescreening · Progres tes · Jadwal interview · Penawaran ·
                  Tanggal masuk · Dicadangkan · Mundur · Alasan. Dua baris, sisanya
                  "…" dengan teks lengkap saat disorot. */}
              {TAB_TANPA_KHUSUS.includes(it.tab) ? null : (
              <td className={`${KELAS_TABEL.selPakem} overflow-hidden`}>
                {(() => {
                  const k = it.khusus;
                  const lengkap = [k.baris1, k.baris2, k.sorot].filter(Boolean).join(' — ');
                  return (
                    <div title={lengkap}>
                      <span className={`block truncate ${k.baris1 === '—' ? 'text-zinc-400' : 'text-tinta'}`}>{k.baris1}</span>
                      {(k.baris2 || k.titik) && (
                        <span className="flex min-w-0 items-center gap-1.5">
                          {k.titik && (
                            <span className="flex shrink-0 gap-[2px]" aria-hidden>
                              {Array.from({ length: k.titik.total }, (_, i) => (
                                <span
                                  key={i}
                                  className={`h-[5px] w-[6px] rounded-full ${i < k.titik!.selesai ? 'bg-brand-600' : 'bg-zinc-200'}`}
                                />
                              ))}
                            </span>
                          )}
                          {k.baris2 && <span className="truncate text-meta text-tinta-redup">{k.baris2}</span>}
                        </span>
                      )}
                    </div>
                  );
                })()}
              </td>
              )}
              {/**
               * Kolom posisi menampilkan **PEMETAAN HRD**, bukan ketikan
               * pelamarnya (31 Agustus 2026, keputusan HRD).
               *
               * Bentuknya jenjang + posisi — "Internship Data Analyst" — karena
               * satu posisi bisa dibuka di dua jenjang sekaligus, dan "Data
               * Analyst" saja tidak bisa membedakannya.
               *
               * Yang BELUM dipetakan tidak dikosongkan: ketikan dari subjek email
               * tetap ditampilkan, dengan penanda supaya tidak tertukar dengan
               * keputusan orang. Kalau tidak dibedakan, kolom ini kadang berisi
               * pilihan HRD dan kadang berisi tulisan pelamar, tanpa cara
               * membedakan keduanya.
               */}
              <td className={`${KELAS_TABEL.selPakem} overflow-hidden`}>
                {sebutan.teks ? (
                  <>
                    {/* Satu baris, lencananya di baris kedua (21 Oktober 2026). */}
                    <span
                      title={sebutan.teks}
                      className={`block truncate ${sebutan.dipetakan ? 'text-tinta' : 'text-meta text-tinta-redup'}`}
                    >
                      {sebutan.teks}
                    </span>
                    {!sebutan.dipetakan && (
                      <span className="mt-1 block">
                        <Lencana nada="amber">belum dipetakan</Lencana>
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-zinc-400">—</span>
                )}
                {/* Keputusan HRD 21 Oktober 2026: lowongan yang ditutup tidak
                    menghentikan proses kandidatnya, tapi barisnya DITANDAI di
                    tab mana pun — yang menjadwalkan interview atau mengirim
                    penawaran perlu tahu lowongannya sudah tidak menerima orang. */}
                {(() => {
                  const tanda = lowonganTerpetakan ? tandaLowonganTutup(lowonganTerpetakan.status) : null;
                  return tanda ? (
                    <span className="mt-1 block">
                      <Lencana nada={tanda.nada}>{tanda.teks}</Lencana>
                    </span>
                  ) : null;
                })()}
              </td>

              <td className={`${KELAS_TABEL.selPakem} overflow-hidden whitespace-nowrap text-tinta`}>
                {/* Zonanya DIPASANG TEGAS ke WIB, bukan mengikuti jam laptop
                    yang membuka. Aturan yang sama dengan JamSekarang di bilah
                    atas, dan di kolom ini akibatnya bukan cuma jamnya: tanggal
                    lamaran ketikan tersimpan pukul 00.00 WIB, jadi di komputer
                    yang zonanya belum dibetulkan ia mundur satu HARI. */}
                {new Date(it.receivedAt).toLocaleString('id-ID', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                  timeZone: 'Asia/Jakarta',
                })}

                {/* Tombol "Rincian" di sel ini DIBUANG (keputusan 9h butir 4, 30 Oktober
                    2026) — satu jalan ke panel Detail kandidat, lewat menu ⋯. */}
              </td>

              {/* `overflow-hidden` DI SEL-nya, bukan cuma di dalamnya.
                  Sel tabel bawaannya membiarkan isinya meluber walau tabelnya
                  `table-fixed`, dan yang meluber di sini menabrak kolom
                  Tindakan sampai tombolnya tidak bisa ditekan. */}
              <td className={`${KELAS_TABEL.selPakem} overflow-hidden`}>
                {(() => {
                  /* Penanda CV yang sudah dibuka akun ini (15 September 2026).
                     Jam saja kalau hari ini, tanggal + jam kalau lebih lama.
                     Muncul setelah halaman dimuat ulang, bukan seketika saat CV
                     diklik: pencatatannya di server, saat berkasnya diambil.
                     "Belum dibuka" hanya saat urutan menurut CV dibuka aktif —
                     di sana ia menerangkan kenapa barisnya di bawah. */
                  const dibuka = dibukaTerakhir[it.id] ? (
                    // Diringkas "✓ 10.32" karena menumpang di baris berkas; kata
                    // "dibuka" ada di tooltipnya.
                    <span
                      className="text-meta text-tinta-redup"
                      title={`CV dibuka ${waktuDibuka(dibukaTerakhir[it.id], sekarangMs)}`}
                    >
                      ✓ {waktuDibuka(dibukaTerakhir[it.id], sekarangMs)}
                    </span>
                  ) : urutDibuka ? (
                    <span className="text-meta text-tinta-redup">belum dibuka</span>
                  ) : null;

                  if (it.attachments.length === 0) {
                    return (
                      <>
                        <span className="block text-meta text-tinta-redup">
                          {/* T067: "buka di sumbernya" hanya kalau memang ada link CV. */}
                          {it.source === 'EMAIL' ? 'tidak ada lampiran' : it.sourceUrl ? 'buka di sumbernya' : 'tanpa CV'}
                        </span>
                        {dibuka && <span className="mt-1 block">{dibuka}</span>}
                      </>
                    );
                  }

                  /* Lebih dari dua berkas: daftarnya di jendela Rincian saja
                     (21 Oktober 2026, permintaan HRD) — baris tabel paling
                     tinggi dua baris, dan tiga keping berkas sudah tiga baris. */
                  if (it.attachments.length > 2) {
                    return (
                      <>
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate text-isi text-tinta">
                            {it.attachments.length} berkas terlampir
                          </span>
                          {dibuka && <span className="shrink-0">{dibuka}</span>}
                        </span>
                        <button
                          type="button"
                          onClick={() => setRincianFor(it.id)}
                          className="mt-1 block text-meta font-medium text-brand-600 transition hover:text-brand-750"
                        >
                          Lihat di Rincian
                        </button>
                      </>
                    );
                  }

                  /* Satu keping satu baris, dan penanda dibuka menumpang di ujung
                     baris pertama — dua berkas + penanda tetap dua baris.
                     `min-w-0 flex-1` pada kepingnya yang membuat nama panjang
                     terpotong alih-alih meluber ke kolom Tindakan. */
                  return (
                    <span className="flex w-full min-w-0 flex-col gap-1">
                      {it.attachments.map((a, i) => (
                        <span key={a.id} className="flex min-w-0 items-center gap-2">
                          <span className="flex min-w-0 flex-1">
                            <Lampiran lamaranId={it.id} berkas={a} />
                          </span>
                          {i === 0 && dibuka && <span className="shrink-0">{dibuka}</span>}
                        </span>
                      ))}
                    </span>
                  );
                })()}
              </td>

              <td className={`${KELAS_TABEL.selPakem} sticky right-0 z-[1] bg-inherit whitespace-nowrap pr-4 text-right`}>
                {/**
                 * Tombol utama + ⋯ (mockup Oktober 2026) — lihat
                 * `tindakanBaris()`. Menu ⋯ tetap digambar di luar tabel; yang
                 * berubah cuma pemicunya, dari "Tindakan ▾" jadi tombol ikon.
                 */}
                {tanya.tanyaBaris?.id === it.id ? (
                  // Tingkat 1 (mockup PenegasanContoh): tombol berubah jadi pertanyaan DI BARIS.
                  // Kolomnya sempit, jadi pertanyaannya menimpa sel di sebelah kirinya.
                  <span className="relative block h-8">
                    <span className="absolute right-0 top-1/2 z-[3] -translate-y-1/2 whitespace-nowrap bg-white shadow-sm">{tanya.isiTanyaBaris(it)}</span>
                  </span>
                ) : (() => {
                  const { utama, lain } = pisahTindakan(it);
                  // Fieldset mati sampai siap mematikan SEMUA tombol baris sekaligus
                  // (±30 tombol utama di tindakanBaris()); tautan <Link> tidak ikut —
                  // tautan memang bekerja tanpa JavaScript. `contents`: tidak
                  // mengubah susunan sel.
                  return (
                    <fieldset disabled={!siap} className="contents">
                    <span
                      className="inline-flex items-center justify-end gap-1.5"
                      aria-busy={!siap || undefined}
                      title={siap ? undefined : 'Memuat…'}
                    >
                      {/* "Sudah dicek" (putaran 4, mockup InboxPerluDicek) — Inbox saja; di tab
                          lain kolom ini tidak cukup lebar, tombolnya di menu ⋯. */}
                      {it.perluDicek && it.tab === 'BELUM_SCREENING' && (
                        <button
                          type="button"
                          onClick={() => void dicek.sudahDicek(it.id)}
                          disabled={dicek.sedangDicek === it.id}
                          title={it.sebabDicek ? `Belum dicek: ${it.sebabDicek}. Tercatat siapa & kapan; kapsulnya tetap tampil.` : undefined}
                          className={kelasTombol('sekunder', 'kecil', '!px-2')}
                        >
                          Sudah dicek
                        </button>
                      )}
                      {utama?.gambar(kelasTombol('utama', 'baris'))}
                      {lain.length > 0 && (
                <TombolTitikTiga
                  label={`Tindakan lain untuk ${it.applicantName ?? it.applicantEmail}`}
                  ref={refPemicu(it)}
                  aria-haspopup="menu"
                  aria-expanded={menuFor?.id === it.id}
                  onClick={(e) => bukaMenu(it, e)}
                />
                      )}
                    </span>
                    </fieldset>
                  );
                })()}
              </td>
            </tr>

            {/* STRIP KAPSUL (8 Desember 2026, keputusan pemilik) — BLACKLIST · Lamaran ganda ·
                Pernah melamar, semuanya satu baris melewati kolom; hanya kalau ada isinya. */}
            {berkapsul && (
              <tr data-strip-kapsul className={`align-top transition-colors duration-700 ${latar} ${sorotBersama ? '[tr:hover+&]:bg-zinc-50' : ''}`}>
                <td className="border-b border-zinc-100" />
                <td colSpan={kolomTab(tab).length - 1} className="border-b border-zinc-100 px-3 pb-3 pt-0.5">
                  <KapsulOrang it={it} penanda={penanda} buka={() => setRincianFor(it.id)} lompat={(id) => router.push(alamatKe(id, it.tab))} />
                </td>
              </tr>
            )}

            {/* BARIS PANEL — selebar tabel, dan hanya digambar kalau memang
                ada isinya.

                Panel yang digambar di dalam satu sel akan menyempit seukuran
                kolomnya, dan kotak alasan selebar empat sentimeter tidak bisa
                diisi siapa pun. Karena itu ia baris tersendiri, bukan menumpang
                sel Tindakan. */}
            {adaPanel && (
            <tr>
              <td colSpan={kolomTab(tab).length} className={`${KELAS_TABEL.selPakem} px-4 pt-0`}>

            {/* Panel tolak di baris DIGANTI jendela Tidak lolos berpilihan kabar (20 Oktober 2026). */}

            {gambarPanel(it, sedang)}
              </td>
            </tr>
            )}
          </Fragment>
        );
      })}
      </>
      )}
        </tbody>
      </table>
      </div>

      {/* KARTU PONSEL (< 640px, 10 Desember 2026, disetujui HRD). Satu kartu per
          baris, dari `tampil` yang sama dan bahan yang sama dengan tabel
          (`dataBaris()`, `SelStatus`, `pisahTindakan()`, `bukaMenu()`,
          `gambarPanel()`) — tidak ada aturan kedua. Centangnya memakai `pilih`
          yang sama, jadi tindakan massal tetap bekerja. Nama ditulis UTUH
          (boleh dua baris); itulah alasan kartu ini ada. */}
      <div className="divide-y divide-zinc-100 sm:hidden">
        {memuat ? (
          Array.from({ length: 4 }, (_, i) => (
            <div key={`kerangka-kartu-${i}`} aria-hidden className="space-y-2 px-4 py-3">
              <span className="block h-4 w-3/4 animate-pulse rounded bg-zinc-100" />
              <span className="block h-3 w-1/2 animate-pulse rounded bg-zinc-100" />
              <span className="block h-11 w-full animate-pulse rounded-lg bg-zinc-100" />
            </div>
          ))
        ) : tampil.length === 0 ? (
          <p className="px-4 py-12 text-center text-isi text-tinta-redup">
            {totalLamaran === 0
              ? 'Belum ada lamaran. Tekan “+ Input lamaran” untuk menarik email, mengetik manual, atau mengimpor CSV.'
              : tab === 'BELUM_SCREENING'
                ? 'Tidak ada lamaran yang menunggu diputuskan.'
                : `Belum ada lamaran di “${tabLamaranLabel[tab].text}”.`}
          </p>
        ) : (
          tampil.map((it) => {
            const sedang = busy === it.id;
            const { lowonganTerpetakan, sebutan, status } = dataBaris(it);
            const { utama, lain } = pisahTindakan(it);
            const nama = it.applicantName ?? it.applicantEmail;
            const tanda = lowonganTerpetakan ? tandaLowonganTutup(lowonganTerpetakan.status) : null;
            const adaPanel = tolakFor === it.id || waFor === it.id;
            return (
              <div
                key={it.id}
                id={`lamaran-kartu-${it.id}`}
                className={`px-4 py-3 transition-colors duration-700 ${
                  sorotAktif === it.id
                    ? 'bg-amber-50 shadow-[inset_0_0_0_2px_theme(colors.amber.300)]'
                    : pilih.includes(it.id)
                      ? KELAS_TABEL.terpilih
                      : 'bg-white'
                }`}
              >
                {/* Baris 1: centang · nama utuh (+ ikon catatan) · ⋯ */}
                <div className="flex items-start gap-3">
                  <fieldset disabled={!siap} className="contents">
                    <input
                      type="checkbox"
                      aria-label={`Pilih ${nama}`}
                      disabled={MASSAL_TAB[it.tab].length === 0}
                      title={MASSAL_TAB[it.tab].length === 0 ? 'Tab ini tidak punya tindakan massal' : undefined}
                      checked={pilih.includes(it.id)}
                      onChange={(e) =>
                        setPilih((lama) =>
                          e.target.checked ? [...lama, it.id] : lama.filter((x) => x !== it.id),
                        )
                      }
                      className="mt-1 h-4 w-4 shrink-0 accent-brand-600 disabled:opacity-40"
                    />
                  </fieldset>
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-bold text-tinta">
                      {nama}
                      {it.note && (
                        <span
                          className="ml-1 inline-block align-middle text-tinta-redup"
                          title={`Catatan: ${it.note.length > 200 ? `${it.note.slice(0, 200)}…` : it.note}`}
                          aria-label="Ada catatan HRD"
                        >
                          <IconCatatan className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </p>
                    {/* Baris 2: posisi · tanggal diterima (WIB, sama dengan kolom Diterima). */}
                    <p className="mt-0.5 text-meta text-tinta-redup">
                      {sebutan.teks ? (
                        <span className={sebutan.dipetakan ? 'text-tinta' : undefined}>{sebutan.teks}</span>
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                      {' · '}
                      {new Date(it.receivedAt).toLocaleString('id-ID', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                        timeZone: 'Asia/Jakarta',
                      })}
                    </p>
                  </div>
                  {lain.length > 0 && (
                    <fieldset disabled={!siap} className="contents">
                      <TombolTitikTiga
                        label={`Tindakan lain untuk ${nama}`}
                        ref={refPemicu(it)}
                        aria-haspopup="menu"
                        aria-expanded={menuFor?.id === it.id}
                        onClick={(e) => bukaMenu(it, e)}
                        className="shrink-0"
                      />
                    </fieldset>
                  )}
                </div>

                {/* Lencana & keadaan — sama persis dengan kolom Posisi & Status tabel. */}
                {(!sebutan.dipetakan && sebutan.teks) || tanda ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {!sebutan.dipetakan && sebutan.teks && <Lencana nada="amber">belum dipetakan</Lencana>}
                    {tanda && <Lencana nada={tanda.nada}>{tanda.teks}</Lencana>}
                  </div>
                ) : null}
                <div className="mt-2">
                  <SelStatus s={status} />
                </div>

                {/* Tombol utama baris, selebar kartu, minimal 44px (sasaran sentuh). */}
                {utama && (
                  <fieldset disabled={!siap} className="mt-3 block">
                    <div className="[&>*]:min-h-[44px] [&>*]:w-full" aria-busy={!siap || undefined}>
                      {utama.gambar(kelasTombol('utama', 'baris', 'w-full min-h-[44px]'))}
                    </div>
                  </fieldset>
                )}

                {adaPanel && <div className="mt-3">{gambarPanel(it, sedang)}</div>}
              </div>
            );
          })
        )}
      </div>

      {/* Kaki kartu (mockup Oktober 2026): penghitung di kiri, navigasi
          halaman di kanan. Tetap DI LUAR wadah yang bergulir, jadi tidak perlu
          digulir sampai dasar untuk menemukannya.

          Penyebutnya angka TAB, bukan jumlah baris yang kebetulan sudah dimuat
          — di dua tab kotak masuk keduanya berbeda, dan yang benar selalu angka
          tab karena ia dihitung database. */}
      {tampil.length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5 border-t border-zinc-100 px-3.5 py-3">
          <span className="text-meta text-tinta-redup">
            Menampilkan baris{' '}
            <strong className="font-semibold text-tinta">{(halaman - 1) * barisMaks + 1}</strong>–
            <strong className="font-semibold text-tinta">
              {(halaman - 1) * barisMaks + tampil.length}
            </strong>{' '}
            {/* Saringan aktif: penyebutnya jumlah HASIL SARINGAN, sama dengan angka di
                dropdown dan dengan pembagian halaman (temuan uji Preview 20 Nov 2026 —
                dulu tetap angka tab, jadi "1–3 dari 18" untuk saringan berisi 3). */}
            dari <strong className="font-semibold text-tinta">{jumlahDitampilkan}</strong>{' '}
            {jumlahDitampilkan !== jumlah(tab) ? `hasil saringan (${jumlah(tab)} di tab ini)` : 'di tab ini'}
          </span>
          <span className="flex-auto" />
          {/* Pindah dari baris saringan (23 November 2026) — di sana ujungnya
              terpotong saat tombol antrean WhatsApp ikut tampil. Letaknya di
              sebelah penomoran halaman, tempat ukuran halaman biasa dicari. */}
          <label className="flex items-center gap-1.5 text-meta text-zinc-600">
            Tampilkan
            <Pilihan
              value={barisMaks}
              onChange={(e) => {
                const n = Number(e.target.value) as 20 | 50 | 100;
                setBarisMaks(n);
                /**
                 * Pilihan ini menentukan berapa baris yang DIAMBIL SERVER —
                 * bukan cuma berapa yang digambar — dan sejak seluruh tab
                 * mengambil per halaman, itu berlaku di SEMUA tab, bukan lagi
                 * cuma dua tab kotak masuk.
                 *
                 * Selalu kembali ke halaman pertama: "halaman 7 dari 21"
                 * berubah artinya begitu ukurannya diganti, dan mendarat di
                 * tempat yang tidak diminta siapa pun.
                 */
                if (n !== ukuranHalaman) {
                  pindah(alamatDengan({ ukuran: n, hal: 1 }));
                }
                // Centangan ikut dikosongkan — baris yang tercentang lalu
                // terdorong keluar tampilan tetap ikut tindakan massal, dan itu
                // cara paling mudah mengenai orang yang tidak sedang dilihat.
                setPilih([]);
              }}
              className={`${KELAS_ISIAN} py-1.5`}
            >
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </Pilihan>
            baris
          </label>
          {totalHalaman > 1 && (
            <div className="flex flex-wrap items-center gap-2.5">
              <TombolHalaman onMulai={() => setMemuat(true)}
                ke={halaman - 1}
                mati={halaman <= 1}
                alamat={alamatDengan({ hal: halaman - 1 })}
              >
                ‹ Sebelumnya
              </TombolHalaman>
              <span className="text-meta text-zinc-600">
                Halaman <strong className="font-semibold">{halaman}</strong> dari{' '}
                <strong className="font-semibold">{totalHalaman}</strong>
              </span>
              <TombolHalaman onMulai={() => setMemuat(true)}
                ke={halaman + 1}
                mati={halaman >= totalHalaman}
                alamat={alamatDengan({ hal: halaman + 1 })}
              >
                Berikutnya ›
              </TombolHalaman>
            </div>
          )}
        </div>
      )}
      </div>
    </>
  );
}
