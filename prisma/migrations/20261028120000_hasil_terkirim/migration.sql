-- Hasil yang dikirim ke user DIBEKUKAN (keputusan HRD 21 Oktober 2026). Hanya MENAMBAH.
--
-- `result_links.dibekukan_pada` NULL = tautan lama: halaman user membacanya
-- seperti dulu sampai `npm run bekukan:hasil-terkirim -- --tulis` dijalankan.
ALTER TABLE "result_links" ADD COLUMN "dibekukan_pada" TIMESTAMP(3);

CREATE TABLE "hasil_terkirim" (
    "id" TEXT NOT NULL,
    "result_link_id" TEXT NOT NULL,
    "test_result_id" TEXT NOT NULL,
    "summary" JSONB,
    "warnings" JSONB,
    "norm_table_id" TEXT,
    "formula_version" TEXT NOT NULL,
    "calculation_run" INTEGER NOT NULL,
    "calculated_at" TIMESTAMP(3),
    "sumber" TEXT NOT NULL,
    "dibekukan_pada" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diperbarui_pada" TIMESTAMP(3),
    "diperbarui_oleh_id" TEXT,

    CONSTRAINT "hasil_terkirim_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "hasil_terkirim_result_link_id_test_result_id_key"
    ON "hasil_terkirim"("result_link_id", "test_result_id");
CREATE INDEX "hasil_terkirim_test_result_id_idx" ON "hasil_terkirim"("test_result_id");

ALTER TABLE "hasil_terkirim" ADD CONSTRAINT "hasil_terkirim_result_link_id_fkey"
    FOREIGN KEY ("result_link_id") REFERENCES "result_links"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "hasil_terkirim" ADD CONSTRAINT "hasil_terkirim_test_result_id_fkey"
    FOREIGN KEY ("test_result_id") REFERENCES "test_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "hasil_terkirim" ADD CONSTRAINT "hasil_terkirim_norm_table_id_fkey"
    FOREIGN KEY ("norm_table_id") REFERENCES "norm_tables"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
