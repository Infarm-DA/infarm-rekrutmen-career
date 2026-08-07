-- CreateEnum
CREATE TYPE "TestType" AS ENUM ('DISC', 'HOLLAND', 'PAPI_KOSTICK');

-- CreateEnum
CREATE TYPE "ScoringMethod" AS ENUM ('DISC_FORCED_CHOICE', 'HOLLAND_RIASEC_COUNT', 'PAPI_PAIRED_COMPARISON');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('PENDING', 'PROFILE_COMPLETED', 'IN_PROGRESS', 'COMPLETED', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AttemptStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'SUBMITTED', 'AUTO_SUBMITTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "ResultStatus" AS ENUM ('PENDING_CALCULATION', 'CALCULATED', 'CONFIRMED', 'FLAGGED_FOR_PSYCHOLOGIST', 'CALCULATION_FAILED');

-- CreateEnum
CREATE TYPE "ScoreCategory" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "NormBandType" AS ENUM ('SCALE_CONVERSION', 'CATEGORY');

-- CreateEnum
CREATE TYPE "NormValueBasis" AS ENUM ('RAW', 'NORMED');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'HRD');

-- CreateEnum
CREATE TYPE "ReviewAction" AS ENUM ('CONFIRMED_CORRECT', 'FLAGGED_FOR_PSYCHOLOGIST', 'UNFLAGGED', 'RECALCULATED', 'COMMENT');

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE');

-- CreateTable
CREATE TABLE "candidates" (
    "id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "birth_date" DATE,
    "gender" "Gender",
    "address" TEXT,
    "last_education" TEXT,
    "major" TEXT,
    "position_applied" TEXT,
    "extra" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "candidates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_sessions" (
    "id" TEXT NOT NULL,
    "candidate_id" TEXT,
    "token_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "token_version" INTEGER NOT NULL DEFAULT 1,
    "status" "SessionStatus" NOT NULL DEFAULT 'PENDING',
    "invited_email" TEXT,
    "invited_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3) NOT NULL,
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "last_access_ip" TEXT,
    "last_access_user_agent" TEXT,
    "last_access_at" TIMESTAMP(3),
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_definitions" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "TestType" NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "duration_seconds" INTEGER NOT NULL,
    "scoring_method" "ScoringMethod" NOT NULL,
    "formula_version" TEXT NOT NULL DEFAULT 'v1',
    "instructions" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "config" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_items" (
    "id" TEXT NOT NULL,
    "test_definition_id" TEXT NOT NULL,
    "item_number" INTEGER NOT NULL,
    "prompt" TEXT,
    "group_label" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "payload" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_item_options" (
    "id" TEXT NOT NULL,
    "test_item_id" TEXT NOT NULL,
    "option_key" TEXT NOT NULL,
    "statement" TEXT NOT NULL,
    "dimension" TEXT NOT NULL,
    "display_order" INTEGER NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "score_sets" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "test_item_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_attempts" (
    "id" TEXT NOT NULL,
    "test_session_id" TEXT NOT NULL,
    "test_definition_id" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "status" "AttemptStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "duration_seconds" INTEGER NOT NULL,
    "started_at" TIMESTAMP(3),
    "deadline_at" TIMESTAMP(3),
    "submitted_at" TIMESTAMP(3),
    "auto_submitted" BOOLEAN NOT NULL DEFAULT false,
    "last_heartbeat_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "raw_responses" (
    "id" TEXT NOT NULL,
    "test_attempt_id" TEXT NOT NULL,
    "test_item_id" TEXT NOT NULL,
    "item_number" INTEGER NOT NULL,
    "answer" JSONB NOT NULL,
    "answered_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_late" BOOLEAN NOT NULL DEFAULT false,
    "time_spent_ms" INTEGER,

    CONSTRAINT "raw_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_results" (
    "id" TEXT NOT NULL,
    "test_attempt_id" TEXT NOT NULL,
    "status" "ResultStatus" NOT NULL DEFAULT 'PENDING_CALCULATION',
    "formula_version" TEXT NOT NULL,
    "item_version" INTEGER NOT NULL,
    "norm_table_id" TEXT,
    "summary" JSONB,
    "calculation_steps" JSONB,
    "warnings" JSONB,
    "error_message" TEXT,
    "calculated_at" TIMESTAMP(3),
    "calculation_run" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "test_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_result_scores" (
    "id" TEXT NOT NULL,
    "test_result_id" TEXT NOT NULL,
    "dimension" TEXT NOT NULL,
    "score_set" TEXT NOT NULL DEFAULT 'MAIN',
    "raw_score" DOUBLE PRECISION NOT NULL,
    "normed_score" DOUBLE PRECISION,
    "percentile" DOUBLE PRECISION,
    "category" "ScoreCategory",
    "category_label" TEXT,
    "rank" INTEGER,
    "norm_band_id" TEXT,

    CONSTRAINT "test_result_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "result_score_contributions" (
    "id" TEXT NOT NULL,
    "test_result_id" TEXT NOT NULL,
    "item_number" INTEGER NOT NULL,
    "test_item_option_id" TEXT,
    "dimension" TEXT NOT NULL,
    "score_set" TEXT NOT NULL,
    "selection_type" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "statement_snapshot" TEXT,

    CONSTRAINT "result_score_contributions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "norm_tables" (
    "id" TEXT NOT NULL,
    "test_definition_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "source" TEXT,
    "population_desc" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "effective_from" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "norm_tables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "norm_bands" (
    "id" TEXT NOT NULL,
    "norm_table_id" TEXT NOT NULL,
    "dimension" TEXT,
    "score_set" TEXT,
    "band_type" "NormBandType" NOT NULL DEFAULT 'SCALE_CONVERSION',
    "basis" "NormValueBasis" NOT NULL DEFAULT 'RAW',
    "raw_min" DOUBLE PRECISION NOT NULL,
    "raw_max" DOUBLE PRECISION NOT NULL,
    "category" "ScoreCategory",
    "label" TEXT,
    "description" TEXT,
    "normed_score" DOUBLE PRECISION,
    "percentile" DOUBLE PRECISION,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "norm_bands_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profile_rules" (
    "id" TEXT NOT NULL,
    "test_definition_id" TEXT NOT NULL,
    "rule_number" INTEGER NOT NULL,
    "expression" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profile_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profile_references" (
    "id" TEXT NOT NULL,
    "test_definition_id" TEXT NOT NULL,
    "profile_number" INTEGER NOT NULL,
    "disc_code" TEXT NOT NULL,
    "personality" TEXT NOT NULL,
    "details" TEXT[],
    "professions" TEXT,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profile_references_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hrd_users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'HRD',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hrd_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_logs" (
    "id" TEXT NOT NULL,
    "test_result_id" TEXT,
    "test_session_id" TEXT,
    "reviewer_id" TEXT NOT NULL,
    "action" "ReviewAction" NOT NULL,
    "note" TEXT,
    "previous_status" "ResultStatus",
    "new_status" "ResultStatus",
    "snapshot" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "candidates_email_idx" ON "candidates"("email");

-- CreateIndex
CREATE UNIQUE INDEX "test_sessions_token_id_key" ON "test_sessions"("token_id");

-- CreateIndex
CREATE INDEX "test_sessions_status_idx" ON "test_sessions"("status");

-- CreateIndex
CREATE INDEX "test_sessions_candidate_id_idx" ON "test_sessions"("candidate_id");

-- CreateIndex
CREATE UNIQUE INDEX "test_definitions_code_key" ON "test_definitions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "test_definitions_code_version_key" ON "test_definitions"("code", "version");

-- CreateIndex
CREATE INDEX "test_items_test_definition_id_idx" ON "test_items"("test_definition_id");

-- CreateIndex
CREATE UNIQUE INDEX "test_items_test_definition_id_item_number_key" ON "test_items"("test_definition_id", "item_number");

-- CreateIndex
CREATE INDEX "test_item_options_dimension_idx" ON "test_item_options"("dimension");

-- CreateIndex
CREATE UNIQUE INDEX "test_item_options_test_item_id_option_key_key" ON "test_item_options"("test_item_id", "option_key");

-- CreateIndex
CREATE INDEX "test_attempts_status_idx" ON "test_attempts"("status");

-- CreateIndex
CREATE UNIQUE INDEX "test_attempts_test_session_id_test_definition_id_key" ON "test_attempts"("test_session_id", "test_definition_id");

-- CreateIndex
CREATE UNIQUE INDEX "test_attempts_test_session_id_sequence_key" ON "test_attempts"("test_session_id", "sequence");

-- CreateIndex
CREATE INDEX "raw_responses_test_attempt_id_item_number_idx" ON "raw_responses"("test_attempt_id", "item_number");

-- CreateIndex
CREATE UNIQUE INDEX "raw_responses_test_attempt_id_test_item_id_key" ON "raw_responses"("test_attempt_id", "test_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "test_results_test_attempt_id_key" ON "test_results"("test_attempt_id");

-- CreateIndex
CREATE INDEX "test_results_status_idx" ON "test_results"("status");

-- CreateIndex
CREATE INDEX "test_result_scores_test_result_id_score_set_idx" ON "test_result_scores"("test_result_id", "score_set");

-- CreateIndex
CREATE UNIQUE INDEX "test_result_scores_test_result_id_dimension_score_set_key" ON "test_result_scores"("test_result_id", "dimension", "score_set");

-- CreateIndex
CREATE INDEX "result_score_contributions_test_result_id_score_set_dimensi_idx" ON "result_score_contributions"("test_result_id", "score_set", "dimension");

-- CreateIndex
CREATE INDEX "result_score_contributions_test_result_id_item_number_idx" ON "result_score_contributions"("test_result_id", "item_number");

-- CreateIndex
CREATE UNIQUE INDEX "norm_tables_test_definition_id_code_version_key" ON "norm_tables"("test_definition_id", "code", "version");

-- CreateIndex
CREATE INDEX "norm_bands_norm_table_id_band_type_dimension_score_set_idx" ON "norm_bands"("norm_table_id", "band_type", "dimension", "score_set");

-- CreateIndex
CREATE UNIQUE INDEX "profile_rules_test_definition_id_rule_number_key" ON "profile_rules"("test_definition_id", "rule_number");

-- CreateIndex
CREATE UNIQUE INDEX "profile_references_test_definition_id_profile_number_key" ON "profile_references"("test_definition_id", "profile_number");

-- CreateIndex
CREATE UNIQUE INDEX "hrd_users_email_key" ON "hrd_users"("email");

-- CreateIndex
CREATE INDEX "review_logs_test_result_id_idx" ON "review_logs"("test_result_id");

-- CreateIndex
CREATE INDEX "review_logs_reviewer_id_idx" ON "review_logs"("reviewer_id");

-- AddForeignKey
ALTER TABLE "test_sessions" ADD CONSTRAINT "test_sessions_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "candidates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_sessions" ADD CONSTRAINT "test_sessions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "hrd_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_items" ADD CONSTRAINT "test_items_test_definition_id_fkey" FOREIGN KEY ("test_definition_id") REFERENCES "test_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_item_options" ADD CONSTRAINT "test_item_options_test_item_id_fkey" FOREIGN KEY ("test_item_id") REFERENCES "test_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_test_session_id_fkey" FOREIGN KEY ("test_session_id") REFERENCES "test_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_test_definition_id_fkey" FOREIGN KEY ("test_definition_id") REFERENCES "test_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raw_responses" ADD CONSTRAINT "raw_responses_test_attempt_id_fkey" FOREIGN KEY ("test_attempt_id") REFERENCES "test_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raw_responses" ADD CONSTRAINT "raw_responses_test_item_id_fkey" FOREIGN KEY ("test_item_id") REFERENCES "test_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_test_attempt_id_fkey" FOREIGN KEY ("test_attempt_id") REFERENCES "test_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_results" ADD CONSTRAINT "test_results_norm_table_id_fkey" FOREIGN KEY ("norm_table_id") REFERENCES "norm_tables"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_result_scores" ADD CONSTRAINT "test_result_scores_test_result_id_fkey" FOREIGN KEY ("test_result_id") REFERENCES "test_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "test_result_scores" ADD CONSTRAINT "test_result_scores_norm_band_id_fkey" FOREIGN KEY ("norm_band_id") REFERENCES "norm_bands"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_score_contributions" ADD CONSTRAINT "result_score_contributions_test_result_id_fkey" FOREIGN KEY ("test_result_id") REFERENCES "test_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_score_contributions" ADD CONSTRAINT "result_score_contributions_test_item_option_id_fkey" FOREIGN KEY ("test_item_option_id") REFERENCES "test_item_options"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "norm_tables" ADD CONSTRAINT "norm_tables_test_definition_id_fkey" FOREIGN KEY ("test_definition_id") REFERENCES "test_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "norm_bands" ADD CONSTRAINT "norm_bands_norm_table_id_fkey" FOREIGN KEY ("norm_table_id") REFERENCES "norm_tables"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_rules" ADD CONSTRAINT "profile_rules_test_definition_id_fkey" FOREIGN KEY ("test_definition_id") REFERENCES "test_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profile_references" ADD CONSTRAINT "profile_references_test_definition_id_fkey" FOREIGN KEY ("test_definition_id") REFERENCES "test_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_logs" ADD CONSTRAINT "review_logs_test_result_id_fkey" FOREIGN KEY ("test_result_id") REFERENCES "test_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_logs" ADD CONSTRAINT "review_logs_test_session_id_fkey" FOREIGN KEY ("test_session_id") REFERENCES "test_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_logs" ADD CONSTRAINT "review_logs_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "hrd_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
