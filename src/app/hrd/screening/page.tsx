import { requireHrd } from '@/lib/guards';
import { prisma } from '@/lib/prisma';
import { detikPengerjaanTes, menitPengerjaan } from '@/lib/lama-tes';
import { KODE_CONTOH } from '@/lib/simulasi-soal';
import {
  daftarForm,
  daftarJenisForm,
  daftarNaskah,
  kunciKeluarga,
} from '@/lib/screening-store';
import { ISIAN_BAKU, type JenisFormPilihan, type PeranForm } from '@/lib/screening';
import { PageHeader } from '../_ui/StatTile';
import { Peringatan, Rincian } from '../_ui/Rincian';
import PustakaScreening from './PustakaScreening';
import { daftarTemplateWa, type TemplateWaTampil } from '@/lib/template-wa-store';
import type { KeluargaNaskah, VersiNaskah } from './NaskahManager';
import type { KeluargaForm, VersiForm } from './FormManager';
import type { BarisPemetaan, PilihanDokumen, PilihanTest } from './PemetaanManager';

export const dynamic = 'force-dynamic';

/**
 * Pustaka naskah perjanjian & form screening.
 *
 * Halaman ini ada karena HRD mengoperasikan aplikasi ini sepenuhnya lewat layar.
 * Menaruh naskah perjanjian sebagai berkas data yang masuk lewat importer —
 * seperti angka psikometri — berarti setiap perubahan satu kalimat menuntut
 * seseorang membuka terminal. Yang akan terjadi bukan naskah yang selalu
 * mutakhir, melainkan naskah yang tidak pernah diperbarui.
 *
 * Sejak 22 Agustus 2026 isinya PUSTAKA, bukan satu form tunggal: HRD menyusun
 * beberapa naskah dan beberapa form, lalu memilih kombinasinya per lowongan.
 * Yang menentukan isi tautan satu kandidat adalah lowongan yang dilamarnya,
 * bukan "form yang sedang aktif".
 *
 * Sejak 26 Agustus 2026 pemilihan kombinasi itu ada DI SINI (tab "Pemetaan
 * lowongan"), bukan lagi di `/hrd/lowongan`. Yang dikerjakan di sana adalah
 * mendaftar lowongannya; yang dikerjakan di sini memilih dari pustaka — dan
 * pustakanya ada di halaman ini.
 *
 * Yang TIDAK ada di sini: pengiriman. Tautannya dikirim dari halaman Progress
 * rekrutmen.
 */
export default async function ScreeningPage() {
  await requireHrd();

  const [naskah, form, jenisForm, posisi, definisiTest] = await Promise.all([
    daftarNaskah(),
    daftarForm(),
    daftarJenisForm(),
    // Seluruh lowongan, yang sudah ditutup sekalipun: pemetaannya tetap perlu
    // bisa dibaca setelah lowongannya tutup — pertanyaan "waktu itu dia
    // menerima form yang mana" datang justru sesudahnya.
    prisma.position.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: {
        id: true,
        name: true,
        isActive: true,
        jabatan: true,
        posisi: true,
        naskahId: true,
        modePrescreening: true,
        // Template prescreening WhatsApp lowongan ini (20 Oktober 2026, siang).
        templateKiriman: { where: { jenis: 'PRESCREENING_WA' }, select: { isi: true }, take: 1 },
        screeningForms: {
        orderBy: { sequence: 'asc' },
        select: { formId: true, form: { select: { peran: true } } },
      },
        tests: { orderBy: { sequence: 'asc' }, select: { testCode: true } },
      },
    }),
    // Yang dimatikan ikut ditampilkan supaya paket lama tetap terbaca utuh —
    // paket yang barisnya hilang dari layar terbaca seperti paket yang kosong.
    //
    // KECUALI bank soal CONTOH (`CFIT_CONTOH`, 15 September 2026, permintaan
    // HRD). Ia bukan tes yang dimatikan melainkan tes yang tidak pernah boleh
    // dikirim ke kandidat — tanpa kunci jawaban, khusus halaman Simulasi. Namanya
    // sengaja SAMA dengan CFIT asli, jadi kartunya terbaca sebagai CFIT kedua
    // yang "sedang dimatikan". `simpanPaketLowongan()` ikut menolaknya.
    prisma.testDefinition.findMany({
      where: { code: { notIn: KODE_CONTOH } },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      select: {
        code: true,
        name: true,
        isActive: true,
        durationSeconds: true,
        scoringMethod: true,
        config: true,
      },
    }),
  ]);

  // Dua angka yang dipakai peringatan di bawah. Dihitung dari baris yang sudah
  // dimuat, bukan lewat kueri hitung tersendiri — dua sumber untuk satu angka
  // pasti berselisih suatu hari, dan yang membacanya tidak punya cara tahu mana
  // yang benar.
  const lowonganAktif = posisi.filter((p) => p.isActive);
  const lowonganTotal = lowonganAktif.length;
  // Naskah yang DIPILIH tapi belum punya versi terbit. Bukan lagi "belum
  // memilih naskah" (28 Agustus 2026) — tanpa naskah adalah keadaan yang sah,
  // dan peringatan yang muncul pada keadaan yang disengaja berhenti dibaca.
  const naskahBerlaku = new Set(
    naskah.filter((n) => n.isActive && n.publishedAt !== null).map(kunciKeluarga),
  );
  const lowonganNaskahBelumTerbit = lowonganAktif.filter(
    (p) => p.naskahId !== null && !naskahBerlaku.has(p.naskahId),
  ).length;
  // Daftar pilihan jenjang & posisi di form kandidat berasal dari rincian
  // lowongan. Kalau belum ada satu pun yang dirinci, tautan tetap terbit tapi
  // kandidat menemukan dua kotak pilihan yang kosong — dan itu tidak
  // memunculkan error apa pun.
  const lowonganSiap = lowonganAktif.filter((p) => p.jabatan && p.posisi).length;

  const barisPemetaan: BarisPemetaan[] = posisi.map((p) => ({
    id: p.id,
    nama: p.name,
    aktif: p.isActive,
    jabatan: p.jabatan,
    posisi: p.posisi,
    naskahId: p.naskahId,
    // Dipisah menurut kolomnya sendiri, bukan dengan mencocokkan ke daftar
    // pilihan di layar: baris yang formnya sudah diarsipkan tidak ada di daftar
    // pilihan mana pun, dan kalau dipisah lewat daftar itu ia jatuh ke kotak
    // yang salah tanpa ada yang menyebutkannya.
    formIds: p.screeningForms.filter((f) => f.form.peran === 'FORM').map((f) => f.formId),
    ujianIds: p.screeningForms.filter((f) => f.form.peran === 'UJIAN').map((f) => f.formId),
    prescreeningIds: p.screeningForms
      .filter((f) => f.form.peran === 'PRESCREENING')
      .map((f) => f.formId),
    testCodes: p.tests.map((t) => t.testCode),
    modePrescreening: p.modePrescreening,
    templatePrescreeningWa: p.templateKiriman[0]?.isi ?? null,
  }));

  const pilihanTest: PilihanTest[] = definisiTest.map((t) => ({
    kode: t.code,
    nama: t.name,
    aktif: t.isActive,
    // Lama PENGERJAAN, bukan batas luar server — Kraepelin 8 menit, bukan 11;
    // CFIT 12,5 menit, bukan 45. Lihat `src/lib/lama-tes.ts`.
    menit: menitPengerjaan(detikPengerjaanTes(t)),
  }));

  const pilihanJenis: JenisFormPilihan[] = jenisForm.map((j) => ({
    id: j.id,
    nama: j.nama,
    keterangan: j.keterangan,
    bawaan: j.bawaan,
  }));

  /**
   * Baris dikelompokkan per keluarga, versi terbaru di ATAS.
   *
   * Judul keluarga diambil dari versi aktif kalau ada, kalau tidak dari yang
   * paling baru: judul akarnya sendiri bisa sudah diperbaiki ejaannya di versi
   * berikutnya, dan yang harus dibaca HRD adalah judul yang berlaku sekarang.
   */
  const keluargaNaskah: KeluargaNaskah[] = [];
  const petaNaskah = new Map<string, VersiNaskah[]>();
  const lowonganPer = new Map<string, number>();

  for (const n of naskah) {
    const kunci = kunciKeluarga(n);
    const daftar = petaNaskah.get(kunci) ?? [];
    daftar.push({
      id: n.id,
      versi: n.version,
      judul: n.judul,
      naskah: n.naskah,
      labelSetuju: n.labelSetuju,
      labelTolak: n.labelTolak,
      pesanSelesai: n.pesanSelesai,
      terbitPada: n.publishedAt?.toISOString() ?? null,
      dipakai: n.isActive,
      disusunOleh: n.createdBy?.name ?? null,
      diubahPada: n.updatedAt.toISOString(),
      persetujuan: n._count.submissions,
    });
    petaNaskah.set(kunci, daftar);
    // Hanya baris akar yang bisa ditunjuk lowongan, jadi angkanya cuma ada di sana.
    if (n.akarId === null) lowonganPer.set(kunci, n._count.lowongan);
  }

  for (const [akarId, versi] of petaNaskah) {
    const urut = [...versi].sort(urutVersi);
    const berlaku = urut.find((v) => v.dipakai) ?? urut[0];
    keluargaNaskah.push({
      akarId,
      judul: berlaku.judul,
      lowongan: lowonganPer.get(akarId) ?? 0,
      versi: urut,
    });
  }

  const petaForm = new Map<string, VersiForm[]>();
  const lowonganFormPer = new Map<string, number>();
  const jenisPer = new Map<string, { id: string; nama: string }>();
  const peranPer = new Map<string, PeranForm>();

  for (const f of form) {
    const kunci = kunciKeluarga(f);
    const daftar = petaForm.get(kunci) ?? [];
    daftar.push({
      id: f.id,
      versi: f.version,
      judul: f.judul,
      jenisId: f.jenisId,
      jenisNama: f.jenisRef?.nama ?? null,
      peran: f.peran,
      terbitPada: f.publishedAt?.toISOString() ?? null,
      dipakai: f.isActive,
      disusunOleh: f.createdBy?.name ?? null,
      diubahPada: f.updatedAt.toISOString(),
      terkirim: f._count.terkirim,
      pertanyaan: f.pertanyaan.map((p) => ({
        label: p.label,
        bentuk: p.bentuk,
        hint: p.hint,
        pilihan: p.pilihan,
        kunci: p.kunci,
        wajib: p.wajib,
      })),
    });
    petaForm.set(kunci, daftar);
    if (f.akarId === null) {
      lowonganFormPer.set(kunci, f._count.paketLowongan);
      if (f.jenisRef) jenisPer.set(kunci, { id: f.jenisId ?? '', nama: f.jenisRef.nama });
      peranPer.set(kunci, f.peran);
    }
  }

  const keluargaForm: KeluargaForm[] = [];
  for (const [akarId, versi] of petaForm) {
    const urut = [...versi].sort(urutVersi);
    const berlaku = urut.find((v) => v.dipakai) ?? urut[0];
    keluargaForm.push({
      akarId,
      judul: berlaku.judul,
      jenisId: jenisPer.get(akarId)?.id ?? berlaku.jenisId,
      jenisNama: jenisPer.get(akarId)?.nama ?? berlaku.jenisNama,
      // Dibaca dari baris AKAR, bukan dari versi yang kebetulan terpilih: itulah
      // yang menentukan tab mana yang menampilkannya, dan seluruh versi satu
      // keluarga selalu sama nilainya (`buatDrafForm()` menyalinnya).
      peran: peranPer.get(akarId) ?? berlaku.peran,
      lowongan: lowonganFormPer.get(akarId) ?? 0,
      versi: urut,
    });
  }

  // Satu pustaka, TIGA tab (prescreening ditambahkan 20 Oktober 2026). Yang
  // memisahkan halaman ini, bukan tiga kueri: kueri yang hampir sama akan
  // menyimpang begitu ada kolom baru yang lupa ditambahkan ke salah satunya.
  const keluargaUjian = keluargaForm.filter((k) => k.peran === 'UJIAN');
  const keluargaFormBiasa = keluargaForm.filter((k) => k.peran === 'FORM');
  const keluargaPrescreening = keluargaForm.filter((k) => k.peran === 'PRESCREENING');

  /**
   * Daftar pilihan untuk tab Pemetaan, diturunkan dari keluarga yang sudah
   * disusun di atas — bukan dari `pilihanPustaka()`.
   *
   * Dua kueri untuk satu daftar berarti tab Pemetaan bisa menawarkan naskah yang
   * tidak ada di tab sebelahnya, dan tidak ada layar yang bisa menerangkan
   * selisihnya. Yang belum terbit IKUT beserta penandanya: HRD sering menyiapkan
   * lowongan dan naskahnya berbarengan, dan menyembunyikan yang masih draf
   * berarti ia harus mengingat sendiri untuk kembali ke sini.
   */
  const asalVersi = (k: { versi: { versi: number | null; dipakai: boolean }[] }): number | null =>
    k.versi.find((v) => v.dipakai)?.versi ?? null;

  const pilihanNaskah: PilihanDokumen[] = keluargaNaskah.map((k) => ({
    akarId: k.akarId,
    judul: k.judul,
    versiAktif: asalVersi(k),
  }));

  const pilihanForm: PilihanDokumen[] = keluargaFormBiasa.map((k) => ({
    akarId: k.akarId,
    judul: k.judul,
    versiAktif: asalVersi(k),
  }));

  const pilihanUjian: PilihanDokumen[] = keluargaUjian.map((k) => ({
    akarId: k.akarId,
    judul: k.judul,
    versiAktif: asalVersi(k),
  }));

  const pilihanPrescreening: PilihanDokumen[] = keluargaPrescreening.map((k) => ({
    akarId: k.akarId,
    judul: k.judul,
    versiAktif: asalVersi(k),
  }));

  // Template WA (22 September 2026). Kegagalan membacanya — biasanya karena
  // migrasi `template_wa` belum dijalankan — TIDAK boleh mematikan halaman
  // naskah & form; tabnya saja yang menyebutkan keadaannya.
  let templateWa: TemplateWaTampil[] = [];
  let templateWaTersedia = true;
  try {
    templateWa = await daftarTemplateWa('UNDANGAN_INTERVIEW');
  } catch {
    templateWaTersedia = false;
  }

  return (
    <div>
      <PageHeader
        judul="Dokumen & Form"
        lencana="penyiapan"
        keterangan="Tulis SoW, prescreening, ujian, dan form data diri, lalu petakan semuanya beserta paket tes untuk tiap lowongan"
      />

      {/*
        Keterangan yang selalu benar ditutup; peringatan yang menuntut tindakan
        tetap terbaca. Yang tergeser oleh empat paragraf di sini adalah daftar
        naskahnya sendiri — hal yang sebenarnya dibuka orang di halaman ini.
      */}
      <Rincian judul="Cara kerja halaman ini" className="mt-4">
        <p>
          Satu lowongan memakai <strong>paling banyak satu SoW</strong>, boleh memakai{' '}
          <strong>beberapa prescreening</strong>, <strong>beberapa ujian tulis</strong>, dan{' '}
          <strong>beberapa form data diri</strong>, serta punya <strong>paket tesnya sendiri</strong>.
          Kandidat menerimanya dalam <strong>empat kiriman</strong> pada tahap yang berbeda: SoW +
          prescreening di Lolos CV, link psikotes, tes teknis, lalu form data diri bersama undangan
          interview. Pemilihannya di tab <strong>Pemetaan lowongan</strong>.
        </p>
        <p>
          Lowongannya sendiri — namanya, jenjang, posisi, masa buka, jumlah yang dicari — diatur di
          halaman <strong>Lowongan</strong>. Yang diatur di sini hanya dokumen apa yang dikirimkan
          kepadanya.
        </p>
        <p>
          <strong>SoW dan prescreening boleh dikosongkan.</strong> Lowongan yang tidak memakai
          keduanya melewati tahap Lolos CV dengan sendirinya — kandidatnya langsung tampil di tab
          Psikotes. Lowongan yang memakai SoW tanpa prescreening tetap mengirim tautan yang isinya SoW
          saja.
        </p>
        <p>
          Versi yang sudah terbit <strong>tidak bisa diedit</strong>. Kandidat yang menekan “setuju”
          terikat pada naskah yang dia baca. Untuk mengubahnya, buat versi baru.
        </p>
        <p>
          Menghapus naskah atau form <strong>tidak mengubah jawaban yang sudah masuk</strong>. Yang
          pernah dijawab kandidat disimpan, cuma tidak lagi muncul di pustaka ini maupun di halaman
          Lowongan.
        </p>
      </Rincian>

      <div className="mt-3 space-y-3">
        {/* Naskah yang belum terbit padahal sudah dipasang di lowongan. Inilah
            satu-satunya keadaan naskah yang masih diperingatkan sejak naskah
            jadi opsional (28 Agustus 2026): seseorang bermaksud mengirimkan
            naskah itu, dan naskahnya tidak akan sampai ke siapa pun — tanpa
            error, tanpa penolakan. Tidak adanya naskah sama sekali BUKAN
            peringatan; itu keadaan yang sah dan sering disengaja. */}
        {lowonganNaskahBelumTerbit > 0 && (
          <Peringatan
            ringkas={
              <>
                <strong>
                  {lowonganNaskahBelumTerbit} lowongan memakai naskah yang belum terbit.
                </strong>
              </>
            }
          >
            Tautannya <strong>tetap terbit</strong>, hanya tanpa naskah itu — kandidat langsung
            menemukan isian datanya. Terbitkan naskahnya di tab{' '}
            <strong>SoW</strong> kalau memang harus ikut terkirim.
          </Peringatan>
        )}

        {lowonganSiap === 0 && (
          <Peringatan ringkas={<strong>Belum ada lowongan yang dirinci.</strong>}>
            Dua kotak pilihan di halaman kandidat — jenjang jabatan dan posisi — isinya diambil dari
            halaman <strong>Lowongan</strong>. Selama belum ada yang dirinci, naskah dan form tetap
            boleh disusun serta diterbitkan, tetapi kandidat akan menemukan kedua kotak itu kosong.
            Rinci terlebih dahulu{' '}
            {lowonganTotal > 0 ? `${lowonganTotal} lowongan yang masih dibuka` : 'lowongannya'}.
          </Peringatan>
        )}
      </div>

      <PustakaScreening
        templateWa={templateWa}
        templateWaTersedia={templateWaTersedia}
        naskah={keluargaNaskah}
        form={keluargaFormBiasa}
        ujian={keluargaUjian}
        prescreening={keluargaPrescreening}
        jenis={pilihanJenis}
        isianBaku={ISIAN_BAKU.map((i) => ({ label: i.label, keterangan: i.keterangan }))}
        lowongan={barisPemetaan}
        pilihanNaskah={pilihanNaskah}
        pilihanForm={pilihanForm}
        pilihanUjian={pilihanUjian}
        pilihanPrescreening={pilihanPrescreening}
        pilihanTest={pilihanTest}
      />
    </div>
  );
}

/**
 * Draf paling atas, lalu versi terbit dari yang terbaru.
 *
 * Draf di atas karena itulah yang sedang dikerjakan orang. Kalau diurutkan murni
 * menurut nomor versi, draf (yang nomornya belum ada) jatuh ke dasar daftar dan
 * pekerjaan yang belum selesai justru paling sulit ditemukan.
 */
function urutVersi(a: { versi: number | null }, b: { versi: number | null }) {
  if (a.versi === null) return -1;
  if (b.versi === null) return 1;
  return b.versi - a.versi;
}
