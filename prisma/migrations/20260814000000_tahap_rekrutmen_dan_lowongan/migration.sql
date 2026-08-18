-- CreateEnum
CREATE TYPE "InterviewOutcome" AS ENUM ('PASSED', 'FAILED', 'NEXT_ROUND', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "OfferStatus" AS ENUM ('PREPARED', 'SENT', 'ACCEPTED', 'DECLINED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "OfferDeclineReason" AS ENUM ('SALARY', 'LOCATION', 'OTHER_OFFER', 'FAMILY', 'ROLE_MISMATCH', 'OTHER');

-- CreateEnum
CREATE TYPE "OnboardingStatus" AS ENUM ('SCHEDULED', 'JOINED', 'NO_SHOW', 'CANCELLED');

-- AlterTable
ALTER TABLE "applications" ADD COLUMN     "position_id" TEXT;

-- AlterTable
ALTER TABLE "test_sessions" ADD COLUMN     "position_id" TEXT;

-- CreateTable
CREATE TABLE "positions" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "positions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hiring_progress" (
    "id" TEXT NOT NULL,
    "test_session_id" TEXT NOT NULL,
    "interview_outcome" "InterviewOutcome",
    "interview_outcome_note" TEXT,
    "interview_outcome_at" TIMESTAMP(3),
    "offer_status" "OfferStatus",
    "offer_position" TEXT,
    "offer_salary" INTEGER,
    "offer_sent_at" TIMESTAMP(3),
    "offer_responded_at" TIMESTAMP(3),
    "offer_decline_reason" "OfferDeclineReason",
    "offer_note" TEXT,
    "onboarding_status" "OnboardingStatus",
    "onboarding_planned_on" DATE,
    "onboarding_joined_on" DATE,
    "onboarding_note" TEXT,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hiring_progress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "positions_slug_key" ON "positions"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "hiring_progress_test_session_id_key" ON "hiring_progress"("test_session_id");

-- CreateIndex
CREATE INDEX "hiring_progress_interview_outcome_idx" ON "hiring_progress"("interview_outcome");

-- CreateIndex
CREATE INDEX "hiring_progress_offer_status_idx" ON "hiring_progress"("offer_status");

-- CreateIndex
CREATE INDEX "hiring_progress_onboarding_status_idx" ON "hiring_progress"("onboarding_status");

-- CreateIndex
CREATE INDEX "applications_position_id_idx" ON "applications"("position_id");

-- CreateIndex
CREATE INDEX "test_sessions_position_id_idx" ON "test_sessions"("position_id");

-- AddForeignKey
ALTER TABLE "test_sessions" ADD CONSTRAINT "test_sessions_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hiring_progress" ADD CONSTRAINT "hiring_progress_test_session_id_fkey" FOREIGN KEY ("test_session_id") REFERENCES "test_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hiring_progress" ADD CONSTRAINT "hiring_progress_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "hrd_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "positions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

