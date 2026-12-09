-- CreateEnum
CREATE TYPE "PixelStatus" AS ENUM ('active', 'inactive', 'unverified');

-- CreateTable
CREATE TABLE "clients" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "website_url" TEXT NOT NULL,
    "industry" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pixels" (
    "id" TEXT NOT NULL,
    "client_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "target_url" TEXT NOT NULL,
    "status" "PixelStatus" NOT NULL DEFAULT 'unverified',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "last_hit_at" TIMESTAMP(3),
    "total_hits" INTEGER NOT NULL DEFAULT 0,
    "identified_hits" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "pixels_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pixels_client_id_idx" ON "pixels"("client_id");

-- AddForeignKey
ALTER TABLE "pixels" ADD CONSTRAINT "pixels_client_id_fkey" FOREIGN KEY ("client_id") REFERENCES "clients"("id") ON DELETE CASCADE ON UPDATE CASCADE;
