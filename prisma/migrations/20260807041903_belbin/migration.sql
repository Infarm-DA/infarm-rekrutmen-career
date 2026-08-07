-- AlterEnum
ALTER TYPE "ScoringMethod" ADD VALUE 'BELBIN_POINT_ALLOCATION';

-- AlterEnum
ALTER TYPE "TestType" ADD VALUE 'BELBIN';

-- CreateTable
CREATE TABLE "dimension_references" (
    "id" TEXT NOT NULL,
    "test_definition_id" TEXT NOT NULL,
    "dimension" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "strengths" TEXT[],
    "weaknesses" TEXT[],
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dimension_references_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "dimension_references_test_definition_id_dimension_key" ON "dimension_references"("test_definition_id", "dimension");

-- AddForeignKey
ALTER TABLE "dimension_references" ADD CONSTRAINT "dimension_references_test_definition_id_fkey" FOREIGN KEY ("test_definition_id") REFERENCES "test_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
