-- CreateTable
CREATE TABLE "pixel_hits" (
    "id" TEXT NOT NULL,
    "pixel_id" TEXT NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "referrer" TEXT,
    "page_url" TEXT NOT NULL,
    "fp_hash" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pixel_hits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pixel_hits_pixel_id_idx" ON "pixel_hits"("pixel_id");

-- CreateIndex
CREATE INDEX "pixel_hits_fp_hash_idx" ON "pixel_hits"("fp_hash");

-- AddForeignKey
ALTER TABLE "pixel_hits" ADD CONSTRAINT "pixel_hits_pixel_id_fkey" FOREIGN KEY ("pixel_id") REFERENCES "pixels"("id") ON DELETE CASCADE ON UPDATE CASCADE;
