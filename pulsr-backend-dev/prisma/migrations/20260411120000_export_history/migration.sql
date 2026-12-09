-- CreateTable
CREATE TABLE "export_history" (
    "id" TEXT NOT NULL,
    "agency_id" TEXT NOT NULL,
    "export_type" TEXT NOT NULL,
    "filters" JSONB,
    "filename" TEXT NOT NULL,
    "row_count" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "export_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "export_history_agency_id_idx" ON "export_history"("agency_id");
