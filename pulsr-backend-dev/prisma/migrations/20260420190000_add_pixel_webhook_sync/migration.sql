-- AlterTable
ALTER TABLE "pixels"
ADD COLUMN     "webhook_url" TEXT,
ADD COLUMN     "webhook_integrations" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "webhook_last_synced_at" TIMESTAMP(3),
ADD COLUMN     "webhook_last_attempt_at" TIMESTAMP(3),
ADD COLUMN     "webhook_last_error" TEXT;

