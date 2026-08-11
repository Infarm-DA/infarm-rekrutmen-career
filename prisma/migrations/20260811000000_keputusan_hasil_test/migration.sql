-- CreateEnum
CREATE TYPE "HiringDecision" AS ENUM ('INTERVIEW', 'REJECTED', 'RESERVE');

-- AlterTable
ALTER TABLE "test_sessions" ADD COLUMN     "decided_at" TIMESTAMP(3),
ADD COLUMN     "decided_by_id" TEXT,
ADD COLUMN     "decision_note" TEXT,
ADD COLUMN     "hiring_decision" "HiringDecision";

-- AddForeignKey
ALTER TABLE "test_sessions" ADD CONSTRAINT "test_sessions_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "hrd_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

