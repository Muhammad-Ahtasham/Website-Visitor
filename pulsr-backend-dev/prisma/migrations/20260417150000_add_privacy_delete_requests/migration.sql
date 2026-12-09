CREATE TABLE "privacy_delete_requests" (
    "id" TEXT NOT NULL,
    "email" TEXT,
    "ip_address" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "accepted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "privacy_delete_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "privacy_delete_requests_status_created_at_idx" ON "privacy_delete_requests"("status", "created_at");
CREATE INDEX "privacy_delete_requests_email_idx" ON "privacy_delete_requests"("email");
CREATE INDEX "privacy_delete_requests_ip_address_idx" ON "privacy_delete_requests"("ip_address");
