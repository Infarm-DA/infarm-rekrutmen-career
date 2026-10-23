#!/usr/bin/env bash
# ignoreCommand Vercel: exit 0 = LEWATI build, exit 1 = BUILD.
#
# Dibandingkan dengan deployment SUKSES TERAKHIR (VERCEL_GIT_PREVIOUS_SHA),
# bukan HEAD^ — satu push bisa membawa banyak commit, dan kalau commit
# terakhirnya cuma .md, membandingkan HEAD^ melewatkan seluruh perubahan kode
# di bawahnya.
#
# Arah salahnya selalu BUILD: variabel kosong, commit pembanding tidak ada di
# clone (clone Vercel dangkal), atau git galat apa pun = build. Melewati build
# yang seharusnya jalan membuat kode tidak naik tanpa satu pun tanda; build
# yang tidak perlu cuma ongkos.
#
# Yang dikecualikan tidak dibaca aplikasi saat berjalan: docs/, berkas *.md
# di mana pun, dan uji/ (Playwright). Catatan: uji/**/*.ts ikut diperiksa tipe
# oleh `next build` (tsconfig include **/*.ts), jadi galat tipe di sana baru
# muncul pada build berikutnya yang memang jalan.
#
# Hanya `main` (Production) dan `staging` (Preview) yang di-build (23 Oktober
# 2026). Setiap build = satu deployment yang disimpan (±0,85 GB Functions
# Storage) — branch kerja seperti `ui-m4` yang ikut di-push tidak perlu punya
# Preview sendiri. Butuh Preview untuk branch lain? Tambahkan namanya di sini.
# Ref kosong (deploy lewat CLI, bukan Git) tetap BUILD.

cabang="${VERCEL_GIT_COMMIT_REF:-}"
case "$cabang" in
  ""|main|staging) ;;
  *)
    echo "vercel-ignore: branch '$cabang' bukan main/staging -> LEWATI"
    exit 0
    ;;
esac

sebelum="${VERCEL_GIT_PREVIOUS_SHA:-}"

if [ -z "$sebelum" ]; then
  echo "vercel-ignore: tidak ada deployment sukses sebelumnya -> BUILD"
  exit 1
fi

if ! git cat-file -e "${sebelum}^{commit}" 2>/dev/null; then
  echo "vercel-ignore: commit $sebelum tidak ada di clone -> BUILD"
  exit 1
fi

git diff --quiet "$sebelum" HEAD -- . \
  ':(exclude)docs' \
  ':(exclude)uji' \
  ':(exclude,glob)**/*.md'
hasil=$?

if [ "$hasil" -eq 0 ]; then
  echo "vercel-ignore: sejak $sebelum hanya docs/, *.md, atau uji/ yang berubah -> LEWATI"
  exit 0
fi

if [ "$hasil" -eq 1 ]; then
  echo "vercel-ignore: ada perubahan di luar docs/, *.md, uji/ sejak $sebelum -> BUILD"
else
  echo "vercel-ignore: git diff galat ($hasil) -> BUILD"
fi
exit 1
