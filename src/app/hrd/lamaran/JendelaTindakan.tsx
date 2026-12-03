// Pecahan dari LamaranList.tsx (30 November 2026): satu bagian JSX halaman Progress rekrutmen,
// dipindah apa adanya. Dipanggil sebagai fungsi (bukan komponen) supaya pohon React sama persis.
import Modal, { KakiModal } from '../_ui/Modal';
import Penegasan from '../_ui/Penegasan';
import { DaftarNamaMassal } from '../_ui/DaftarNamaMassal';
import { PeringatanDuaHrd } from '../_ui/PeringatanDuaHrd';
import { KotakPeringatan } from '../_ui/KotakPeringatan';
import type { KandidatPindah } from '../_ui/PindahLolosCv';
import JendelaKirim, { AntreanWa } from '../_ui/JendelaKirim';
import { JendelaKerja } from '../_ui/JendelaKerja';
import { Bagian, KELAS_ISI_BERBAGIAN, KELAS_ISIAN_JENDELA, SebabMati, YangAkanTerjadi, tombolJendela } from '../_ui/PolaJendela';
import { LABEL_LENCANA } from '@/lib/lencana-tes';
import { tabLamaranLabel } from '@/lib/labels';
import { sebutanLowongan } from '@/lib/lowongan';
import { opsiLowongan } from '@/lib/lowongan-pilihan';
import { kelasTombol } from '../_ui/Tombol';
import { JendelaBatalTolakTawaran, JendelaCadangan, JendelaJadwal, JendelaJadwalUlang, JendelaKirimUlang, JendelaLinkTes, JendelaMundur, JendelaPenawaran, JendelaPerpanjang, JendelaSesuaikanTes, JendelaTidakLolos, JendelaTolakTawaran, KirimHasilMassal, KonfirmasiKirim, PindahLolosCv } from './jendela-dinamis';
import { KonteksLamaran } from './useLamaranList';
import type { LamaranItem } from './tipe-lamaran';
import { PeringatanMassalWa } from './PanelWa';
import { gabungTujuan, kataPindah, kirimLinkBaru, labelPindah, tujuanLanjut, tujuanLolosTes } from './aturan-baris';
import { tanggalJamWib } from './bantu-baris';

export function gambarJendelaTindakan(k: KonteksLamaran) {
  // Posisi = urutan tuple di useLamaranList(); yang bertanda komentar tidak dipakai bagian ini.
  const [
    /* posisiTersedia */,
    /* lowongan */,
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
    pindah,
    /* error */,
    setError,
    /* notice */,
    setNotice,
    /* alamatKe */,
    /* dilewati */,
    setPilih,
    massalBusy,
    /* jumlah */,
    /* teksCari */,
    /* setTeksCari */,
    /* lompatKeHasil */,
    /* totalHasilCari */,
    /* jumlahSeluruhTab */,
    /* selisihHitungan */,
    /* perluTinjau */,
    /* tampil */,
    /* tabKotakMasuk */,
    /* alamatDengan */,
    /* terpilih */,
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
    /* terputus */,
    /* setTerputus */,
    setHasilMassalFor,
    lowonganTerurut,
    /* sekarangMs */,
    /* ukuranHalaman */,
    /* halaman */,
    /* dibukaTerakhir */,
    /* siap */,
    /* memuat */,
    busy,
    /* setBusy */,
    /* sorotAktif */,
    setTanyaKirim,
    penerimaDari,
    /* pilih */,
    /* barisMaks */,
    /* setBarisMaks */,
    /* menuFor */,
    /* setMenuFor */,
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
    /* pisahTindakan */,
    /* baruTerkirim */,
    setPerpanjangFor,
    /* sebutanUntuk */,
    items,
    penolakanMenyala,
    adminSaya,
    /* menuRef */,
    /* gandaFor */,
    /* setGandaFor */,
    /* gandaAwal */,
    /* setGandaAwal */,
    /* isiEmail */,
    /* sunting */,
    /* setSunting */,
    /* teleponUsulan */,
    /* setTeleponUsulan */,
    /* namaUsulan */,
    /* setNamaUsulan */,
    /* tindakanBaris */,
    /* rincianLamaran */,
    /* tinjauFor */,
    setTinjauFor,
    /* tinjauBaris */,
    /* tinjauError */,
    /* bukaTinjauan */,
    hasilFor,
    setHasilFor,
    /* hasilKeNilai */,
    /* hasilKeForm */,
    /* hasilSesi */,
    /* hasilError */,
    /* hasilTab */,
    hasilKeputusan,
    /* bukaHasil */,
    setUlangFor,
    setCadanganFor,
    /* act */,
    setDilewati,
    tanyaTidakHadir,
    setTanyaTidakHadir,
    tanyaKirim,
    tanyaKirimUlang,
    jadwalBaru,
    ulangFor,
    kirimUlangFor,
    setKirimUlangFor,
    pindahFor,
    tanyaCadangan,
    kirimFor,
    relinkFor,
    setRelinkFor,
    alamatLainFor,
    setAlamatLainFor,
    relinkSibuk,
    setRelinkSibuk,
    relinkGalat,
    setRelinkGalat,
    sesuaikanFor,
    setSesuaikanFor,
    tanyaPindah,
    tanyaKeputusanTes,
    tanyaOffering,
    keluarFor,
    mundurFor,
    setMundurFor,
    tolakTawaranFor,
    setTolakTawaranFor,
    batalTolakFor,
    setBatalTolakFor,
    setBaruTerkirim,
    cadanganFor,
    setAntrean,
    nomorSamaAntrean,
    diTabIni,
    antreanMemuat,
    penawaranFor,
    setPenawaranFor,
    perpanjangFor,
    cekNamaUntuk,
    ubahDataDariKirim,
    nomorSamaUntukIds,
    linkTesFor,
    setLinkTesFor,
    setLinkFor,
    linkIsi,
    linkError,
    linkTersalin,
    setLinkTersalin,
    linkJenis,
    linkTenggat,
    linkLamaran,
    kirimUlangUndangan,
    ujianMassalFor,
    setUjianMassalFor,
    hasilMassalFor,
    ujianMassalHari,
    setUjianMassalHari,
    undanganMassalFor,
    setUndanganMassalFor,
    undanganMassalHari,
    setUndanganMassalHari,
    kandidatPemetaan,
    aksiSesi,
    massal,
    kirimFormMassal,
    kirimUndanganMassal,
  ] = k;
  return (
    <>

      {/* --------------------------------- Jendela "Atur jadwal interview" */}
      {/* Jendela jadwal 9j (Tahap 5–6, mockup papan 2–3). */}
      {jadwalBaru && (
        <JendelaJadwal
          sasaran={jadwalBaru.sasaran}
          posisi={jadwalBaru.posisi}
          tutup={() => setJadwalBaru(null)}
          selesai={(kabar, bukaAntrean) => {
            setJadwalBaru(null);
            setPilih([]);
            setNotice(kabar);
            router.refresh();
            if (bukaAntrean) void muatAntrean().then(() => setAntreanTerbuka(true));
          }}
        />
      )}
      {ulangFor && ulangFor.testSessionId && (
        <JendelaJadwalUlang
          sesiId={ulangFor.testSessionId}
          nama={ulangFor.applicantName ?? ulangFor.applicantEmail}
          posisi={posisiDari(ulangFor)}
          tidakHadirOleh={ulangFor.keadaan === 'TIDAK_HADIR' ? (ulangFor.interview?.tidakHadirOleh ?? 'HRD') : null}
          saluranTerakhir={ulangFor.interview?.saluran ?? null}
          tutup={() => setUlangFor(null)}
          selesai={(kabar, bukaAntrean) => {
            setUlangFor(null);
            setNotice(kabar);
            router.refresh();
            if (bukaAntrean) void muatAntrean().then(() => setAntreanTerbuka(true));
          }}
        />
      )}
      {kirimUlangFor && kirimUlangFor.testSessionId && (
        <JendelaKirimUlang
          sesiId={kirimUlangFor.testSessionId}
          nama={kirimUlangFor.applicantName ?? kirimUlangFor.applicantEmail}
          saluranTerakhir={kirimUlangFor.interview?.saluran ?? null}
          tutup={() => setKirimUlangFor(null)}
          selesai={(kabar, bukaAntrean) => {
            setKirimUlangFor(null);
            setNotice(kabar);
            router.refresh();
            if (bukaAntrean) void muatAntrean().then(() => setAntreanTerbuka(true));
          }}
        />
      )}

      {/* ------------------ Jendela "Pindahkan ke Interview" (massal, tanpa jadwal) */}
      {/* Jendela "Pindahkan ke Interview" DIBUANG (20 Oktober 2026): kandidat
          lowongan tanpa psikotes sekarang sampai di tab Interview dengan
          sendirinya. */}

      {/* ------------------- Pop-up "Pindahkan ke Lolos CV" (20 Oktober 2026) */}
      {tanyaTidakHadir && (
        <Penegasan
          judul="Tandai tidak hadir?"
          keterangan={tanyaTidakHadir.nama}
          labelLanjut="Ya, tandai tidak hadir"
          varian="bahaya"
          onBatal={() => setTanyaTidakHadir(null)}
          onLanjut={() => {
            const t = tanyaTidakHadir;
            setTanyaTidakHadir(null);
            void aksiSesi(t.id, t.sid, { action: 'TANDAI_TIDAK_HADIR' }, 'Kandidat ditandai tidak hadir.');
          }}
        >
          <p className="m-0">
            <strong>{tanyaTidakHadir.nama}</strong> dicatat tidak hadir di interview. Tanda ini bisa dihapus lagi lewat
            menu yang sama. Tidak ada pesan yang dikirim.
          </p>
        </Penegasan>
      )}
      {tanyaCadangan && (
        <Penegasan
          // Pola 2: judul tanpa angka; jumlahnya di baris kecil.
          judul="Cadangkan kandidat?"
          keterangan={`${tanyaCadangan.length} kandidat`}
          labelLanjut="Ya, cadangkan"
          varian="cadangan"
          onBatal={() => setTanyaCadangan(null)}
          onLanjut={() => {
            const ids = tanyaCadangan.map((x) => x.id);
            setTanyaCadangan(null);
            void massal(ids, { action: 'CADANGAN' }, (n) => `${n} kandidat dicadangkan. Tidak ada surat yang dikirim.`);
          }}
        >
          <ul className="m-0 max-h-60 list-none overflow-y-auto rounded-[10px] border border-zinc-200 px-3 py-2.5">
            {tanyaCadangan.slice(0, 12).map((x) => (
              <li key={x.id} className="py-0.5 font-semibold">
                {x.nama}
              </li>
            ))}
            {tanyaCadangan.length > 12 && (
              <li className="py-0.5 text-tinta-redup">…dan {tanyaCadangan.length - 12} lainnya</li>
            )}
          </ul>
          <p className="m-0 text-meta text-tinta-redup">
            Mereka pindah ke tab Cadangan. Tidak ada surat yang dikirim, dan bisa dikembalikan lewat
            “Batalkan cadangan” di menu ⋯.
          </p>
        </Penegasan>
      )}

      {pindahFor && (
        <PindahLolosCv
          belumDicek={pindahFor
            .map((id) => items.find((i) => i.id === id))
            .filter((i): i is LamaranItem => Boolean(i?.perluDicek && i.sebabDicek))
            .map((i) => ({ nama: i.applicantName ?? i.applicantEmail, sebab: i.sebabDicek! }))}
          kandidat={pindahFor
            .map((id) => items.find((i) => i.id === id))
            .filter((i): i is LamaranItem => Boolean(i))
            .map<KandidatPindah>((i) => ({ ...kandidatPemetaan(i), telepon: i.phone }))}
          lowongan={opsiLowongan(
            lowonganTerurut,
            pindahFor.map((id) => items.find((i) => i.id === id)?.positionId),
          ).map((l) => ({
            id: l.id,
            sebutan: sebutanLowongan(l),
            isActive: l.isActive,
            memakai: l.memakai,
            sow: l.naskah,
            prescreening: l.prescreening,
            adaTemplateWa: l.adaTemplateWa,
            templatePrescreeningKurang: l.templatePrescreeningKurang,
            templatePakaiSow: l.templatePakaiSow,
            sowUrl: l.sowUrl,
          }))}
          tutup={() => setPindahFor(null)}
          simpan={(isian) => {
            const per = new Map(isian.map((x) => [x.id, x]));
            setPindahFor(null);
            void massal(
              isian.map((x) => x.id),
              (id) => ({
                action: 'LOLOS_CV',
                positionId: per.get(id)!.positionId,
                telepon: per.get(id)!.telepon,
              }),
              (n) => `${n} kandidat dipindahkan. Belum ada pesan yang dikirim. Kirim dari tab tujuannya.`,
            );
          }}
        />
      )}

      {/* ------------------- Jendela kirim prescreening / link psikotes */}
      {relinkFor && (
        <Modal lebar="kecil"
          tutup={() => !relinkSibuk && (setRelinkFor(null), setRelinkGalat(null))}
          judul="Buat link baru?"
          keterangan={[relinkFor.applicantName ?? relinkFor.applicantEmail, posisiDari(relinkFor)].filter(Boolean).join(' · ')}
          kaki={
            <>
              <button
                type="button"
                onClick={() => (setRelinkFor(null), setRelinkGalat(null))}
                disabled={relinkSibuk}
                className={kelasTombol('sekunder')}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={relinkSibuk}
                onClick={async () => {
                  const it = relinkFor;
                  setRelinkSibuk(true);
                  setRelinkGalat(null);
                  const res = await fetch(`/api/hrd/sessions/${it.testSessionId}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'RELINK' }),
                  }).catch(() => null);
                  const json = res ? await res.json().catch(() => ({})) : {};
                  setRelinkSibuk(false);
                  if (!res?.ok) {
                    setRelinkGalat((json as { message?: string }).message ?? 'Link baru gagal dibuat.');
                    return;
                  }
                  setRelinkFor(null);
                  router.refresh();
                  // Jalur yang sama dengan halaman sesi: link baru langsung dikirim.
                  setKirimFor(kirimLinkBaru(it));
                }}
                className={kelasTombol('bahaya')}
              >
                {relinkSibuk ? 'Membuat…' : 'Ya, buat link baru'}
              </button>
            </>
          }
        >
          <p className="text-isi text-amber-900">
            Link yang sekarang <strong>langsung mati</strong>, tapi jawaban yang sudah masuk tetap tersimpan.
            Sesudah ini, kirim link barunya lewat jendela kirim yang terbuka.
          </p>
          {relinkGalat && <p className="mt-2 text-meta text-jendela-merah">{relinkGalat}</p>}
        </Modal>
      )}

      {/* T002 (17 November 2026): link yang sama pernah terkirim ke alamat lain. */}
      {alamatLainFor && (
        <Modal lebar="kecil"
          tutup={() => setAlamatLainFor(null)}
          judul="Kirim ulang undangan tes?"
          keterangan={[alamatLainFor.it.applicantName ?? alamatLainFor.it.applicantEmail, posisiDari(alamatLainFor.it)]
            .filter(Boolean)
            .join(' · ')}
          kaki={
            <>
              <button type="button" onClick={() => setAlamatLainFor(null)} className={kelasTombol('sekunder')}>
                Batal
              </button>
              {adminSaya && (
                <button
                  type="button"
                  onClick={() => {
                    const id = alamatLainFor.it.id;
                    setAlamatLainFor(null);
                    setRincianFor(id);
                  }}
                  className={kelasTombol('bahayaGaris')}
                >
                  Ganti link
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const it = alamatLainFor.it;
                  setAlamatLainFor(null);
                  void kirimUlangUndangan(it, true);
                }}
                className={kelasTombol('utama')}
              >
                Tetap kirim link yang sama
              </button>
            </>
          }
        >
          <div className="space-y-2 text-isi text-jendela-teks">
            {alamatLainFor.alamat.map((a) => (
              <p key={a} className="m-0">
                Link ini pernah terkirim ke <strong>{a}</strong>.
              </p>
            ))}
            <p className="m-0">Kalau alamat itu bukan milik kandidat, ganti link dulu.</p>
            {!adminSaya && <p className="m-0 text-meta text-jendela-abu">Ganti link khusus admin.</p>}
          </div>
        </Modal>
      )}

      {sesuaikanFor && (
        <JendelaSesuaikanTes
          sesiId={sesuaikanFor.sesiId}
          lamaranId={sesuaikanFor.lamaranId}
          nama={sesuaikanFor.nama}
          tutup={() => setSesuaikanFor(null)}
          berhasil={(hasil) => {
            const it = sesuaikanFor.item;
            const bagian = [
              hasil.ditambah.length ? `ditambahkan ${hasil.ditambah.join(', ')}` : null,
              hasil.dibuang.length ? `dikeluarkan ${hasil.dibuang.join(', ')}` : null,
            ].filter(Boolean);
            setNotice(
              hasil.berubah
                ? `Tes ${sesuaikanFor.nama} diubah (${bagian.join(' · ')})${hasil.khusus ? ', disusun khusus' : ''}. ` +
                    (hasil.selesai
                      ? 'Semua tes yang tersisa sudah dikerjakan, jadi sesinya selesai.'
                      : 'Linknya tetap sama. Kabari kandidat supaya membuka ulang linknya.')
                : `Tes ${sesuaikanFor.nama} ${hasil.khusus ? 'ditandai disusun khusus' : 'disamakan lagi dengan paket lowongan'}. Isi tesnya tidak berubah.`,
            );
            setSesuaikanFor(null);
            router.refresh();
            // Kabar ke kandidat lewat jalur yang sudah ada (keputusan HRD, nomor 5):
            // undangan yang sama, link yang sama. Hanya kalau undangannya memang
            // pernah dikirim aplikasi — aturan tombol "Kirim ulang undangan".
            if (hasil.berubah && !hasil.selesai && it.undanganPernahDikirim) {
              setTanyaKirim({
                judul: 'Kirim ulang undangan tes?',
                // P5 sisa (27 November 2026): bunyi dari server SESUDAH tesnya diubah —
                // `it` masih membaca keadaan sebelum Ubah tes.
                jenisSurat: hasil.tesTeknisSaja ? 'undangan tes teknis' : 'undangan psikotes',
                penerima: [penerimaDari(it)],
                catatan: (
                  <>
                    Tesnya baru saja diubah. <strong>Linknya tetap yang lama</strong>, dan begitu dibuka
                    kandidat langsung melihat daftar tes yang baru.
                  </>
                ),
                jalankan: () => void kirimUlangUndangan(it),
              });
            }
          }}
        />
      )}

      {kirimFor && (
        <JendelaKirim
          jenis={kirimFor.jenis}
          lamaranIds={kirimFor.ids}
          cekNama={cekNamaUntuk(kirimFor.ids)}
          nomorSama={nomorSamaUntukIds(kirimFor.ids)}
          ubahData={ubahDataDariKirim}
          ulang={kirimFor.ulang !== undefined}
          sama={kirimFor.sama === true}
          saluranAwal={kirimFor.sama ? 'WHATSAPP' : undefined}
          tutup={() => {
            // Jendela link baru ditutup tanpa mengirim: kandidatnya memegang
            // link yang sudah mati — dikatakan, tidak didiamkan.
            if (kirimFor.tesTeknis && !kirimFor.sama) {
              setError(null);
              setNotice(
                `Tes teknis sudah ditambahkan ke link ${kirimFor.tesTeknis.nama}, tapi undangannya belum dikirim. ` +
                  'Kirim lewat "Kirim ulang undangan" di tab Psikotes & Tes teknis, atau Salin link.',
              );
            }
            if (kirimFor.ulang && !kirimFor.sama) {
              setNotice(null);
              setError(
                `Link baru ${kirimFor.ulang.nama} belum dikirim, dan link lamanya sudah mati. ` +
                  'Kirim lewat tombol "Kirim link baru" di barisnya.',
              );
            }
            setKirimFor(null);
          }}
          selesai={(kabar, gagal, diproses) => {
            setKirimFor(null);
            setPilih([]);
            if (diproses?.length) setBaruTerkirim(new Set(diproses));
            setNotice(kabar);
            setError(gagal.length > 0 ? `${gagal.length} gagal: ${gagal.join(' · ')}` : null);
            router.refresh();
          }}
          onAntrean={(butir) => {
            setKirimFor(null);
            setPilih([]);
            void muatAntrean(butir);
            setAntreanTerbuka(true);
            router.refresh();
          }}
        />
      )}

      {/* ------------------- Loloskan ke Psikotes (keputusan 9g)
          Satu jendela untuk tombol baris dan aksi massal. Daftar namanya disebut;
          yang tidak memenuhi syarat ditandai "dilewati" beserta sebabnya, dan
          server memeriksanya ulang dengan aturan yang sama. */}
      {tanyaPindah && (() => {
        const daftar = tanyaPindah
          .map((id) => items.find((i) => i.id === id))
          .filter((i): i is LamaranItem => Boolean(i));
        const jalan = daftar.filter((i) => i.pindahPsikotes.boleh);
        const keMana = gabungTujuan(jalan.map(tujuanLanjut), 'Psikotes');
        const loloskan = kataPindah(keMana) === 'Loloskan ke';
        return (
          <Penegasan
            // Pola 2: judul tanpa angka; nama/jumlah di baris kecil.
            judul={daftar.length === 1 ? `${labelPindah(daftar[0])}?` : `${kataPindah(keMana)} ${keMana}?`}
            keterangan={
              daftar.length === 1
                ? (daftar[0].applicantName ?? daftar[0].applicantEmail)
                : `${jalan.length} dari ${daftar.length} kandidat bisa ${loloskan ? 'diloloskan' : 'dipindahkan'}`
            }
            labelLanjut={`Ya, ${loloskan ? 'loloskan' : 'pindahkan'}${daftar.length === 1 ? '' : ` ${jalan.length}`}`}
            varian="utama"
            lanjutMati={jalan.length === 0}
            onBatal={() => setTanyaPindah(null)}
            onLanjut={() => {
              setTanyaPindah(null);
              void massal(
                daftar.map((i) => i.id),
                { action: 'PINDAH_PSIKOTES' },
                (n) =>
                  `${n} kandidat ${loloskan ? 'diloloskan' : 'dipindahkan'} ke ${keMana}. Belum ada yang dikirim. Kirim dari tab tujuannya.`,
              );
            }}
          >
            <PeringatanDuaHrd
              lamaranIds={daftar.map((i) => i.id)}
              jendela="PINDAH"
              namaKandidat={new Map(daftar.map((i) => [i.id, i.applicantName ?? i.applicantEmail]))}
            />
            <DaftarNamaMassal
              baris={daftar.map((i) => ({
                id: i.id,
                nama: i.applicantName ?? i.applicantEmail,
                sebab: i.pindahPsikotes.boleh ? null : i.pindahPsikotes.sebab,
                tujuan: i.pindahPsikotes.boleh ? tujuanLanjut(i) : null,
              }))}
            />
            <p className="m-0 text-meta text-tinta-redup">
              Hanya memindahkan, tanpa mengirim pesan. Prescreening lewat WhatsApp: jawabannya tidak
              dicatat di aplikasi, yang tercatat hanya keputusan ini.
            </p>
          </Penegasan>
        );
      })()}

      {/* Pindahkan ke Interview / Cadangkan atas hasil tes, MASSAL (9g, Tahap 3 rencana
          9i). Route yang sama dengan Tinjau hasil (sesi DECIDE). Yang tidak memenuhi
          syarat — sedang mengerjakan, belum menyelesaikan satu tes pun — ditandai
          "dilewati" beserta sebabnya; server memeriksanya ulang. */}
      {tanyaKeputusanTes && (() => {
        const daftar = tanyaKeputusanTes.ids
          .map((id) => items.find((i) => i.id === id))
          .filter((i): i is LamaranItem => Boolean(i));
        const pindah = tanyaKeputusanTes.jenis === 'INTERVIEW';
        const sebab = (i: LamaranItem) => {
          const b = pindah ? i.keputusanTes.pindah : i.keputusanTes.cadangkan;
          return b.boleh ? (i.testSessionId ? null : 'Belum punya sesi tes.') : b.sebab;
        };
        const tujuan = tujuanLolosTes;
        const jalan = daftar.filter((i) => sebab(i) === null);
        const lewat = daftar.filter((i) => sebab(i) !== null).map((i) => `${i.applicantName ?? i.applicantEmail}: ${sebab(i)}`);
        const keMana = gabungTujuan(jalan.map(tujuan), 'Interview');
        return (
          <Penegasan
            judul={
              // T027: tanpa kandidat yang memenuhi, judulnya tidak bertanya "… 0 kandidat?".
              jalan.length === 0
                ? pindah
                  ? 'Tidak ada kandidat yang bisa dipindahkan.'
                  : 'Tidak ada kandidat yang bisa dicadangkan.'
                : pindah
                  ? `Pindahkan ke ${keMana}?`
                  : 'Cadangkan kandidat?'
            }
            keterangan={`${jalan.length} dari ${daftar.length} kandidat`}
            labelLanjut={pindah ? `Ya, pindahkan ${jalan.length}` : `Ya, cadangkan ${jalan.length}`}
            varian={pindah ? 'utama' : 'cadangan'}
            lanjutMati={jalan.length === 0}
            onBatal={() => setTanyaKeputusanTes(null)}
            onLanjut={() => {
              setTanyaKeputusanTes(null);
              const sesiDari = new Map(jalan.map((i) => [i.id, i.testSessionId!]));
              void massal(
                jalan.map((i) => i.id),
                { action: 'DECIDE', decision: pindah ? 'INTERVIEW' : 'RESERVE' },
                (n) =>
                  pindah
                    ? `${n} kandidat dipindahkan ke ${keMana}. Belum ada yang dikirim. Kirim dari tab tujuannya.`
                    : `${n} kandidat dicadangkan. Belum ada yang dikirim.`,
                (id) => `/api/hrd/sessions/${sesiDari.get(id)}`,
                lewat,
              );
            }}
          >
            <PeringatanDuaHrd
              lamaranIds={daftar.map((i) => i.id)}
              jendela="PINDAH"
              namaKandidat={new Map(daftar.map((i) => [i.id, i.applicantName ?? i.applicantEmail]))}
            />
            <DaftarNamaMassal
              baris={daftar.map((i) => ({
                id: i.id,
                nama: i.applicantName ?? i.applicantEmail,
                sebab: sebab(i),
                tujuan: sebab(i) === null ? (pindah ? tujuan(i) : 'Cadangan') : null,
              }))}
            />
            <p className="m-0 text-meta text-tinta-redup">
              {pindah && jalan.length > 0 && jalan.every((i) => i.alurGabung)
                ? // Alur gabung (9i butir 22): psikotes & tes teknis diputuskan bersama.
                  'Kandidat lolos psikotes dan tes teknis, lalu pindah ke tab Interview. Tidak ada pesan yang dikirim.'
                : 'Keputusan atas hasil tesnya. Tidak ada pesan yang dikirim.'}
            </p>
          </Penegasan>
        );
      })()}
      {/* Pindahkan ke Offering, MASSAL (9j butir 3 & 9; jawaban benturan 9) — =
          hasil interview "Lolos", lewat route sesi. Yang jadwalnya belum dimulai,
          belum dijadwalkan, atau bertanda tidak hadir DILEWATI beserta sebabnya
          (`bolehPindahOffering()`, aturan yang sama dengan server). */}
      {tanyaOffering && (() => {
        const daftar = tanyaOffering
          .map((id) => items.find((i) => i.id === id))
          .filter((i): i is LamaranItem => Boolean(i));
        const sebab = (i: LamaranItem) => {
          if (!i.testSessionId || !i.interview) return 'Belum dijadwalkan.';
          const b = i.interview.pindahOffering;
          return b.boleh ? null : b.sebab;
        };
        const jalan = daftar.filter((i) => sebab(i) === null);
        const lewat = daftar.filter((i) => sebab(i) !== null).map((i) => `${i.applicantName ?? i.applicantEmail}: ${sebab(i)}`);
        return (
          <Penegasan
            judul="Pindahkan ke Offering?"
            keterangan={`${jalan.length} dari ${daftar.length} kandidat`}
            labelLanjut={`Ya, pindahkan ${jalan.length}`}
            varian="utama"
            lanjutMati={jalan.length === 0}
            onBatal={() => setTanyaOffering(null)}
            onLanjut={() => {
              setTanyaOffering(null);
              const sesiDari = new Map(jalan.map((i) => [i.id, i.testSessionId!]));
              void massal(
                jalan.map((i) => i.id),
                { action: 'PINDAH_OFFERING' },
                (n) => `${n} kandidat dipindahkan ke Offering. Tidak ada pesan yang dikirim.`,
                (id) => `/api/hrd/sessions/${sesiDari.get(id)}`,
                lewat,
              );
            }}
          >
            <PeringatanDuaHrd
              lamaranIds={daftar.map((i) => i.id)}
              jendela="PINDAH"
              namaKandidat={new Map(daftar.map((i) => [i.id, i.applicantName ?? i.applicantEmail]))}
            />
            <DaftarNamaMassal
              baris={daftar.map((i) => ({
                id: i.id,
                nama: i.applicantName ?? i.applicantEmail,
                sebab: sebab(i),
                tujuan: sebab(i) === null ? 'Offering' : null,
              }))}
            />
            <p className="m-0 text-meta text-tinta-redup">
              Dicatat sebagai lolos interview, lalu pindah ke tab Offering. Penilaian penilai yang
              belum masuk tidak ditunggu. Tidak ada pesan yang dikirim.
            </p>
            {/* #1 (review lanjutan 2 Des 2026): formulir yang belum diisi disebut, tidak memblokir. */}
            {(() => {
              const belum = jalan.filter((i) => i.screening?.status === 'MENUNGGU');
              if (belum.length === 0) return null;
              const nama = (i: LamaranItem) => i.applicantName ?? i.applicantEmail;
              const diAntrean = belum.filter((i) => i.formulirDiAntreanWa);
              return (
                <KotakPeringatan>
                <p className="m-0">
                  Formulir data diri (interview) belum diisi kandidat: {belum.map(nama).join(', ')}.
                  {diAntrean.length > 0
                    ? diAntrean.length === belum.length
                      ? ' Link formulir masih di antrean WA.'
                      : ` Link formulir masih di antrean WA: ${diAntrean.map(nama).join(', ')}.`
                    : ''}
                </p>
                </KotakPeringatan>
              );
            })()}
          </Penegasan>
        );
      })()}


      {/*
        URUTAN DI SINI = URUTAN TUMPUKAN (22 Oktober 2026, temuan uji F1/F2).
        `Modal` tidak memakai portal: setiap jendela `fixed z-50` tergambar di
        tempat JSX-nya, jadi yang ditulis BELAKANGAN berada di atas — dan pengaman
        Esc di `Modal` membaca urutan DOM yang sama ("dialog terakhir = paling
        atas"). Pop-up yang bisa membuka jendela kedua (Tinjau jawaban, Tinjau
        hasil → Tidak lolos) WAJIB ditulis SEBELUM jendela itu — kalau sesudahnya,
        jendela Tidak lolos tergambar di bawahnya dan tombolnya tidak bisa diklik.
      */}
      {/* ------------------- Jendela Tidak lolos (pilihan kabar) */}
      {keluarFor && (
        <JendelaTidakLolos
          cekNama={cekNamaUntuk(keluarFor.ids)}
          ubahData={ubahDataDariKirim}
          kandidat={keluarFor.ids
            .map((id) => items.find((i) => i.id === id))
            .filter((i): i is LamaranItem => Boolean(i))
            .map((i) => {
              // Dibuka dari Tinjau hasil: aturan segar jendela itu (A5) menang
              // atas baris yang mungkin belum ikut tersegarkan.
              const tl = hasilKeputusan && hasilFor && i.testSessionId === hasilFor ? hasilKeputusan.tidakLolos : i.tidakLolos;
              return {
                id: i.id,
                nama: i.applicantName ?? i.applicantEmail,
                email: i.applicantEmail,
                // Jalurnya dihitung server per baris (`pilihTidakLolos()`) dan
                // diperiksa ulang saat dikirim. Yang tidak boleh sudah disaring
                // pemanggil; `ABAIKAN` di sini cuma pengisi tipe.
                aksi: tl.boleh ? tl.jalur : ('ABAIKAN' as const),
              };
            })}
          tahap={keluarFor.tahap}
          alasanAwal={keluarFor.alasanAwal}
          // Inbox: posisi WAJIB per kandidat (26 Oktober 2026) — pemilih dan
          // usulan subjek yang sama dengan "Pindahkan ke Lolos CV".
          pemetaan={
            keluarFor.tahap === 'BELUM_SCREENING'
              ? {
                  kandidat: keluarFor.ids
                    .map((id) => items.find((i) => i.id === id))
                    .filter((i): i is LamaranItem => Boolean(i))
                    .map((i) => kandidatPemetaan(i)),
                  lowongan: opsiLowongan(
                    lowonganTerurut,
                    keluarFor.ids.map((id) => items.find((i) => i.id === id)?.positionId),
                  ).map((l) => ({ id: l.id, sebutan: sebutanLowongan(l), isActive: l.isActive })),
                }
              : undefined
          }
          penolakanMenyala={penolakanMenyala}
          tutup={() => setKeluarFor(null)}
          dilewati={keluarFor.dilewati}
          selesai={(kabar, gagal, dilewatiKeluar = []) => {
            const lewatAwal = keluarFor.dilewati ?? [];
            setKeluarFor(null);
            // Kalau dibuka dari jendela tinjauan, jendela itu ikut ditutup —
            // keputusannya sudah diambil di sini.
            setTinjauFor(null);
            setHasilFor(null);
            setPilih([]);
            setNotice(kabar);
            setError(gagal.length > 0 ? `${gagal.length} gagal: ${gagal.join(' · ')}` : null);
            const semuaLewat = [...lewatAwal, ...dilewatiKeluar];
            setDilewati(semuaLewat.length > 0 ? `${semuaLewat.length} dilewati: ${semuaLewat.join(' · ')}` : null);
            router.refresh();
          }}
          onAntrean={(butir) => {
            void muatAntrean(butir);
            setAntreanTerbuka(true);
          }}
        />
      )}

      {/* ------------------- Jendela Cadangan (tahap mana pun) */}
      {cadanganFor && (
        <JendelaCadangan
          kandidat={{ id: cadanganFor.id, nama: cadanganFor.applicantName ?? cadanganFor.applicantEmail }}
          tahap={cadanganFor.tab}
          tutup={() => setCadanganFor(null)}
          selesai={(kabar) => {
            setCadanganFor(null);
            setNotice(kabar);
            router.refresh();
          }}
        />
      )}

      {/* ------------------- Jendela Mengundurkan diri */}
      {mundurFor && (
        <JendelaMundur
          kandidat={{ id: mundurFor.id, nama: mundurFor.applicantName ?? mundurFor.applicantEmail }}
          tahap={mundurFor.tab}
          tutup={() => setMundurFor(null)}
          selesai={(kabar) => {
            setMundurFor(null);
            setNotice(kabar);
            router.refresh();
          }}
        />
      )}

      {/* ------------------- Kandidat menolak tawaran (T065) */}
      {tolakTawaranFor?.testSessionId && (
        <JendelaTolakTawaran
          kandidat={{
            sessionId: tolakTawaranFor.testSessionId,
            nama: tolakTawaranFor.applicantName ?? tolakTawaranFor.applicantEmail,
          }}
          tutup={() => setTolakTawaranFor(null)}
          selesai={(kabar) => {
            setTolakTawaranFor(null);
            setNotice(kabar);
            router.refresh();
          }}
        />
      )}

      {/* ------------------- Batalkan penolakan penawaran (A4) */}
      {batalTolakFor && (
        <JendelaBatalTolakTawaran
          kandidat={{ id: batalTolakFor.id, nama: batalTolakFor.applicantName ?? batalTolakFor.applicantEmail }}
          tutup={() => setBatalTolakFor(null)}
          selesai={(kabar) => {
            setBatalTolakFor(null);
            setNotice(kabar);
            router.refresh();
          }}
        />
      )}

      {/* ------------------- Antrean WhatsApp (bertahan walau ditutup) */}
      {antreanTab && antreanTerbuka && (
        <AntreanWa
          memuat={antreanMemuat}
          antrean={antreanTab}
          // T026: email pembeda nama kembar — dari baris yang termuat di halaman ini.
          emailButir={(id) => items.find((i) => i.id === id)?.applicantEmail ?? null}
          nomorSamaButir={(id) => items.find((i) => i.id === id)?.nomorSama ?? nomorSamaAntrean[id] ?? null}
          // Pembaru tetap untuk antrean UTUH — `AntreanWa` mengubah butir per
          // kunci, jadi butir tab lain tidak tersentuh.
          ubah={setAntrean}
          tutup={() => {
            setAntreanTerbuka(false);
            // Butir tab ini yang seluruhnya sudah dibuka atau dilewati tidak perlu
            // dibawa terus; butir tab lain tetap.
            if (antreanTab.butir.every((b) => !b.kirimanId || b.dibukaPada || b.alasan)) {
              setAntrean((a) => {
                const sisa = (a?.butir ?? []).filter((b) => !diTabIni(b));
                return sisa.length > 0 ? { judul: 'Antrean WhatsApp', butir: sisa } : null;
              });
            }
          }}
          // Prescreening WhatsApp dan penolakan tidak punya jalur email dari sini
          // (keputusan HRD 4.3) — `AntreanWa` hanya menawarkannya untuk
          // prescreening aplikasi & link psikotes.
          kirimLewatEmail={(b) => {
            if (b.jenis !== 'PRESCREENING' && b.jenis !== 'PSIKOTES') return;
            setAntreanTerbuka(false);
            // Butir link BARU (sesudah Ganti link / Buat link baru) dikirim lewat jalur link
            // baru — jalur biasa menolaknya karena link psikotesnya sudah ada.
            const it = items.find((i) => i.id === b.lamaranId);
            if (it && it.keadaan === 'LINK_BARU_BELUM_DIKIRIM') {
              setKirimFor(kirimLinkBaru(it));
              return;
            }
            setKirimFor({ jenis: b.jenis, ids: [b.lamaranId] });
          }}
          // Tabel di belakang jendela ikut berubah setelah setiap butir dibuka.
          onDibuka={() => router.refresh()}
        />
      )}

      {/* ------------------------------------------------ Link tes (M-04) */}
      {linkTesFor && linkTesFor.it.testSessionId && (() => {
        const it = linkTesFor.it;
        return (
          <JendelaLinkTes
            sesiId={it.testSessionId!}
            nama={it.applicantName ?? it.applicantEmail}
            sub={posisiDari(it) ?? '—'}
            tahap={tabLamaranLabel[it.tab].text}
            keadaan={it.lencana ? LABEL_LENCANA[it.lencana] : 'Menunggu kandidat'}
            ringkas={
              [
                it.tesTotal > 0 ? `${it.tesSelesai} dari ${it.tesTotal} tes selesai` : null,
                it.linkDikirimPada ? `dikirim ${tanggalJamWib(it.linkDikirimPada)} WIB` : null,
              ]
                .filter(Boolean)
                .join(' · ') || null
            }
            bolehPerpanjang={linkTesFor.perpanjang}
            kirimUlang={
              linkTesFor.kirimUlang
                ? () => {
                    setLinkTesFor(null);
                    tanyaKirimUlang(it);
                  }
                : null
            }
            kirimUlangWa={
              linkTesFor.kirimUlang
                ? () => {
                    // Link yang SAMA lewat antrean WhatsApp. Kandidat yang tinggal tes
                    // teknis menerima bunyi undangan tes teknis — sama dengan Email.
                    const nama = it.applicantName ?? it.applicantEmail;
                    setLinkTesFor(null);
                    setKirimFor(
                      it.tinggalTesTeknis
                        ? { jenis: 'UJIAN', ids: [it.id], tesTeknis: { nama }, sama: true }
                        : { jenis: 'PSIKOTES', ids: [it.id], ulang: { nama }, sama: true },
                    );
                  }
                : null
            }
            tutup={(kabar) => {
              setLinkTesFor(null);
              if (kabar) {
                setNotice(kabar);
                router.refresh();
              }
            }}
          />
        );
      })()}
      {/* ------------------------------------------------ Perpanjang link (9h) */}
      {perpanjangFor && (
        <JendelaPerpanjang
          sasaran={perpanjangFor.sasaran}
          nama={perpanjangFor.nama}
          tenggatLama={perpanjangFor.tenggatLama}
          tutup={() => setPerpanjangFor(null)}
          selesai={(kabar) => {
            setPerpanjangFor(null);
            setNotice(kabar);
            router.refresh();
          }}
        />
      )}
      {/* ------------------------------------------ Siapkan penawaran (UX5) */}
      {penawaranFor?.testSessionId && (
        <JendelaPenawaran
          sessionId={penawaranFor.testSessionId}
          nama={penawaranFor.applicantName ?? penawaranFor.applicantEmail}
          posisi={posisiDari(penawaranFor)}
          awal={
            penawaranFor.sesudahTes?.offerStatus
              ? {
                  status: penawaranFor.sesudahTes.offerStatus,
                  posisi: penawaranFor.sesudahTes.offerPosition,
                  gaji: penawaranFor.sesudahTes.offerSalary,
                  catatan: penawaranFor.sesudahTes.offerNote,
                }
              : null
          }
          tutup={() => setPenawaranFor(null)}
          selesai={(kabar) => {
            setPenawaranFor(null);
            setNotice(kabar);
            router.refresh();
          }}
        />
      )}
      {/* Jendela "Jadwalkan interview" (tanpa psikotes) DIGABUNG ke "Atur jadwal
          & kirim" di atas (26 Oktober 2026). */}

      {/* Jendela "Kirim WA undangan interview" DIBUANG (9j Tahap 10): WhatsApp
          undangan interview lewat antrean server (keputusan 5 November 2026). */}

      {/* --------------------------------------- Jendela "Lihat link tes" */}
      {linkLamaran && (
        <Modal lebar="kecil"
          tutup={() => setLinkFor(null)}
          label="Salin link"
          // Pola 2: nama + lowongan di baris kecil, bukan di judul.
          judul={linkJenis === 'tes' ? 'Link tes' : 'Link prescreening'}
          keterangan={[linkLamaran.applicantName ?? linkLamaran.applicantEmail, posisiDari(linkLamaran)].filter(Boolean).join(' · ')}
        >
          <div>
            {/**
             * Dikatakan terang-terangan bahwa ini link LAMA.
             *
             * Tanpa kalimat ini, jendela yang memunculkan link akan dikira
             * menerbitkan yang baru — dan yang mengira begitu akan mengirim
             * ulang ke kandidat sambil menyangka tautan sebelumnya sudah mati.
             */}
            <p className="text-isi text-jendela-isi">
              Ini <strong className="text-jendela-teks">link yang sama</strong> dengan yang sudah
              dikirim, bukan link baru. Tidak ada link yang dimatikan.
            </p>

            {linkError && (
              <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-meta text-amber-900">
                {linkError}
              </p>
            )}

            {!linkError && !linkIsi && <p className="mt-4 text-meta text-jendela-abu">Memuat…</p>}

            {linkIsi && (
              <>
                <p className="mt-3 break-all rounded-lg bg-jendela-latar p-3 font-mono text-meta text-jendela-isi">
                  {linkIsi}
                </p>
                {linkTenggat &&
                  (new Date(linkTenggat).getTime() <= Date.now() ? (
                    <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-meta text-amber-900">
                      Link ini <strong>sudah kedaluwarsa</strong> sejak{' '}
                      {new Date(linkTenggat).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })}{' '}
                      WIB, jadi kandidat tidak bisa membukanya. Perpanjang lewat menu ⋯ → Perpanjang link.
                    </p>
                  ) : (
                    <p className="mt-3 text-meta text-jendela-abu">
                      Berlaku sampai{' '}
                      {new Date(linkTenggat).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' })}{' '}
                      WIB. Tenggatnya tidak berubah.
                    </p>
                  ))}
                <KakiModal
                  diDalamIsi
                  keterangan="Pembukaan link ini tercatat beserta nama Anda."
                >
                  <button
                    onClick={() => setLinkFor(null)}
                    className={tombolJendela('sekunder')}
                  >
                    Tutup
                  </button>
                  <button
                    onClick={() => {
                      void navigator.clipboard
                        .writeText(linkIsi)
                        .then(() => setLinkTersalin(true));
                    }}
                    className={tombolJendela('utama')}
                  >
                    {linkTersalin ? 'Tersalin' : 'Salin link'}
                  </button>
                </KakiModal>
                {/* Pembukaannya tercatat, dan itu DIKATAKAN. Catatan yang
                    diam-diam terasa seperti pengawasan; catatan yang disebutkan
                    terbaca sebagai apa adanya — jejak supaya pertanyaan "siapa
                    yang pernah membukanya" bisa dijawab nanti. */}
              </>
            )}
          </div>
        </Modal>
      )}

      {/**
       * Jendela kirim HASIL ke user, massal — dari tab Psikotes.
       *
       * Isinya dibaca saat jendelanya dibuka, bukan ikut dimuat bersama daftar
       * lamaran: sebagian besar pembukaan tab Psikotes tidak berujung pada
       * pengiriman, dan keadaan tautan tiap user untuk tiap kandidat adalah
       * keterangan yang hanya dibutuhkan orang yang benar-benar mengirim.
       */}
      {hasilMassalFor && (
        <KirimHasilMassal
          sessionIds={hasilMassalFor}
          tutup={() => {
            setHasilMassalFor(null);
            setPilih([]);
            router.refresh();
          }}
          selesai={(kabar) => setNotice(kabar)}
        />
      )}

      {/* Jendela "Kirim form screening lewat email", massal. */}
      {/**
       * Jendela kirim TAUTAN UJIAN massal, dari tab Tes teknis.
       *
       * Lewat email saja, dan peringatannya ditulis terang-terangan — bukan
       * disembunyikan supaya pilihannya kelihatan tidak ada. Yang membaca layar
       * ini baru saja memakai tombol WhatsApp per orang di tab yang sama, jadi
       * pertanyaan "kenapa di sini tidak ada" pasti muncul.
       */}
      {ujianMassalFor && (
        // Pola jendela kerja (putaran 3): 900px, bagian bernomor, "Yang akan
        // terjadi", satu tombol berlabel akibatnya. Isinya & jalurnya tetap.
        <JendelaKerja
          tutup={() => setUjianMassalFor(null)}
          judul="Kirim link ujian"
          sub={`${ujianMassalFor.length} kandidat · lewat email`}
          kaki={
            <>
              <SebabMati>{massalBusy !== null ? 'Pengiriman lain masih berjalan.' : null}</SebabMati>
              <button onClick={() => setUjianMassalFor(null)} className={tombolJendela('sekunder')}>
                Batal
              </button>
              <button
                disabled={massalBusy !== null}
                onClick={() => {
                  const ids = ujianMassalFor;
                  setTanyaKirim({
                    judul: 'Kirim link ujian tulis?',
                    jenisSurat: 'link ujian tulis',
                    penerima: items.filter((i) => ids.includes(i.id)).map(penerimaDari),
                    labelLanjut: 'Ya, terbitkan dan kirim',
                    catatan: (
                      <>
                        Linknya <strong>baru diterbitkan sekarang</strong> dan berlaku{' '}
                        {ujianMassalHari} hari. Dikirim satu per satu; yang gagal disebut namanya.
                      </>
                    ),
                    jalankan: () => {
                      setUjianMassalFor(null);
                      void kirimFormMassal(ids, ujianMassalHari, 'UJIAN');
                    },
                  });
                }}
                className={tombolJendela('utama')}
              >
                Kirim link ujian
              </button>
            </>
          }
        >
          <div className={KELAS_ISI_BERBAGIAN}>
            <Bagian nomor={1} judul="Masa berlaku" inti="Ujian bisa dikerjakan berapa hari sejak linknya terbit.">
              <label className="flex items-center gap-2 text-isi">
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={ujianMassalHari}
                  onChange={(e) => setUjianMassalHari(Number(e.target.value))}
                  className={`${KELAS_ISIAN_JENDELA} w-28`}
                  aria-label="Masa berlaku link ujian, dalam hari"
                />
                hari
              </label>
            </Bagian>
            <PeringatanMassalWa />
            <YangAkanTerjadi>
              <li>Tiap kandidat menerima email berisi link ujian tulis lowongannya masing-masing.</li>
              <li>Yang lowongannya belum punya ujian gagal dan disebut namanya.</li>
              <li>Sebelum berangkat, daftar penerimanya ditampilkan sekali lagi.</li>
            </YangAkanTerjadi>
          </div>
        </JendelaKerja>
      )}

      {/**
       * Jendela kirim UNDANGAN INTERVIEW massal, dari tab Interview.
       *
       * Jadwalnya TIDAK disentuh di sini — yang dikirim jadwal yang sudah
       * tersimpan. Itulah alurnya: jadwalkan semua orang dulu satu per satu
       * (jamnya memang berbeda-beda), lalu kirim sekaligus.
       */}
      {undanganMassalFor && (
        <JendelaKerja
          tutup={() => setUndanganMassalFor(null)}
          judul="Kirim undangan interview"
          sub={`${undanganMassalFor.length} kandidat · lewat email`}
          kaki={
            <>
              <SebabMati>{massalBusy !== null ? 'Pengiriman lain masih berjalan.' : null}</SebabMati>
              <button onClick={() => setUndanganMassalFor(null)} className={tombolJendela('sekunder')}>
                Batal
              </button>
              <button
                disabled={massalBusy !== null}
                onClick={() => {
                  const ids = undanganMassalFor;
                  setTanyaKirim({
                    judul: 'Kirim undangan interview?',
                    jenisSurat: 'undangan interview beserta link form kandidat',
                    penerima: items.filter((i) => ids.includes(i.id)).map(penerimaDari),
                    labelLanjut: 'Ya, kirim semua',
                    catatan: (
                      <>
                        Link baru berlaku {undanganMassalHari} hari. Yang sudah punya link menerima link
                        yang sama (diperpanjang kalau sudah kedaluwarsa). Yang sudah mengisi tidak
                        dikirimi lagi.
                      </>
                    ),
                    jalankan: () => {
                      setUndanganMassalFor(null);
                      void kirimUndanganMassal(ids, undanganMassalHari);
                    },
                  });
                }}
                className={tombolJendela('utama')}
              >
                Kirim undangan
              </button>
            </>
          }
        >
          <div className={KELAS_ISI_BERBAGIAN}>
            <Bagian nomor={1} judul="Masa berlaku formulir" inti="Formulir data diri bisa diisi berapa hari.">
              <label className="flex items-center gap-2 text-isi">
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={undanganMassalHari}
                  onChange={(e) => setUndanganMassalHari(Number(e.target.value))}
                  className={`${KELAS_ISIAN_JENDELA} w-28`}
                  aria-label="Masa berlaku formulir data diri, dalam hari"
                />
                hari
              </label>
            </Bagian>
            <PeringatanMassalWa />
            <YangAkanTerjadi>
              <li>Tiap kandidat menerima email undangan dengan jadwal yang sudah tersimpan, beserta link formulir data diri.</li>
              {/* Alasannya perlu disebut supaya tidak dikira tombolnya rusak:
                  mengirim ulang lewat jalur ini TIDAK menaikkan nomor revisi
                  kalender, jadi yang jadwalnya tidak berubah tidak menerima surat
                  berjudul "Perubahan Jadwal". */}
              <li>Yang undangannya sudah pernah terkirim menerimanya lagi sebagai perubahan jadwal.</li>
              <li>Kandidat yang belum dijadwalkan gagal dan disebut namanya.</li>
            </YangAkanTerjadi>
          </div>
        </JendelaKerja>
      )}

      {/**
       * SATU jendela penegasan untuk seluruh halaman ini.
       *
       * Digambar paling akhir supaya ia berada di atas jendela lain yang sedang
       * terbuka — sebagian tombol yang mengirim surat memang duduk di dalam
       * jendela (Kirim link tes, tindakan massal).
       */}
      {tanyaKirim && (
        <KonfirmasiKirim
          judul={tanyaKirim.judul}
          jenisSurat={tanyaKirim.jenisSurat}
          penerima={tanyaKirim.penerima}
          catatan={tanyaKirim.catatan}
          labelLanjut={tanyaKirim.labelLanjut}
          sedang={busy !== null || massalBusy !== null}
          onBatal={() => setTanyaKirim(null)}
          onLanjut={() => {
            const aksi = tanyaKirim.jalankan;
            setTanyaKirim(null);
            aksi();
          }}
        />
      )}
    
    </>
  );
}
