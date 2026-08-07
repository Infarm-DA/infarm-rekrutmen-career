-- AlterTable
ALTER TABLE "dimension_references" ADD COLUMN     "description" TEXT,
ADD COLUMN     "group_label" TEXT,
ADD COLUMN     "high_meaning" TEXT[],
ADD COLUMN     "low_meaning" TEXT[];
