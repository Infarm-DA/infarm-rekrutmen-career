// Pecahan dari LamaranList.tsx (30 November 2026): satu bagian JSX halaman Progress rekrutmen,
// dipindah apa adanya. Dipanggil sebagai fungsi (bukan komponen) supaya pohon React sama persis.
import { DICEK } from './tipe-lamaran';
import { PESAN_GAGAL_TINDAKAN } from '@/lib/galat-klien';
import { Fragment } from 'react';
import { type LamaranLain } from '@/lib/lamaran-ganda';
import Modal from '../_ui/Modal';
import { TAB_BOLEH_PUTUSKAN } from '@/lib/tahap';
import { tabLamaranLabel } from '@/lib/labels';
import { sebutanSumber } from '@/lib/sumber-lamaran';
import { Lencana } from '../_ui/Lencana';
import { TOMBOL_BARIS, TOMBOL_STATUS, TOMBOL_STATUS_SEKUNDER } from '../_ui/SkalaHuruf';
import { KELAS_PANEL_MENU, PemisahMenu, kelasButirMenu } from '../_ui/MenuBaris';
import { fetchAtauGagal } from '@/lib/fetch-aman';
import { type ButirTindakan, kirimLinkBaru, labelPindah, tujuanLolosTes } from './aturan-baris';
import { DetailKandidat, GantiLink, JendelaTandaiGanda, RiwayatLamaranKandidat, RiwayatSesi, SuntingLamaran, TinjauHasilTes, TinjauJawaban } from './jendela-dinamis';
import { KonteksLamaran } from './useLamaranList';

export function gambarJendelaBaris(k: KonteksLamaran) {
  // Posisi = urutan tuple di useLamaranList(); yang bertanda komentar tidak dipakai bagian ini.
  const [
    /* posisiTersedia */,
    lowongan,
    /* totalLamaran */,
    /* tab */,
    /* urutKotak */,
    /* posisiDipilih */,
    /* cariDipilih */,
    /* berjalanDitutup */,
    /* sesiTanpaLamaran */,
    /* gandaCocok */,
    /* urutDibuka */,
    /* perKeadaan */,
    /* keadaanDipilih */,
    /* perLencana */,
    /* lencanaDipilih */,
    /* perAlasan */,
    /* alasanDipilih */,
    /* sorot */,
    /* dariTab */,
    router,
    /* setMemuat */,
    /* pindah */,
    /* error */,
    /* setError */,
    /* notice */,
    setNotice,
    alamatKe,
    /* dilewati */,
    /* setPilih */,
    /* massalBusy */,
    /* jumlah */,
    /* teksCari */,
    /* setTeksCari */,
    /* lompatKeHasil */,
    /* totalHasilCari */,
    /* jumlahSeluruhTab */,
    /* selisihHitungan */,
    /* perluTinjau */,
    tampil,
    /* tabKotakMasuk */,
    /* alamatDengan */,
    /* terpilih */,
    setJadwalBaru,
    posisiDari,
    /* setPindahFor */,
    /* setTanyaCadangan */,
    setKirimFor,
    /* setTanyaPindah */,
    /* setTanyaKeputusanTes */,
    /* setTanyaOffering */,
    setKeluarFor,
    /* antreanTerbuka */,
    /* setAntreanTerbuka */,
    /* antreanTab */,
    /* muatAntrean */,
    /* terputus */,
    /* setTerputus */,
    /* setHasilMassalFor */,
    /* lowonganTerurut */,
    /* sekarangMs */,
    /* ukuranHalaman */,
    /* halaman */,
    /* dibukaTerakhir */,
    /* siap */,
    /* memuat */,
    busy,
    /* setBusy */,
    /* sorotAktif */,
    /* setTanyaKirim */,
    /* penerimaDari */,
    /* pilih */,
    /* barisMaks */,
    /* setBarisMaks */,
    menuFor,
    setMenuFor,
    /* pemicuRef */,
    /* tolakFor */,
    setRincianFor,
    /* waFor */,
    /* setWaFor */,
    /* waHari */,
    /* setWaHari */,
    /* waLewat */,
    /* setWaLewat */,
    /* waHasil */,
    /* setWaHasil */,
    /* waNaskah */,
    /* setWaNaskah */,
    /* waVersi */,
    /* setWaVersi */,
    /* waVersiId */,
    /* setWaVersiId */,
    /* jumlahDitampilkan */,
    /* totalHalaman */,
    pisahTindakan,
    /* baruTerkirim */,
    /* setPerpanjangFor */,
    /* sebutanUntuk */,
    items,
    penolakanMenyala,
    adminSaya,
    menuRef,
    gandaFor,
    setGandaFor,
    gandaAwal,
    setGandaAwal,
    isiEmail,
    sunting,
    setSunting,
    teleponUsulan,
    setTeleponUsulan,
    namaUsulan,
    setNamaUsulan,
    tindakanBaris,
    rincianLamaran,
    tinjauFor,
    setTinjauFor,
    tinjauBaris,
    tinjauError,
    bukaTinjauan,
    hasilFor,
    setHasilFor,
    hasilKeNilai,
    hasilKeForm,
    hasilSesi,
    hasilError,
    hasilTab,
    hasilKeputusan,
    bukaHasil,
    setUlangFor,
    setCadanganFor,
    act,
  ] = k;
  return (
    <>

      {/**
        * NAVIGASI HALAMAN — menggantikan "Tampilkan N baris lagi"
        * (11 September 2026, permintaan HRD).
        *
        * Tombol lama menumpuk: setelah lima kali tekan, seratus baris terkumpul
        * di layar dan semuanya ikut digambar ulang setiap kali ada yang berubah.
        * Navigasi halaman tidak pernah menumpuk — satu halaman, lalu diganti.
        *
        * Yang tidak boleh hilang bersamanya: **jalan menuju baris di atas 100**.
        * Kalau pemilih 20/50/100 berdiri sendiri tanpa navigasi, tab berisi 420
        * orang menyembunyikan 320 di antaranya tanpa satu pun jalan keluar —
        * kekeliruan yang sama persis dengan batas pemuatan yang baru dibuang.
        *
        * Ditaruh DI LUAR wadah yang bergulir, jadi tidak perlu digulir sampai
        * dasar untuk menemukannya.
        */}

      {/**
       * MENU TINDAKAN — digambar di luar tabel, `position: fixed`.
       *
       * Bukan di dalam selnya: pembungkus tabel bergulir mendatar, dan wadah
       * yang bergulir memotong apa pun yang keluar dari batasnya. Menu yang
       * digambar di dalam sel akan terpotong begitu isinya lebih tinggi
       * daripada barisnya — dan yang terpotong justru tindakan paling bawah,
       * yang di sebagian tab adalah "Tidak lolos".
       *
       * Digambar SEKALI untuk baris yang sedang dipilih, bukan satu menu per
       * baris yang disembunyikan. Dengan tiga ratus lamaran, tiga ratus menu
       * tersembunyi berarti tiga ratus kali tombol yang tidak pernah dilihat
       * siapa pun ikut digambar.
       */}
      {menuFor && (() => {
        const it = tampil.find((i) => i.id === menuFor.id);
        if (!it) return null;
        return (
          <div
            role="menu"
            // Dipakai `tutup()` untuk mengenali penekanan DI DALAM menu.
            // JANGAN diganti `onMouseDown` + `stopPropagation`: penutupnya
            // dipasang di window pada fase capture, jadi ia selalu berjalan
            // lebih dulu daripada penangan React mana pun di sini — dan
            // akibatnya seluruh tombol menu berhenti bekerja.
            ref={menuRef}
            // Menu ditutup SESUDAH tombolnya bekerja — `onClick` di wadah
            // berjalan setelah `onClick` tombol di dalamnya. Tanpa ini, menu
            // tetap menggantung di atas panel yang baru saja dibukanya (kotak
            // alasan tunda, naskah WhatsApp), menutupi persis hal yang harus
            // diisi berikutnya.
            onClick={() => setMenuFor(null)}
            style={{
              position: 'fixed',
              // top/bottom/left/maxHeight SENGAJA tidak ditulis di sini: diisi
              // `tempelMenu()` dari tinggi menu sebenarnya & letak tombolnya,
              // sebelum digambar. Ditarik dari tepi KANAN tombolnya, lebar 264px
              // (mockup papan 1, 9j); terlalu tinggi → bergulir di dalam.
              width: 264,
              overflowY: 'auto',
              zIndex: 50,
            }}
            className={KELAS_PANEL_MENU}
          >
            {/* Hanya yang TIDAK naik ke baris — tombol utama sudah ada di
                sebelah ⋯, dan menampilkannya dua kali membuat orang mengira
                keduanya berbeda. */}
            {/* Tiga kelompok, dipisah garis (mockup `LolosCV`, 21 Oktober
                2026): keputusan · rincian · tindakan tahap. Kelompok yang
                kosong tidak menyisakan garis. */}
            {(it.tab === 'INTERVIEW'
              ? // Mockup papan 1 (9j): tindakan tahap dulu, lalu keputusan, lalu Detail.
                (['lain', 'keputusan', 'rincian'] as const)
              : (['keputusan', 'rincian', 'lain'] as const))
              .map((g) => pisahTindakan(it).lain.filter((b) => b.grup === g))
              .filter((isi) => isi.length > 0)
              .map((isi, i) => (
                <Fragment key={isi[0].grup}>
                  {i > 0 && <PemisahMenu />}
                  {isi.map((b) => (
                    <Fragment key={b.kunci}>{b.gambar(kelasButirMenu(b.nada))}</Fragment>
                  ))}
                </Fragment>
              ))}
          </div>
        );
      })()}

      {/**
       * Jendela "Rincian lamaran" — menggantikan dua panah `<details>` yang
       * dulu menempel di bawah tiap baris (29 Agustus 2026).
       *
       * Digambar SEKALI di sini untuk baris yang sedang dibuka, bukan satu
       * jendela per baris yang disembunyikan: dengan 300 lamaran, itu berarti
       * 300 salinan isi email yang tidak pernah dilihat siapa pun ikut
       * digambar.
       *
       * Isinya tidak memanggil server sama sekali — semuanya sudah ikut
       * termuat bersama daftarnya.
       */}
      {gandaFor && (
        <JendelaTandaiGanda
          it={gandaFor}
          awal={gandaAwal}
          posisi={posisiDari(gandaFor)}
          tutup={() => setGandaFor(null)}
          selesai={(kabar) => {
            setGandaFor(null);
            setNotice(kabar);
            router.refresh();
          }}
        />
      )}

      {rincianLamaran && (
        <Modal
          tutup={() => {
            setRincianFor(null);
            setSunting(false);
          }}
          label={`Detail kandidat · ${rincianLamaran.applicantName ?? rincianLamaran.applicantEmail}`}
          // Judulnya berganti selagi formulir sunting terbuka — jendelanya
          // sama, isinya yang berganti (lihat catatan di bawah).
          // Saat membaca: NAMA jadi judul besar dan "Rincian lamaran" sebutan
          // kecil di atasnya, dengan "Ubah data" sejajar di kepala (21 Oktober
          // 2026, permintaan HRD) — yang dicari di jendela ini orangnya.
          // Putaran 5 (20 November 2026): NAMA kembali jadi judul besar
          // (permintaan HRD 21 Oktober, sempat dibalik putaran 3), lowongan di
          // baris kecil. Saat menyunting judulnya "Edit data", nama turun ke
          // baris kecil — supaya jelas jendelanya sedang mengubah, bukan membaca.
          lebar={sunting ? 'kerja' : 'ulang'}
          skala={sunting ? undefined : 'nama'}
          judul={sunting ? 'Edit data' : (rincianLamaran.applicantName ?? rincianLamaran.applicantEmail ?? 'Detail kandidat')}
          keterangan={
            <>
              {sunting ? (
                [rincianLamaran.applicantName ?? rincianLamaran.applicantEmail, posisiDari(rincianLamaran)].filter(Boolean).join(' · ')
              ) : (
                // Kepala Detail kandidat (mockup M-02): posisi · tahap · sumber.
                <span className="mt-1 flex flex-wrap items-center gap-1.5">
                  {posisiDari(rincianLamaran) ?? (
                    <>
                      <span className="text-amber-800">{rincianLamaran.positionApplied ?? 'posisi belum ada'}</span>
                      <Lencana nada="amber">belum dipetakan</Lencana>
                    </>
                  )}
                  <Lencana nada={['TIDAK_LOLOS', 'MENGUNDURKAN_DIRI', 'CADANGAN'].includes(rincianLamaran.tab) ? 'netral' : 'hijau'}>
                    {tabLamaranLabel[rincianLamaran.tab].text}
                  </Lencana>
                  <Lencana nada="netral">{sebutanSumber(rincianLamaran.source, rincianLamaran.sourceLain)}</Lencana>
                  {rincianLamaran.pernahMelamar && (
                    <span className="inline-flex items-center whitespace-nowrap rounded-full bg-soil-100 px-2 py-px text-[11.5px] font-semibold text-soil-600">
                      {rincianLamaran.pernahMelamar.bunyi}
                    </span>
                  )}
                </span>
              )}
              {sunting && <span className="block">Tahap, tes, dan jawaban kandidat tidak bisa diubah di sini.</span>}
            </>
          }
          aksiKepala={
            sunting ? undefined : (
              /* Tombol sunting ada DI SINI, di jendela yang memang dibuka untuk
                 membaca datanya — bukan sebagai tombol kesembilan di baris
                 tabel. Yang menyadari ada salah ketik menyadarinya sambil
                 membaca, dan di situlah tombolnya harus berada. */
              <button onClick={() => setSunting(true)} className={`${TOMBOL_BARIS} !px-3.5 !py-2`}>
                Edit
              </button>
            )
          }
        >
          {/**
           * Formulir sunting MENGGANTI isi jendela ini, bukan jendela kedua.
           *
           * Membetulkan salah ketik selalu dimulai dari membaca datanya dulu —
           * dan itu memang isi jendela ini. Jendela kedua di atas jendela
           * pertama berarti dua lapis latar gelap, dan yang menutup salah
           * satunya kehilangan keduanya.
           */}
          {sunting ? (
            <SuntingLamaran
              lamaran={rincianLamaran}
              lowongan={lowongan}
              teleponUsulan={teleponUsulan}
              namaUsulan={namaUsulan}
              admin={adminSaya}
              batal={() => {
                setSunting(false);
                setTeleponUsulan(null);
                setNamaUsulan(null);
              }}
              selesai={(kabar) => {
                setSunting(false);
                setTeleponUsulan(null);
                setNamaUsulan(null);
                setRincianFor(null);
                if (kabar) setNotice(kabar);
                router.refresh();
              }}
            />
          ) : (
            (() => {
              /* Detail kandidat (mockup M-02 · M-03 · M-05, 27 Nov 2026). Tombol tahap =
                 tombol utama baris tabel (`tindakanBaris`) — satu aturan "kapan boleh".
                 Jendela ini ditutup SESUDAH tombolnya bekerja (fase bubble) — kalau
                 ditutup di fase capture, React menggambar ulang lebih dulu dan tombolnya
                 hilang sebelum onClick-nya jalan (diuji 27 Nov 2026). */
              const it = rincianLamaran;
              const butir = tindakanBaris(it);
              const tutup = () => setRincianFor(null);
              const bungkus = (b: ButirTindakan | undefined, varian: 'utama' | 'sekunder') =>
                b ? (
                  <span onClick={tutup} className="contents">
                    {b.gambar(varian === 'utama' ? TOMBOL_STATUS : TOMBOL_STATUS_SEKUNDER)}
                  </span>
                ) : null;
              const tahap = butir.find((b) => b.utama && b.grup === 'lain');
              const pembatal = butir.find((b) => ['BATAL_CADANGAN', 'BATAL_MUNDUR', 'BATAL_TOLAK_TAWARAN'].includes(b.kunci));
              const sesi = it.testSessionId;
              return (
                <DetailKandidat
                  it={it}
                  isiEmail={isiEmail?.id === it.id ? isiEmail.isi : undefined}
                  tombolTahap={bungkus(tahap, 'utama')}
                  tombolStatus={bungkus(pembatal, 'sekunder')}
                  aksi={{
                    lihatFormulir:
                      it.screening?.status === 'SETUJU'
                        ? () => {
                            const tautanId = it.screening!.id;
                            tutup();
                            if (sesi) void bukaHasil(sesi, it.tab, false, true);
                            else void bukaTinjauan(tautanId);
                          }
                        : undefined,
                    lihatHasil: sesi
                      ? () => {
                          tutup();
                          void bukaHasil(sesi, it.tab);
                        }
                      : undefined,
                    lihatPenilaian: sesi
                      ? () => {
                          tutup();
                          void bukaHasil(sesi, it.tab, true);
                        }
                      : undefined,
                    lihatPrescreening: it.prescreening
                      ? () => {
                          const tautanId = it.prescreening!.id;
                          tutup();
                          void bukaTinjauan(tautanId);
                        }
                      : undefined,
                  }}
                  riwayatLamaran={
                    <RiwayatLamaranKandidat
                      nama={(it.applicantName ?? it.applicantEmail ?? 'Kandidat').trim().split(/\s+/)[0]}
                      ini={{ id: it.id, receivedAt: it.receivedAt }}
                      lain={it.lamaranLain}
                      jumlah={it.riwayatLain}
                      muatSemua={async () => {
                        const r = await fetch(`/api/hrd/lamaran/${it.id}/lain`).catch(() => null);
                        const j = r?.ok ? ((await r.json().catch(() => null)) as { lain?: LamaranLain[] } | null) : null;
                        return Array.isArray(j?.lain) ? j.lain : null;
                      }}
                      alamat={(id) => alamatKe(id, it.tab)}
                      tutup={tutup}
                      lihatHasil={(l) => {
                        tutup();
                        if (l.psikotes) void bukaHasil(l.psikotes.sesiId, l.tab);
                      }}
                      batalGanda={(id) => void act(id, { action: 'BATAL_GANDA' })}
                      sibukId={busy}
                      tandai={{
                        utama: it.ganda.utama.map((u) => u.id),
                        sebab: it.ganda.sebab,
                        buka: (utamaId) => {
                          tutup();
                          setGandaAwal(utamaId);
                          setGandaFor(it);
                        },
                      }}
                    />
                  }
                  riwayat={sesi ? <RiwayatSesi key={`riwayat-${sesi}`} sesiId={sesi} polos /> : null}
                  // K2 (4 Desember 2026): semua HRD boleh menambah ke blacklist dari kandidat.
                  masukDaftarHitam={() => k[DICEK].setDhFor({ lamaranId: it.id, nama: it.applicantName ?? it.applicantEmail })}
                  gantiLink={
                    adminSaya && sesi ? (
                      <section>
                        <GantiLink
                          key={sesi}
                          sesiId={sesi}
                          nama={it.applicantName ?? it.applicantEmail}
                          sesudah={() => router.refresh()}
                          kirimUlang={() => {
                            tutup();
                            setKirimFor(kirimLinkBaru(it));
                          }}
                        />
                      </section>
                    ) : null
                  }
                />
              );
            })()
          )}
        </Modal>
      )}

      {/* Jendela "Tandai lolos CV".

          Digambar sekali di sini, bukan di dalam tiap baris: dengan 300 lamaran,
          menggambarnya per baris berarti 300 salinan dropdown yang isinya sama.

          Yang ditanyakan cuma satu hal — lowongan mana — tapi dari jawabannya
          naskah, form screening, dan paket tes orang itu ditentukan. Menanyakannya
          nanti saat link tes dibuat berarti kandidat sudah menerima form yang salah,
          dan tidak ada cara memperbaikinya selain menerbitkan tautan baru. */}
      {/* Jendela "Tandai lolos CV" (satu baris) DIGANTI pop-up Pindahkan ke Lolos CV (20 Oktober 2026). */}

      {/* Jendela "Tandai lolos CV" MASSAL (10 September 2026).

          Bentuknya sengaja mengikuti jendela per baris di atas: satu dropdown
          lowongan, lalu ringkasan apa yang akan diterima orangnya. Yang berbeda
          cuma satu — pilihannya dikenakan ke SELURUH yang tercentang, dan itu
          disebutkan terang-terangan sebelum tombolnya ditekan.

          Nomor WhatsApp TIDAK ditanyakan di sini: ia berbeda tiap orang, dan
          satu kotak yang dikenakan ke dua puluh orang adalah nomor yang salah
          untuk sembilan belas di antaranya. */}
      {/* Jendela "Tandai lolos CV" massal DIGANTI pop-up Pindahkan ke Lolos CV — posisi per kandidat (20 Oktober 2026). */}

      {/* Jendela "Kirim link tes". Tesnya TIDAK ditanyakan — dibaca dari paket
          lowongan masing-masing orang. Yang ditanyakan tinggal masa berlakunya. */}
      {/* Jendela "Kirim link tes" lama DIGANTI jendela kirim per lowongan (JendelaKirim, 20 Oktober 2026). */}

      {/* Jendela tinjauan jawaban screening.

          Menggantikan halaman `/hrd/screening/jawaban` yang dihapus: halaman itu
          menampilkan daftar yang sama dengan yang sudah ada di tab "Form masuk",
          dan dua daftar yang menjawab pertanyaan yang sama pasti berselisih
          angkanya suatu hari. */}
      {tinjauFor && (
        // `tinggiTetap` hanya saat isinya sudah ada: kepala dan tombol keputusan
        // tidak boleh ikut bergulir, tapi jendela yang isinya baru satu kalimat
        // ("Membaca jawabannya…") akan jadi kotak setinggi layar yang kosong.
        <Modal
          tutup={() => setTinjauFor(null)}
          label="Jawaban screening"
          tinggiTetap={Boolean(tinjauBaris) && !tinjauError}
          // Formulir data diri dibaca selebar Tinjau hasil (mockup F-10).
          lebar={tinjauBaris?.jenis === 'FORM' && tinjauBaris.berjawaban ? 'hasil' : undefined}
        >
          {tinjauError ? (
            <p className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-isi text-rose-700">
              {tinjauError}
            </p>
          ) : tinjauBaris ? (
            <TinjauJawaban
              baris={tinjauBaris}
              lamaranId={items.find((i) => i.prescreening?.id === tinjauFor || i.screening?.id === tinjauFor)?.id}
              labelLanjut={(() => {
                // Tahap BERIKUTNYA menurut pemetaan lowongan, dihitung server
                // dengan aturan tab (20 Oktober 2026).
                const it = items.find((i) => i.prescreening?.id === tinjauFor);
                return it?.tabSesudahLanjut
                  ? labelPindah(it)
                  : undefined;
              })()}
              tutup={() => setTinjauFor(null)}
              selesai={(kabar) => {
                setTinjauFor(null);
                setNotice(kabar);
                router.refresh();
              }}
              // "Tidak lolos" atas jawaban prescreening lewat jendela kabar
              // (21 Oktober 2026) — jendela ini tetap terbuka di belakangnya,
              // dan ikut ditutup begitu penolakannya tercatat.
              // G2 (24 Oktober 2026): Tidak lolos SELALU lewat jendela kabar —
              // route jawaban tidak menerimanya lagi. Jalurnya dihitung server
              // per baris (`tidakLolos`), jadi jawaban form/tes teknis ikut.
              tidakLolos={(() => {
                const it = items.find((i) => i.prescreening?.id === tinjauFor || i.screening?.id === tinjauFor);
                if (!it || !it.tidakLolos.boleh) return undefined;
                return (catatan: string) => setKeluarFor({ ids: [it.id], tahap: it.tab, alasanAwal: catatan });
              })()}
              sebabTanpaTidakLolos={(() => {
                const it = items.find((i) => i.prescreening?.id === tinjauFor || i.screening?.id === tinjauFor);
                return it && !it.tidakLolos.boleh ? it.tidakLolos.sebab : undefined;
              })()}
            />
          ) : (
            <p className="m-5 text-isi text-tinta-redup">Membaca jawabannya…</p>
          )}
        </Modal>
      )}

      {/* ------------------------------------ Jendela "Tinjau hasil psikotes" */}
      {hasilFor && (
        <Modal
          tutup={() => setHasilFor(null)}
          label="Hasil psikotes"
          lebar="hasil"
          tinggiTetap={Boolean(hasilSesi) && !hasilError}
          // Semua tab sama tingginya (7 Desember 2026): jendela tidak melompat saat berpindah tab.
          penuh={Boolean(hasilSesi) && !hasilError}
        >
          {hasilError ? (
            <p className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-isi text-rose-700">
              {hasilError}
            </p>
          ) : hasilSesi ? (
            <TinjauHasilTes
              hasil={hasilSesi}
              admin={adminSaya}
              penilai={items.find((i) => i.testSessionId === hasilFor)?.penilaian ?? null}
              keNilai={hasilKeNilai}
              keForm={hasilKeForm}
              segarkan={() => router.refresh()}
              lamaranId={items.find((i) => i.testSessionId === hasilFor)?.id}
              // K-K: nomor yang dikoreksi kandidat dipakai lewat jalur Sunting
              // biasa — jendela Ubah data terbuka dengan nomornya terisi, dan
              // HRD sendiri yang menekan Simpan. Tidak ada perubahan otomatis.
              pakaiNomor={(nomor) => {
                const it = items.find((i) => i.testSessionId === hasilFor);
                if (!it) return;
                setHasilFor(null);
                setTeleponUsulan(nomor);
                setRincianFor(it.id);
                setSunting(true);
              }}
              // "Pakai nama dari formulir" (26 Oktober 2026): jalur yang sama —
              // Ubah data terbuka dengan namanya terisi, HRD yang menyimpan.
              pakaiNama={(nama) => {
                const it = items.find((i) => i.testSessionId === hasilFor);
                if (!it) return;
                setHasilFor(null);
                setNamaUsulan(nama);
                setRincianFor(it.id);
                setSunting(true);
              }}
              /**
               * Tombol keputusannya hanya hidup SEBELUM interview dijadwalkan.
               *
               * Keputusan lanjut/cadangan/tidak-lolos adalah keputusan setelah
               * tes; tempatnya tab Psikotes (setelah psikotes) dan Tes teknis
               * (setelah ujiannya masuk). Dari tab Interview ke belakang,
               * jendela ini cuma bahan bacaan — satu klik "Tidak lolos" di tab
               * Offering akan mengirim surat penolakan kepada orang yang
               * penawarannya sedang ditunggu jawabannya, dan memundurkannya
               * melewati jadwal yang sudah masuk kalendernya.
               *
               * Dibaca dari tab baris yang membukanya, bukan dari isi
               * `hasilSesi`: yang tahu orang ini sedang di tahap mana adalah
               * `tahapLamaran()`, dan menyimpulkannya ulang di sini berarti dua
               * aturan yang pasti menyimpang.
               */
              bacaSaja={hasilTab !== null && !TAB_BOLEH_PUTUSKAN.includes(hasilTab)}
              /* Tujuan "Lolos" dan jalur "Tidak lolos" (21 Oktober 2026) — keduanya
                 dihitung server per baris (`tabSesudahLolosTes`, `tidakLolos`).
                 Tidak lolos membuka jendela kabar di atas jendela ini; yang
                 jalurnya tidak boleh tetap memakai jalur lama (DECIDE). */
              tujuanLolos={(() => {
                const it = items.find((i) => i.testSessionId === hasilFor);
                return it ? tujuanLolosTes(it) : undefined;
              })()}
              tidakLolos={(() => {
                const it = items.find((i) => i.testSessionId === hasilFor);
                // A5: aturan segar dari route hasil menang atas baris yang dimuat lebih dulu.
                const tl = hasilKeputusan?.tidakLolos ?? it?.tidakLolos;
                if (!it || !tl?.boleh) return undefined;
                return (catatan: string) => setKeluarFor({ ids: [it.id], tahap: it.tab, alasanAwal: catatan });
              })()}
              // Jalur lama (DECIDE): konfirmasi akhir yang sama, kalimatnya dari kabar dan tab.
              // Pindahkan / Cadangkan / Tidak lolos memakai aturan yang sama dengan aksi massal (9g).
              keputusan={(() => {
                const it = items.find((i) => i.testSessionId === hasilFor);
                if (!it) return undefined;
                const tl = hasilKeputusan?.tidakLolos ?? it.tidakLolos;
                return {
                  ...(hasilKeputusan?.tes ?? it.keputusanTes),
                  tolak: tl.boleh ? ({ boleh: true } as const) : ({ boleh: false, sebab: tl.sebab } as const),
                };
              })()}
              // Sesi lama di lowongan bertes teknis (24 November 2026 sore): "Tambahkan tes
              // teknis ke link" menggantikan "Pindahkan ke Tes teknis". Kandidat tetap di tab
              // Psikotes; jendela Kirim tes teknis terbuka sesudahnya. Server memeriksa ulang.
              tambahTesTeknis={(() => {
                const it = items.find((i) => i.testSessionId === hasilFor);
                if (!it || it.tab !== 'PSIKOTES') return undefined;
                if (!(hasilKeputusan ? Boolean(hasilKeputusan.tambahTesTeknis) : it.tambahTesTeknisPsikotes)) return undefined;
                return async () => {
                  const res = await fetchAtauGagal(`/api/hrd/lamaran/${it.id}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'TAMBAH_TES_TEKNIS' }),
                  });
                  const json = await res.json().catch(() => ({}));
                  if (!res.ok) return (json.message as string | undefined) ?? PESAN_GAGAL_TINDAKAN;
                  setHasilFor(null);
                  router.refresh();
                  setKirimFor({ jenis: 'UJIAN', ids: [it.id], tesTeknis: { nama: it.applicantName ?? it.applicantEmail } });
                  return null;
                };
              })()}
              mintaPsikotesUlang={(() => {
                // R-05 (27 Nov 2026): rujukan hasil lama dilepas + link baru, lalu jendela kirim link baru.
                const it = items.find((i) => i.testSessionId === hasilFor);
                if (!it || !it.testSessionId) return undefined;
                const sid = it.testSessionId;
                return async () => {
                  const res = await fetchAtauGagal(`/api/hrd/sessions/${sid}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'PSIKOTES_ULANG' }),
                  });
                  const json = await res.json().catch(() => ({}));
                  if (!res.ok) return (json.message as string | undefined) ?? PESAN_GAGAL_TINDAKAN;
                  setHasilFor(null);
                  router.refresh();
                  setKirimFor({ jenis: 'PSIKOTES', ids: [it.id], ulang: { nama: it.applicantName ?? it.applicantEmail } });
                  return null;
                };
              })()}
              penolakanMenyala={penolakanMenyala}
              // Kaki keputusan tab Interview (9j Tahap 7, mockup papan 4). Aturannya
              // dihitung server per baris (`it.interview`, `it.tidakLolos`), route
              // memeriksanya ulang.
              interview={(() => {
                const it = items.find((i) => i.testSessionId === hasilFor);
                if (!it || it.tab !== 'INTERVIEW' || !it.testSessionId) return null;
                const sid = it.testSessionId;
                const belumJadwal = { boleh: false as const, sebab: 'Belum ada jadwal interview.' };
                const aksi = async (body: Record<string, unknown>, kabar: string | null): Promise<string | null> => {
                  const res = await fetch(`/api/hrd/sessions/${sid}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                  }).catch(() => null);
                  const json = res ? await res.json().catch(() => ({})) : {};
                  if (!res?.ok) return json.message ?? PESAN_GAGAL_TINDAKAN;
                  // Tanpa kabar = jendela tetap terbuka (tanda tidak hadir, 6 November
                  // 2026): lencana & tombolnya berganti di tempat.
                  if (kabar) {
                    setHasilFor(null);
                    setNotice(kabar);
                  }
                  router.refresh();
                  return null;
                };
                return {
                  jadwalTersimpan: Boolean(it.sesudahTes?.interviewAt),
                  tidakHadir: it.keadaan === 'TIDAK_HADIR',
                  formulir: it.screening
                    ? { belumDiisi: it.screening.status === 'MENUNGGU', diAntreanWa: it.formulirDiAntreanWa }
                    : null,
                  tandai: it.interview?.tandaiTidakHadir ?? belumJadwal,
                  offering: it.interview?.pindahOffering ?? belumJadwal,
                  tolak: (() => {
                    const tl = hasilKeputusan?.tidakLolos ?? it.tidakLolos;
                    return tl.boleh ? ({ boleh: true } as const) : ({ boleh: false, sebab: tl.sebab } as const);
                  })(),
                  jadwalkanUlang: () => {
                    setHasilFor(null);
                    if (it.sesudahTes?.interviewAt) setUlangFor(it);
                    else
                      setJadwalBaru({
                        sasaran: [{ id: sid, dari: 'sesi', nama: it.applicantName ?? it.applicantEmail }],
                        posisi: posisiDari(it),
                      });
                  },
                  aturTidakHadir: (tandai: boolean) =>
                    aksi({ action: tandai ? 'TANDAI_TIDAK_HADIR' : 'HAPUS_TIDAK_HADIR' }, null),
                  tidakLolos: () => setKeluarFor({ ids: [it.id], tahap: it.tab, alasanAwal: '' }),
                  cadangkan: () => {
                    setHasilFor(null);
                    setCadanganFor(it);
                  },
                  pindahOffering: () =>
                    aksi({ action: 'PINDAH_OFFERING' }, `${it.applicantName ?? it.applicantEmail} dipindahkan ke Offering. Tidak ada pesan yang dikirim.`),
                };
              })()}
              tahap={items.find((i) => i.testSessionId === hasilFor)?.tab ?? null}
              tutup={() => setHasilFor(null)}
              selesai={(kabar) => {
                setHasilFor(null);
                setNotice(kabar);
                router.refresh();
              }}
            />
          ) : (
            <p className="m-5 text-isi text-tinta-redup">Membaca hasil testnya…</p>
          )}
        </Modal>
      )}
    </>
  );
}
