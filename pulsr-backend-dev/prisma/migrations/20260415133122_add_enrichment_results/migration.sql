-- AlterTable
ALTER TABLE "pixel_hits" ADD COLUMN     "enrichmentId" TEXT;

-- CreateTable
CREATE TABLE "enrichment_results" (
    "id" TEXT NOT NULL,
    "ip_address" TEXT NOT NULL,
    "ip_country" TEXT,
    "ip_region" TEXT,
    "ip_locality" TEXT,
    "ip_postalcode" TEXT,
    "first_name" TEXT,
    "middle_name" TEXT,
    "last_name" TEXT,
    "gender" TEXT,
    "birth_date" TEXT,
    "linkedin_url" TEXT,
    "personal_email" TEXT,
    "work_email" TEXT,
    "job_title" TEXT,
    "company_name" TEXT,
    "company_website" TEXT,
    "company_industry" TEXT,
    "country" TEXT,
    "region" TEXT,
    "locality" TEXT,
    "postal_code" TEXT,
    "isPersonEnriched" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "enrichment_results_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "enrichment_results_ip_address_key" ON "enrichment_results"("ip_address");

-- CreateIndex
CREATE INDEX "pixel_hits_ip_address_idx" ON "pixel_hits"("ip_address");

-- AddForeignKey
ALTER TABLE "pixel_hits" ADD CONSTRAINT "pixel_hits_enrichmentId_fkey" FOREIGN KEY ("enrichmentId") REFERENCES "enrichment_results"("id") ON DELETE SET NULL ON UPDATE CASCADE;
