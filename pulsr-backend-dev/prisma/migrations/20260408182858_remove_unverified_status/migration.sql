/*
  Warnings:

  - The values [unverified] on the enum `PixelStatus` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "PixelStatus_new" AS ENUM ('active', 'inactive');
ALTER TABLE "pixels" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "pixels" ALTER COLUMN "status" TYPE "PixelStatus_new" USING ("status"::text::"PixelStatus_new");
ALTER TYPE "PixelStatus" RENAME TO "PixelStatus_old";
ALTER TYPE "PixelStatus_new" RENAME TO "PixelStatus";
DROP TYPE "PixelStatus_old";
ALTER TABLE "pixels" ALTER COLUMN "status" SET DEFAULT 'inactive';
COMMIT;

-- AlterTable
ALTER TABLE "pixels" ALTER COLUMN "status" SET DEFAULT 'inactive';
