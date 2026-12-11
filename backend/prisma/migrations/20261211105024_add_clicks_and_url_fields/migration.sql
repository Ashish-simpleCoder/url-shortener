/*
  Warnings:

  - You are about to alter the column `short_code` on the `urls` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(30)`.
  - You are about to alter the column `original_url` on the `urls` table. The data in that column could be lost. The data in that column will be cast from `Text` to `VarChar(255)`.

*/
-- AlterTable
ALTER TABLE "urls" ADD COLUMN     "redirect_type" INTEGER NOT NULL DEFAULT 302,
ALTER COLUMN "short_code" SET DATA TYPE VARCHAR(30),
ALTER COLUMN "original_url" SET DATA TYPE VARCHAR(255);

-- CreateTable
CREATE TABLE "clicks" (
    "id" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "url_id" TEXT NOT NULL,
    "ip_address" VARCHAR(255),
    "user_agent" VARCHAR(255),
    "referrer" VARCHAR(255),
    "browser" TEXT,
    "browser_version" TEXT,
    "os" TEXT,
    "os_version" TEXT,
    "device_type" TEXT,
    "country" TEXT,
    "city" TEXT,
    "visitor_id" TEXT,

    CONSTRAINT "clicks_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "clicks" ADD CONSTRAINT "clicks_url_id_fkey" FOREIGN KEY ("url_id") REFERENCES "urls"("id") ON DELETE CASCADE ON UPDATE CASCADE;
