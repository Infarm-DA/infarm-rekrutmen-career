-- CreateEnum
CREATE TYPE "ApplicationSource" AS ENUM ('EMAIL', 'GLINTS', 'MANUAL');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('NEW', 'LINKED', 'IGNORED');

-- CreateTable
CREATE TABLE "applications" (
    "id" TEXT NOT NULL,
    "source" "ApplicationSource" NOT NULL DEFAULT 'EMAIL',
    "external_id" TEXT NOT NULL,
    "applicant_email" TEXT NOT NULL,
    "applicant_name" TEXT,
    "phone" TEXT,
    "position_applied" TEXT,
    "received_at" TIMESTAMP(3) NOT NULL,
    "subject" TEXT,
    "body_text" TEXT,
    "source_url" TEXT,
    "raw_data" JSONB,
    "mailbox" TEXT,
    "imap_uid" INTEGER,
    "uid_validity" TEXT,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'NEW',
    "test_session_id" TEXT,
    "handled_by_id" TEXT,
    "handled_at" TIMESTAMP(3),
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "applications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "application_attachments" (
    "id" TEXT NOT NULL,
    "application_id" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "mime_type" TEXT,
    "size_bytes" INTEGER,
    "imap_part_id" TEXT,
    "external_url" TEXT,

    CONSTRAINT "application_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mail_sync_state" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "mailbox" TEXT NOT NULL DEFAULT 'INBOX',
    "uidValidity" TEXT,
    "lastUid" INTEGER NOT NULL DEFAULT 0,
    "last_run_at" TIMESTAMP(3),
    "last_error" TEXT,
    "last_fetched" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "mail_sync_state_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "applications_status_idx" ON "applications"("status");

-- CreateIndex
CREATE INDEX "applications_applicant_email_idx" ON "applications"("applicant_email");

-- CreateIndex
CREATE INDEX "applications_received_at_idx" ON "applications"("received_at");

-- CreateIndex
CREATE UNIQUE INDEX "applications_source_external_id_key" ON "applications"("source", "external_id");

-- CreateIndex
CREATE INDEX "application_attachments_application_id_idx" ON "application_attachments"("application_id");

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_test_session_id_fkey" FOREIGN KEY ("test_session_id") REFERENCES "test_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_handled_by_id_fkey" FOREIGN KEY ("handled_by_id") REFERENCES "hrd_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_attachments" ADD CONSTRAINT "application_attachments_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

