-- AlterTable
ALTER TABLE "pixels"
ADD COLUMN     "webhook_backfill_in_progress" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "webhook_backfill_completed_at" TIMESTAMP(3),
ADD COLUMN     "webhook_backfill_job_id" TEXT;

