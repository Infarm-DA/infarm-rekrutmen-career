// Pecahan dari LamaranList.tsx (30 November 2026): satu bagian JSX halaman Progress rekrutmen,
// dipindah apa adanya. Dipanggil sebagai fungsi (bukan komponen) supaya pohon React sama persis.
import { DICEK, PENEGASAN } from './tipe-lamaran';
import { KETERANGAN_PERLU_DICEK } from '@/lib/daftar-hitam';
import Link from 'next/link';
import { IconCari } from '../_ui/Icons';
import { KELAS_PERINGATAN } from '../_ui/KotakPeringatan';
import { golonganUrut, labelGolongan } from '@/lib/alasan-aturan';
import { useAlasan } from '../_ui/AlasanKonteks';
import { hapusCatatanKirim } from '../_ui/catatan-kirim';
import { satuLowonganSaja } from '@/lib/hasil-user';
import { KEADAAN_BERCHIP, KEADAAN_BERCHIP_INTERVIEW, PESAN_TAUTAN_TEKNIS_LAMA, type TabLamaran } from '@/lib/tahap';
import { LABEL_LENCANA, LENCANA_BERCHIP } from '@/lib/lencana-tes';
import { tabLamaranLabel } from '@/lib/labels';
import { BilahTab } from '../_ui/Tab';
import { POSISI_BELUM_DIPETAKAN, sebutanLowongan } from '@/lib/lowongan';
import { POSISI_DITUTUP, lowonganDitutup, opsiLowongan } from '@/lib/lowongan-pilihan';
import { kelasTombol } from '../_ui/Tombol';
import { BilahTindakanMassal, kelasTombolBilah } from '../_ui/BilahTindakanMassal';
import { Lencana } from '../_ui/Lencana';
import { ChipSaring } from '../_ui/Chip';
import { KELAS_KARTU } from '../_ui/Kartu';
import { KELAS_ISIAN, KELAS_TAUTAN } from '../_ui/Isian';
import { Pilihan } from '@/app/hrd/_ui/Pilihan';
import { KonteksLamaran } from './useLamaranList';
import { LABEL_CHIP, SaringPilihan, chipTampil } from './bantu-baris';
import { hitungAntrean } from '@/lib/antrean-tab';
import { LABEL_KEADAAN_INTERVIEW, tanggalPendekWib } from './SelStatus';
import { MASSAL_TAB, TABS, TERTUTUP, gabungTujuan, kataPindah, prescreeningLewatWa, tujuanLanjut, tujuanLolosTes } from './aturan-baris';

export function gambarBagianKepala(k: KonteksLamaran) {
  // Dipanggil tanpa syarat di setiap render LamaranList, jadi hook di sini aman (urutan tetap).
  const daftarAlasan = useAlasan();
  // Posisi = urutan tuple di useLamaranList(); yang bertanda komentar tidak dipakai bagian ini.
  const [
    posisiTersedia,
    lowongan,
    totalLamaran,
    tab,
    urutKotak,
    posisiDipilih,
    cariDipilih,
    berjalanDitutup,
    sesiTanpaLamaran,
    gandaCocok,
    urutDibuka,
    perKeadaan,
    keadaanDipilih,
    perLencana,
    lencanaDipilih,
    perAlasan,
    alasanDipilih,
    sorot,
    dariTab,
    router,
    setMemuat,
    pindah,
    error,
    setError,
    notice,
    setNotice,
    alamatKe,
    dilewati,
    setPilih,
    massalBusy,
    jumlah,
    teksCari,
    setTeksCari,
    lompatKeHasil,
    totalHasilCari,
    jumlahSeluruhTab,
    selisihHitungan,
    perluTinjau,
    tampil,
    tabKotakMasuk,
    alamatDengan,
    terpilih,
    setJadwalBaru,
    posisiDari,
    setPindahFor,
    setTanyaCadangan,
    setKirimFor,
    setTanyaPindah,
    setTanyaKeputusanTes,
    setTanyaOffering,
    setKeluarFor,
    antreanTerbuka,
    setAntreanTerbuka,
    antreanTab,
    muatAntrean,
    terputus,
    setTerputus,
    setHasilMassalFor,
    lowonganTerurut,
  ] = k;
  // Posisi 201 — Perlu dicek & daftar hitam (putaran 4).
  const dicek = k[DICEK];
  // Posisi 202 — penegasan tingkat 1 di bilah massal (putaran 6).
  const bilahTanya = k[PENEGASAN].isiTanyaBilah();
  return (
    <>
      {/* Satu daftar usulan untuk seluruh halaman, bukan satu per kartu lamaran.
          Dengan 200 lamaran, menggambarnya berulang berarti ratusan salinan
          daftar yang sama di dalam halaman. */}
      <datalist id="daftar-lowongan-lamaran">
        {posisiTersedia.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      {/**
       * Bilah tab BERGARIS BAWAH, sama dengan halaman Dokumen & Form
       * (29 Agustus 2026). Sebelumnya tombol berlatar penuh di dalam kotak
       * putih — bentuk itu memakan tinggi dua kali lipat dan membungkus jadi
       * beberapa baris, persis masalah yang sudah dijawab `BilahTab`.
       *
       * Titik hijau + angka amber dihitung PER BARIS, bukan per tab: sejak tab
       * digabung, satu tab memuat orang yang sedang mengerjakan tesnya dan orang
       * yang hasilnya menunggu dibaca. Angka amber itulah yang membedakannya.
       */}
      {/* Garis bawah bilah digambar BilahTab sendiri; garis kedua di sini membuatnya dobel. */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <BilahTab<TabLamaran>
            label="Tahap rekrutmen"
            aktif={tab}
            /**
             * Tabnya berpindah lewat ALAMAT (lihat `href` di bawah), jadi yang
             * tinggal di sini cuma membereskan keadaan yang TIDAK ikut
             * berpindah bersama halaman.
             *
             * Centangan tindakan massal wajib dikosongkan: yang masih membawa
             * pilihan dari tab sebelumnya akan mengenai orang yang tidak sedang
             * dilihat siapa pun. Pilihan 20/50/100 justru TIDAK direset — itu
             * selera orangnya, dan mengembalikannya tiap pindah tab berarti ia
             * memilih ulang belasan kali sehari.
             */
            onPilih={(k) => {
              setPilih([]);
              if (k !== tab) setMemuat(true);
            }}
            /**
             * SEMUA tab ditampilkan (21 Oktober 2026, permintaan HRD) —
             * menggantikan tombol "Sudah tertutup" yang menyembunyikan tab
             * tertutup. Pemisah "|" di depan tab tertutup pertama yang
             * menjaga keduanya tetap terbaca sebagai dua kelompok.
             */
            // Tab Tes teknis lama hanya selama masih ada isinya (9i Tahap 7) —
            // sesi alur gabung tidak pernah masuk ke sana.
            butir={TABS.filter((k) => k !== 'TES_TEKNIS' || jumlah(k) > 0 || tab === k).map((k, i, daftar) => ({
              kunci: k,
              pemisahSebelum: TERTUTUP.has(k) && (i === 0 || !TERTUTUP.has(daftar[i - 1])),
              teks: tabLamaranLabel[k].text,
              judul: tabLamaranLabel[k].keterangan,
              href: alamatDengan({ tab: k }),
              jumlah: jumlah(k),
              menunggu: perluTinjau(k) > 0,
              // Latar amber pada angkanya hanya kalau SEBAGIAN isinya menunggu
              // dikerjakan. Kalau seluruhnya menunggu, angka utuhnya sudah
              // mengatakan itu — dan menandai semuanya membuat penandanya
              // berhenti berarti apa-apa.
              perhatian: perluTinjau(k) > 0 && perluTinjau(k) !== jumlah(k),
            }))}
          />
        </div>
      </div>

      {/**
        * TIDAK ADA LAGI KOTAK "BATAS KENA" — batasnya sendiri sudah tidak ada
        * (11 September 2026).
        *
        * Riwayatnya: kotak kotak-masuk dibuang saat barisnya diambil per
        * halaman, lalu kotak `BATAS_BARIS_CORONG` menyusul saat seluruh tab
        * ikut per halaman. Yang tersisa cuma pemeriksaan diri di bawah — dan ia
        * menjaga hal yang berbeda: bukan "ada yang belum termuat", melainkan
        * "ada yang tidak terhitung di tab mana pun".
        */}
      {/**
        * Selisih hitungan — pengaman terakhir, dan yang paling luas jangkauannya.
        *
        * Muncul kalau jumlah seluruh angka tab tidak sama dengan jumlah lamaran
        * tercatat. Apa pun sebabnya, artinya sama: **ada lamaran yang tidak
        * terhitung di tab mana pun**, jadi ia tidak bisa ditemukan siapa pun
        * lewat layar ini.
        *
        * Sengaja menyebut ANGKANYA, bukan cuma "ada yang tidak beres": selisih
        * 3 dan selisih 300 menuntut ketergesaan yang berbeda.
        */}
      {selisihHitungan !== 0 && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-isi text-rose-800">
          <strong>
            {selisihHitungan > 0
              ? `${selisihHitungan} lamaran tidak terhitung di tab mana pun.`
              : `Ada ${Math.abs(selisihHitungan)} lamaran yang terhitung lebih dari sekali.`}
          </strong>{' '}
          Jumlah seluruh tab {jumlahSeluruhTab}, sementara yang tercatat {totalLamaran}. Angka
          pada tab tidak bisa dipercaya sampai ini dibereskan — sebutkan ke pengembang, dan
          sertakan kedua angka di atas.
        </p>
      )}

      {gandaCocok.length > 0 && (
        <div className={`${KELAS_KARTU} px-3.5 py-3 text-isi text-zinc-700`}>
          <p className="m-0">
            <strong>{gandaCocok.length}</strong> lamaran bertanda ganda cocok dengan pencarian ini. Lamaran ganda tidak muncul di tab mana
            pun.
          </p>
          <ul className="m-0 mt-1.5 list-none p-0">
            {gandaCocok.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 py-1">
                <span className="font-medium text-zinc-900">{g.nama}</span>
                <span className="text-zinc-500">
                  · {tanggalPendekWib(g.receivedAt)} · {g.posisi ?? 'posisi —'}
                </span>
                <Lencana nada="amber">lamaran ganda dari {g.utama ? `lamaran ${tanggalPendekWib(g.utama.receivedAt)}` : 'lamaran yang sudah tidak ada'}</Lencana>
                {g.utama && (
                  <Link href={alamatKe(g.utama.id, tab)} className={KELAS_TAUTAN}>
                    Buka lamaran utama
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {sesiTanpaLamaran > 0 && (
        <p className={`${KELAS_KARTU} px-3.5 py-3 text-isi text-zinc-600`}>
          Ada <strong>{sesiTanpaLamaran}</strong> kandidat yang dibuatkan link tes tanpa lamaran.
          Mereka <strong>tidak muncul di halaman ini</strong>, tapi ada di{' '}
          <Link href="/hrd" className={KELAS_TAUTAN}>
            halaman Kandidat
          </Link>
          .
        </p>
      )}


      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-isi text-rose-700">
          {error}
        </p>
      )}
      {dilewati && (
        <p className={`${KELAS_PERINGATAN} px-3.5 py-3 text-isi`} role="status">
          {dilewati}
        </p>
      )}
      {terputus && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-isi text-amber-900" role="alert">
          <p>
            <strong>
              Pengiriman {terputus.catatan.sebutan} yang dimulai{' '}
              {new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(
                new Date(terputus.catatan.mulai),
              )}{' '}
              terputus di tengah.
            </strong>{' '}
            Menurut catatan server:
          </p>
          <p className="mt-1">
            Sudah diproses: {terputus.sudah.length > 0 ? terputus.sudah.join(', ') : 'belum ada'}.
          </p>
          <p className="mt-0.5">
            <strong>Belum</strong> (tetap “belum dikirim”):{' '}
            {terputus.belum.length > 0 ? terputus.belum.map((k) => k.nama).join(', ') : 'tidak ada'}.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {terputus.belum.length > 0 && terputus.catatan.jenis !== 'PENOLAKAN' && (
              <button
                type="button"
                onClick={() => {
                  const j = terputus.catatan.jenis as 'PRESCREENING' | 'PSIKOTES' | 'PRESCREENING_WA';
                  setKirimFor({ jenis: j, ids: terputus.belum.map((k) => k.id) });
                  hapusCatatanKirim();
                  setTerputus(null);
                }}
                className={kelasTombol('utama', 'kecil')}
              >
                Kirim ke yang belum
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                hapusCatatanKirim();
                setTerputus(null);
              }}
              className={kelasTombol('sekunder', 'kecil')}
            >
              Tutup catatan
            </button>
          </div>
        </div>
      )}

      {/* Sesudah lompatan dari keping lamaran ganda: jalan pulang ke tab asal.
          `router.back()` mengembalikan halaman, saringan, dan urutannya persis —
          semuanya ada di alamat sebelumnya. */}
      {sorot && dariTab && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-isi text-amber-900">
          <span>Menampilkan lamaran lain dari email yang sama — barisnya disorot.</span>
          <button
            type="button"
            onClick={() => (window.history.length > 1 ? router.back() : router.push(`/hrd/lamaran?tab=${dariTab}`))}
            className="font-medium text-brand-600 underline transition hover:text-brand-750"
          >
            ← Kembali ke {tabLamaranLabel[dariTab].text}
          </button>
        </p>
      )}

      {notice && (
        <p className="rounded-xl border border-brand-200 bg-brand-25 px-3.5 py-3 text-isi text-brand-800">
          {notice}
        </p>
      )}

      {/**
       * Daftar lamaran berbentuk TABEL (29 Agustus 2026).
       *
       * Sebelumnya tiap lamaran satu kartu setinggi ±140px: nama beserta
       * lencananya di baris pertama, lalu delapan keterangan berlabel yang
       * mengalir memanjang, lalu tombolnya. Bentuk itu terbaca enak untuk SATU
       * orang — dan screening justru berarti membandingkan banyak orang
       * berturut-turut. Pada kartu, tiap keterangan berhenti di tempat yang
       * berbeda-beda tergantung panjang nama dan posisinya, jadi mata harus
       * mencari kolomnya lagi di tiap baris.
       *
       * Yang TIDAK muat jadi kolom tidak dibuang, melainkan pindah ke baris
       * rincian di bawah tiap baris: subjek email, siapa yang menarik, isi
       * emailnya, dan tautan ke sumbernya.
       *
       * Bergulir mendatar di layar sempit (`overflow-x-auto`) — bukan
       * membungkus. Kolom yang membungkus ke baris berikutnya berhenti jadi
       * kolom, dan tabel yang setengah membungkus lebih sulit dibaca daripada
       * kartu yang tidak pernah berpura-pura jadi tabel.
       *
       * **Tabelnya TETAP tergambar walau tabnya kosong** (29 Agustus 2026).
       * Sebelumnya seluruh tabel diganti satu kalimat di tengah kotak putih,
       * dan akibatnya tiap berpindah ke tab yang kosong, kepala kolomnya ikut
       * hilang — lalu muncul lagi di tab berikutnya. Bilah tab yang isinya
       * berganti-ganti bentuk membuat orang ragu apakah ia sedang melihat
       * layar yang sama.
       */}
      {/**
       * Pemilih jumlah baris (11 September 2026, permintaan HRD).
       *
       * Ditaruh DI ATAS tabel, bukan di bawahnya: yang memilih 100 melakukannya
       * sebelum membaca, bukan sesudah menggulir sampai habis.
       *
       * Angkanya disebut apa adanya — "20 dari 198" — supaya batasnya tidak
       * pernah terbaca sebagai "sudah semuanya". Itu kekeliruan yang persis sama
       * dengan yang baru dibetulkan pada jendela pemuatan halaman.
       */}
      {/**
       * BARIS SARINGAN di atas tabel (mockup Oktober 2026): Posisi, urutan, lalu
       * jumlah baris di ujung kanan. Penghitung "baris x–y dari z" pindah ke
       * kaki kartu tabel, tempat mockup menaruhnya.
       */}
      {/* SATU baris setinggi tetap (tabel pakem 9j): chip yang tidak muat
          digeser ke samping, tidak turun ke baris kedua — kalau turun, tabel di
          bawahnya bergeser setiap pindah tab. */}
      {/* SATU slot 54 px (23 November 2026, keputusan pemilik — mockup papan 2–3):
          tanpa centangan isinya baris saringan; begitu ada yang dicentang, bilah
          massal menggantikannya di tempat yang SAMA, jadi tabel tidak bergeser.
          Saringan memang mengosongkan centangan setiap kali diganti, jadi
          menyembunyikannya selagi mencentang tidak mengambil apa pun. Kalimat
          keterangan tab pindah ke tooltip nama sub-tab. 54 px juga memberi ruang
          bilah gulir di layar sempit tanpa memotong kotak isian. */}
      {terpilih.length > 0 && bilahTanya ? (
      // Tingkat 1 di bilah massal (mockup PenegasanContoh): bilahnya berganti pertanyaan bernama.
      <div className="min-h-[54px]">{bilahTanya}</div>
      ) : terpilih.length > 0 ? (
      <div className="h-[54px]">
        <>
          {/* WhatsApp dan pembuatan link tes sengaja TIDAK ada di sini. Yang
              pertama harus satu per satu karena yang menekan kirim manusia; yang
              kedua menuntut memilih tes untuk masing-masing orang, dan pilihan
              borongan berarti sebagian mengerjakan tes yang tidak sesuai
              posisinya. Kalimatnya jadi keterangan bilah (mockup Oktober 2026). */}
          <BilahTindakanMassal
            judul={`${terpilih.length} dipilih`}
            keterangan={
              massalBusy ? (
                <>
                  <strong className="font-semibold text-white">
                    Mengerjakan… {massalBusy.selesai}/{massalBusy.total}
                  </strong>{' '}
                  Boleh membuka CV. Jangan pindah tab, muat ulang, atau menutup halaman ini
                  sampai selesai.
                </>
              ) : (
                tab === 'BELUM_SCREENING'
                  ? 'Jendelanya sama dengan tombol di baris, untuk banyak orang sekaligus.'
                  : tab === 'LOLOS_CV' || tab === 'PSIKOTES'
                    ? 'Masing-masing memakai isi dan template lowongannya sendiri. WhatsApp tampil sebagai antrean yang Anda buka satu per satu.'
                    : 'Yang tidak memenuhi syarat dilewati beserta alasannya'
              )
            }
          >
            {massalBusy ? null : (
              <>
                {MASSAL_TAB[tab].includes('KIRIM_PRESCREENING') && (
                  <button
                    onClick={() => {
                      // Mode campuran DITOLAK, bukan ditebak (20 Oktober 2026,
                      // siang): WhatsApp dan tautan aplikasi dua jendela yang
                      // berbeda. Penolakannya menyebut nama-namanya.
                      const wa = terpilih.filter(prescreeningLewatWa);
                      const aplikasi = terpilih.filter((i) => !prescreeningLewatWa(i));
                      if (wa.length > 0 && aplikasi.length > 0) {
                        setNotice(
                          `Yang dicentang mencampur dua cara prescreening. Kirim terpisah. Lewat WhatsApp: ${wa
                            .map((i) => i.applicantName ?? i.applicantEmail)
                            .join(', ')}. Lewat aplikasi: ${aplikasi
                            .map((i) => i.applicantName ?? i.applicantEmail)
                            .join(', ')}.`,
                        );
                        return;
                      }
                      setKirimFor({
                        jenis: wa.length > 0 ? 'PRESCREENING_WA' : 'PRESCREENING',
                        ids: terpilih.map((i) => i.id),
                      });
                    }}
                    className={kelasTombolBilah('utama')}
                  >
                    Kirim prescreening…
                  </button>
                )}

                {MASSAL_TAB[tab].includes('KIRIM_TES') && (
                  <button
                    onClick={() => {
                      // P1 (24 November 2026): yang memegang tautan tes teknis lama
                      // DILEWATI beserta namanya — server ikut menolaknya.
                      const jalan = terpilih.filter((i) => !i.tautanTeknisLama);
                      const lewat = terpilih
                        .filter((i) => i.tautanTeknisLama)
                        .map((i) => i.applicantName ?? i.applicantEmail);
                      if (jalan.length === 0) {
                        setError(`${PESAN_TAUTAN_TEKNIS_LAMA} (${lewat.join(', ')})`);
                        return;
                      }
                      setError(null);
                      if (lewat.length > 0) setNotice(`Dilewati, sudah memegang tautan tes teknis lama: ${lewat.join(', ')}.`);
                      setKirimFor({ jenis: 'PSIKOTES', ids: jalan.map((i) => i.id) });
                    }}
                    className={kelasTombolBilah('utama')}
                  >
                    Kirim link psikotes…
                  </button>
                )}

                {/* Tab Interview (9j butir 3): "Atur jadwal & kirim undangan" = jendela
                    jadwal MASSAL (Tahap 5). Yang sudah dijadwalkan dilewati di dalamnya. */}
                {MASSAL_TAB[tab].includes('ATUR_JADWAL_MASSAL') && (
                  <button
                    onClick={() => {
                      // Satu lowongan saja: penilai & bagian "berlaku untuk semua" milik satu lowongan.
                      const l = satuLowonganSaja(
                        terpilih.map((i) => ({ nama: i.applicantName ?? i.applicantEmail, positionId: i.positionId })),
                      );
                      if (!l.ok) {
                        setError(l.alasan);
                        return;
                      }
                      setError(null);
                      setJadwalBaru({
                        sasaran: terpilih.map((i) =>
                          i.testSessionId
                            ? { id: i.testSessionId, dari: 'sesi' as const, nama: i.applicantName ?? i.applicantEmail }
                            : { id: i.id, dari: 'lamaran' as const, nama: i.applicantName ?? i.applicantEmail },
                        ),
                        posisi: posisiDari(terpilih[0]),
                      });
                    }}
                    className={kelasTombolBilah('putih')}
                  >
                    Atur jadwal &amp; kirim undangan…
                  </button>
                )}
                {MASSAL_TAB[tab].includes('PINDAH_OFFERING') && (
                  <button
                    onClick={() => setTanyaOffering(terpilih.map((i) => i.id))}
                    className={kelasTombolBilah('utama')}
                  >
                    Pindahkan ke Offering…
                  </button>
                )}

                {/* Tombolnya SELALU muncul, walau pilihannya nanti ditolak —
                    aturan yang sama dengan hapus lowongan, dan alasannya sama:
                    penolakannya sendiri yang perlu dibaca. Yang mencentang dua
                    lowongan lalu menemukan tombolnya hilang tidak punya cara
                    tahu kenapa. */}
                {MASSAL_TAB[tab].includes('KIRIM_HASIL') && (
                  <button
                    onClick={() => {
                      const lowongan = satuLowonganSaja(
                        terpilih.map((i) => ({
                          nama: i.applicantName ?? i.applicantEmail,
                          positionId: i.positionId,
                        })),
                      );
                      if (!lowongan.ok) {
                        setError(lowongan.alasan);
                        return;
                      }
                      /**
                       * Yang belum punya sesi tes tidak mungkin ada di tab ini,
                       * tapi dijaga juga: tanpa sesi tidak ada hasil apa pun
                       * untuk dikirim, dan yang lolos ke jendelanya cuma akan
                       * jadi baris "tidak ditemukan" yang tidak bisa dijelaskan.
                       */
                      const tanpaSesi = terpilih.filter((i) => !i.testSessionId);
                      if (tanpaSesi.length > 0) {
                        setError(
                          `Belum punya sesi tes: ${tanpaSesi
                            .map((i) => i.applicantName ?? i.applicantEmail)
                            .join(', ')}.`,
                        );
                        return;
                      }
                      setError(null);
                      setHasilMassalFor(terpilih.map((i) => i.testSessionId as string));
                    }}
                    className={kelasTombolBilah('utama')}
                  >
                    Kirim hasil ke user…
                  </button>
                )}

                {/* Lowongannya DITANYAKAN lebih dulu, sama seperti tombol per
                    baris. Tanpa itu, satu tekan bisa menandai dua puluh orang
                    lolos CV tanpa posisi — lalu masing-masingnya tetap harus
                    dibuka satu per satu untuk dipetakan. */}
                {MASSAL_TAB[tab].includes('LOLOS_CV') && (
                  <button
                    onClick={() => setPindahFor(terpilih.map((i) => i.id))}
                    className={kelasTombolBilah('utama')}
                  >
                    Pindahkan ke Lolos CV…
                  </button>
                )}

                {MASSAL_TAB[tab].includes('PINDAH_PSIKOTES') && (
                  <button
                    onClick={() => setTanyaPindah(terpilih.map((i) => i.id))}
                    className={kelasTombolBilah('utama')}
                  >
                    {/* Tujuan dari kandidat yang memang bisa dipindah — beda lowongan
                        bisa beda tujuan ("Psikotes / Interview"). */}
                    {(() => {
                      const keMana = gabungTujuan(terpilih.filter((i) => i.pindahPsikotes.boleh).map(tujuanLanjut), 'Psikotes');
                      return `${kataPindah(keMana)} ${keMana}…`;
                    })()}
                  </button>
                )}
                {MASSAL_TAB[tab].includes('PINDAH_INTERVIEW') && (
                  <button
                    onClick={() => setTanyaKeputusanTes({ jenis: 'INTERVIEW', ids: terpilih.map((i) => i.id) })}
                    className={kelasTombolBilah('utama')}
                  >
                    Pindahkan ke {gabungTujuan(terpilih.filter((i) => i.keputusanTes.pindah.boleh).map(tujuanLolosTes), 'Interview')}…
                  </button>
                )}
                {MASSAL_TAB[tab].includes('CADANGKAN_TES') && (
                  <button
                    onClick={() => setTanyaKeputusanTes({ jenis: 'RESERVE', ids: terpilih.map((i) => i.id) })}
                    className={kelasTombolBilah('cadangan')}
                  >
                    Cadangkan…
                  </button>
                )}
                {MASSAL_TAB[tab].includes('TUNDA') && (
                  <button
                    onClick={() =>
                      setTanyaCadangan(terpilih.map((i) => ({ id: i.id, nama: i.applicantName ?? i.applicantEmail })))
                    }
                    className={kelasTombolBilah('cadangan')}
                  >
                    Cadangkan…
                  </button>
                )}

                {/* Tidak lolos massal HANYA untuk yang belum punya hasil untuk
                    ditinjau (keputusan HRD bagian 7) — Inbox, Lolos CV yang belum
                    menjawab, Psikotes yang belum mulai. Yang tidak memenuhi
                    disebut namanya, bukan diam-diam dilewati. */}
                {MASSAL_TAB[tab].includes('TIDAK_LOLOS') && (
                  <button
                    onClick={() => {
                      // Aturan yang SAMA dengan server (`bolehTidakLolosMassal()`),
                      // dihitung per baris di `page.tsx`.
                      // Yang tidak memenuhi syarat DILEWATI beserta sebabnya (9g),
                      // bukan menghentikan seluruh pilihan.
                      const jalan = terpilih.filter((i) => i.tidakLolosMassal);
                      const lewat = terpilih
                        .filter((i) => !i.tidakLolosMassal)
                        .map((i) => `${i.applicantName ?? i.applicantEmail}: ${i.tidakLolos.boleh ? 'tinjau satu per satu dulu' : i.tidakLolos.sebab}`);
                      if (jalan.length === 0) {
                        setError(`Tidak ada yang bisa ditandai tidak lolos: ${lewat.join(' · ')}`);
                        return;
                      }
                      setError(null);
                      setKeluarFor({ ids: jalan.map((i) => i.id), tahap: tab, dilewati: lewat });
                    }}
                    className={kelasTombolBilah('bahaya')}
                  >
                    Tidak lolos…
                  </button>
                )}

                <button onClick={() => setPilih([])} className={kelasTombolBilah('hantu')}>
                  Batal pilih
                </button>
              </>
            )}
          </BilahTindakanMassal>

          {/* Panel "Tidak lolos" massal lama DIGANTI jendela Tidak lolos berpilihan kabar (20 Oktober 2026). */}
        </>
      </div>
      ) : (
      <div className="flex h-[54px] flex-nowrap items-center gap-2 overflow-x-auto overflow-y-hidden [&>*]:shrink-0">
          {/* PENCARIAN (F1, 23 November 2026): nama, email, nomor HP — di SEMUA
              tab. Server yang menyaring (alamat `?cari=`), jadi angka tiap tab
              ikut berubah; sesudah mencari, halaman lompat ke tab pertama yang
              berisi hasil kalau tab ini kosong. */}
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const v = teksCari.trim();
              setPilih([]);
              lompatKeHasil.current = Boolean(v);
              pindah(alamatDengan({ cari: v || null, hal: 1 }));
            }}
            className="flex items-center gap-1"
          >
            <label className="relative flex items-center">
              <IconCari className="pointer-events-none absolute left-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="search"
                value={teksCari}
                onChange={(e) => setTeksCari(e.target.value)}
                // Review HRD 1 Desember 2026 (#3): mengetik saja tidak menyaring apa pun,
                // dan petunjuk Enter dulu hanya di tooltip. Sekarang terbaca di kotaknya,
                // lalu diulang di sampingnya selama ketikan belum dicari.
                placeholder="Cari nama/email/HP, lalu Enter"
                aria-label="Cari kandidat (nama, email, atau nomor HP) — tekan Enter"
                title="Tekan Enter untuk mencari di semua tab"
                maxLength={80}
                className={`${KELAS_ISIAN} w-60 py-1.5 pl-8 ${cariDipilih ? 'border-brand-600 bg-brand-100' : ''}`}
              />
            </label>
            {teksCari.trim() !== '' && teksCari.trim() !== (cariDipilih ?? '') && (
              <span className="whitespace-nowrap text-meta text-tinta-redup">tekan Enter</span>
            )}
            {cariDipilih && (
              <button
                type="button"
                onClick={() => {
                  setTeksCari('');
                  setPilih([]);
                  pindah(alamatDengan({ cari: null, hal: 1 }));
                }}
                className={kelasTombol('sekunder', 'kecil')}
                aria-label="Hapus pencarian"
              >
                ✕
              </button>
            )}
            {cariDipilih && totalHasilCari === 0 && (
              <span className="text-meta font-medium text-amber-800">Tidak ditemukan di tab mana pun</span>
            )}
          </form>
          <span aria-hidden className="h-6 w-px bg-zinc-200" />
          {/*
            SARINGAN POSISI (14 September 2026, permintaan HRD). Sejak mockup
            Oktober 2026 ia berdiri di baris ini, bukan di kepala kolom Posisi —
            aturannya tidak berubah. Bukan menyaring baris di browser — ia
            berpindah ALAMAT, dan server yang menyaring: angka tab dan halamannya
            harus ikut tersaring, sedangkan browser cuma memegang satu halaman.

            Kembali ke halaman satu, dan centangan dikosongkan: yang tercentang
            di bawah saringan lama bisa tidak terlihat lagi di bawah saringan
            baru, lalu ikut terkena tindakan massal.

            Selalu tampil, walau tabnya kosong: tab yang kosong KARENA saringan
            harus tetap punya jalan untuk melepasnya.
          */}
          <label htmlFor="saring-posisi" className="flex items-center gap-1.5 text-meta text-zinc-600">
            Posisi
            <Pilihan
              id="saring-posisi"
              value={posisiDipilih ?? ''}
              onChange={(e) => {
                setPilih([]);
                pindah(alamatDengan({ posisi: e.target.value || null, hal: 1 }));
              }}
              className={`${KELAS_ISIAN} max-w-[16rem] py-1.5 ${
                posisiDipilih ? 'border-brand-600 bg-brand-100 font-medium text-brand-800' : ''
              }`}
            >
              <option value="">Semua posisi</option>
              {/* Lowongan ditutup TIDAK ditawarkan satu per satu (M1) — kecuali
                  yang sedang dipilih (tautan "Lihat di Progress rekrutmen" dari
                  Rincian lowongan); semuanya terwakili SATU butir di ujung. */}
              {opsiLowongan(lowonganTerurut, [posisiDipilih]).map((l) => (
                <option key={l.id} value={l.id}>
                  {sebutanLowongan(l)}
                  {lowonganDitutup(l) ? ' (ditutup)' : ''}
                </option>
              ))}
              <option value={POSISI_BELUM_DIPETAKAN}>Belum dipetakan</option>
              {(berjalanDitutup > 0 || posisiDipilih === POSISI_DITUTUP) && (
                <option value={POSISI_DITUTUP}>Lowongan ditutup ({berjalanDitutup} kandidat)</option>
              )}
            </Pilihan>
          </label>
          {/* SARINGAN KEADAAN = DROPDOWN (12 November 2026, permintaan HRD) —
              menggantikan deretan chip yang membuat baris ini bergulir mendatar.
              Angkanya tetap dari server, memilih tetap berpindah ALAMAT. */}
          {perKeadaan && tab === 'LOLOS_CV' && (
            <SaringPilihan
              id="saring-keadaan"
              label="Keadaan"
              nilai={keadaanDipilih}
              semua={`Semua ${jumlah(tab)}`}
              opsi={KEADAAN_BERCHIP.filter((k) => chipTampil(tab, k, perKeadaan[k], keadaanDipilih)).map((k) => ({
                nilai: k,
                teks: `${LABEL_CHIP.LOLOS_CV[k]} ${perKeadaan[k]}`,
              }))}
              onUbah={(v) => {
                setPilih([]);
                pindah(alamatDengan({ keadaan: v, hal: 1 }));
              }}
            />
          )}
          {perKeadaan && tab === 'INTERVIEW' && (
            <SaringPilihan
              id="saring-keadaan"
              label="Keadaan"
              nilai={keadaanDipilih}
              semua={`Semua ${jumlah(tab)}`}
              opsi={KEADAAN_BERCHIP_INTERVIEW.filter((k) => k !== 'SURAT_TERTAHAN' || perKeadaan[k] > 0 || keadaanDipilih === k).map((k) => ({
                nilai: k,
                teks: `${LABEL_KEADAAN_INTERVIEW[k].teks} ${perKeadaan[k]}`,
              }))}
              onUbah={(v) => {
                setPilih([]);
                pindah(alamatDengan({ keadaan: v, hal: 1 }));
              }}
            />
          )}
          {perLencana && tab === 'PSIKOTES' && (
            <SaringPilihan
              id="saring-lencana"
              label="Keadaan"
              nilai={lencanaDipilih}
              semua={`Semua ${jumlah(tab)}`}
              opsi={LENCANA_BERCHIP.filter((k) => k !== 'LINK_BARU_BELUM_DIKIRIM' || perLencana[k] > 0 || lencanaDipilih === k).map((k) => ({
                nilai: k,
                teks: `${LABEL_LENCANA[k]} ${perLencana[k]}`,
              }))}
              onUbah={(v) => {
                setPilih([]);
                pindah(alamatDengan({ lencana: v, hal: 1 }));
              }}
            />
          )}
          {perAlasan && tab === 'TIDAK_LOLOS' && (
            <SaringPilihan
              id="saring-alasan"
              label="Alasan"
              nilai={alasanDipilih}
              semua={`Semua alasan ${jumlah(tab)}`}
              opsi={golonganUrut(daftarAlasan)
                .filter((k) => (perAlasan[k] ?? 0) > 0 || alasanDipilih === k)
                .map((k) => ({
                  nilai: k,
                  teks: `${labelGolongan(daftarAlasan, k)} ${perAlasan[k] ?? 0}`,
                }))}
              onUbah={(v) => {
                setPilih([]);
                pindah(alamatDengan({ alasan: v, hal: 1 }));
              }}
            />
          )}
          {/* ANTREAN WHATSAPP tab ini, SEJAJAR saringan (T13, 23 November 2026,
              keputusan pemilik) — dulu baris sendiri di bawah saringan, yang
              mendorong tabel ke bawah. Hanya antrean tab ini; di layar sempit baris
              saringan bergulir mendatar (flex-nowrap), tombolnya tidak terpotong. */}
          {antreanTab && !antreanTerbuka && (
            <>
              <span aria-hidden className="h-6 w-px bg-zinc-200" />
              <button
                onClick={() => {
                  // Dibaca ulang dari server setiap kali dibuka lagi (H7b) —
                  // keadaan kandidat bisa berubah selama jendelanya tertutup.
                  void muatAntrean();
                  setAntreanTerbuka(true);
                }}
                className={kelasTombol('sekunder', 'kecil')}
              >
                Antrean WA: {hitungAntrean(antreanTab.butir).dibuka}/{hitungAntrean(antreanTab.butir).total} dibuka — lanjutkan
              </button>
            </>
          )}
          {tampil.length > 0 && (
          <>
          {/**
            * Pembalik urutan — HANYA di dua tab kotak masuk (11 September 2026,
            * permintaan HRD).
            *
            * Bawaannya "terbaru dulu", karena yang dikejar sehari-hari memang
            * lamaran yang baru datang. Tapi pada tumpukan 800 lamaran, itu juga
            * yang membuat email lama terus terdorong ke bawah dan tidak pernah
            * tersentuh — "terlama dulu" satu-satunya cara membereskan antrean
            * dari depan sampai habis.
            *
            * Tidak muncul di tab lain: isinya sudah diurutkan menurut KEADAAN
            * (yang menuntut tindakan naik ke atas), dan membalik urutannya di
            * sana justru menenggelamkan yang perlu dikerjakan.
            */}
          {/* Sepasang chip, bukan satu tombol pembalik (mockup Oktober 2026):
              keduanya terlihat, jadi urutan yang sedang berlaku terbaca tanpa
              menekan apa pun. Chip yang sudah aktif tidak memuat ulang apa pun. */}
          {tabKotakMasuk && (
            <>
              <ChipSaring
                aktif={urutKotak === 'baru'}
                title="Kembali ke halaman pertama"
                onClick={() => {
                  if (urutKotak !== 'baru') pindah(alamatDengan({ urut: 'baru', hal: 1 }));
                }}
              >
                Terbaru dulu
              </ChipSaring>
              <ChipSaring
                aktif={urutKotak === 'lama'}
                title="Kembali ke halaman pertama"
                onClick={() => {
                  if (urutKotak !== 'lama') pindah(alamatDengan({ urut: 'lama', hal: 1 }));
                }}
              >
                Terlama dulu
              </ChipSaring>
            </>
          )}
          <span className="flex-auto" />
          {/**
            * Urutan menurut CV dibuka — HANYA tab Lolos CV (15 September 2026,
            * permintaan HRD). Diurutkan server pada seluruh tab; yang belum pernah
            * dibuka akun ini selalu di paling bawah. Mengganti urutan kembali ke
            * halaman satu dan mengosongkan centangan: urutan baru menaruh orang
            * yang berbeda di layar.
            */}
          {tab === 'LOLOS_CV' && (
            <label className="flex items-center gap-1.5 text-meta text-zinc-600">
              Urutkan
              <Pilihan
                value={urutDibuka ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  setPilih([]);
                  pindah(
                    alamatDengan({ dibuka: v === 'baru' || v === 'lama' ? v : null, hal: 1 }),
                  );
                }}
                className={`${KELAS_ISIAN} py-1.5`}
              >
                <option value="">Bawaan</option>
                <option value="baru">Terakhir dibuka dulu</option>
                <option value="lama">Paling lama dibuka dulu</option>
              </Pilihan>
            </label>
          )}
          {/* "Tampilkan … baris" pindah ke kaki tabel (23 November 2026): di sini
              ujungnya terpotong begitu tombol antrean WhatsApp ikut tampil. */}
          </>
          )}
      </div>
      )}
      {/* PERLU DICEK (putaran 4, mockup InboxPerluDicek): Semua · Perlu dicek + kalimatnya.
          Inbox selalu; Interview hanya kalau ada kecocokan daftar hitam (NIK formulir data
          diri) yang belum dicek. Angkanya dihitung server atas SELURUH tab. */}
      {dicek.perluDicekJumlah !== null &&
        (tab === 'BELUM_SCREENING' || dicek.perluDicekJumlah > 0 || dicek.dicekDipilih) && (
          <div className="flex flex-wrap items-center gap-2" data-chip-dicek>
            <ChipSaring aktif={!dicek.dicekDipilih} href={alamatDengan({ dicek: false, hal: 1 })} onClick={() => setPilih([])}>
              Semua · {jumlah(tab)}
            </ChipSaring>
            <ChipSaring aktif={dicek.dicekDipilih} href={alamatDengan({ dicek: true, hal: 1 })} onClick={() => setPilih([])}>
              Perlu dicek · {dicek.perluDicekJumlah}
            </ChipSaring>
            <span className="text-meta text-tinta-redup">{KETERANGAN_PERLU_DICEK}</span>
          </div>
        )}
    </>
  );
}
