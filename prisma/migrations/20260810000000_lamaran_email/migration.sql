-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('NEW', 'LINKED', 'IGNORED');

-- CreateTable
CREATE TABLE "applications" (
    "id" TEXT NOT NULL,
    "message_id" TEXT NOT NULL,
    "mailbox" TEXT NOT NULL DEFAULT 'INBOX',
    "imap_uid" INTEGER NOT NULL,
    "uid_validity" TEXT NOT NULL,
    "from_email" TEXT NOT NULL,
    "from_name" TEXT,
    "subject" TEXT,
    "received_at" TIMESTAMP(3) NOT NULL,
    "body_text" TEXT,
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
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "part_id" TEXT NOT NULL,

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
CREATE UNIQUE INDEX "applications_message_id_key" ON "applications"("message_id");

-- CreateIndex
CREATE INDEX "applications_status_idx" ON "applications"("status");

-- CreateIndex
CREATE INDEX "applications_from_email_idx" ON "applications"("from_email");

-- CreateIndex
CREATE INDEX "applications_received_at_idx" ON "applications"("received_at");

-- CreateIndex
CREATE INDEX "application_attachments_application_id_idx" ON "application_attachments"("application_id");

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_test_session_id_fkey" FOREIGN KEY ("test_session_id") REFERENCES "test_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "applications" ADD CONSTRAINT "applications_handled_by_id_fkey" FOREIGN KEY ("handled_by_id") REFERENCES "hrd_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "application_attachments" ADD CONSTRAINT "application_attachments_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

