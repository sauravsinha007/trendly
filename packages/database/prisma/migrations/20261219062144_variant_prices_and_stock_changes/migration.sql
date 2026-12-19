-- CreateEnum
CREATE TYPE "StockReason" AS ENUM ('NEW_STOCK', 'SOLD_ELSEWHERE', 'DAMAGED', 'RETURNED', 'COUNT_FIXED', 'OTHER');

-- AlterTable
ALTER TABLE "ProductVariant" ADD COLUMN     "amazonPricePaise" INTEGER,
ADD COLUMN     "deliveryChargePaise" INTEGER,
ADD COLUMN     "flipkartPricePaise" INTEGER,
ADD COLUMN     "weightGrams" INTEGER,
ADD COLUMN     "wholesalePricePaise" INTEGER;

-- AlterTable
ALTER TABLE "Stock" ADD COLUMN     "lowStockLevel" INTEGER NOT NULL DEFAULT 2;

-- CreateTable
CREATE TABLE "StockChange" (
    "id" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "staffId" TEXT,
    "onHandBefore" INTEGER NOT NULL,
    "onHandAfter" INTEGER NOT NULL,
    "reason" "StockReason" NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StockChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StockChange_variantId_createdAt_idx" ON "StockChange"("variantId", "createdAt");

-- AddForeignKey
ALTER TABLE "StockChange" ADD CONSTRAINT "StockChange_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockChange" ADD CONSTRAINT "StockChange_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Last line of defence behind the API's own checks (Prisma's schema cannot say these).
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_amounts_not_negative" CHECK (
  "pricePaise" >= 0 AND "mrpPaise" >= 0 AND "wholesalePricePaise" >= 0 AND "amazonPricePaise" >= 0
  AND "flipkartPricePaise" >= 0 AND "deliveryChargePaise" >= 0 AND "weightGrams" > 0
);
ALTER TABLE "Stock" ADD CONSTRAINT "Stock_counts_not_negative" CHECK (
  "onHand" >= 0 AND "held" >= 0 AND "amazonBuffer" >= 0 AND "lowStockLevel" >= 0
);
