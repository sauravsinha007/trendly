-- Category -> Product -> options and variants.
-- Moves SKU, price, MRP and stock from Product onto a new ProductVariant.
-- Every existing product gets one variant with no option values, keeping its
-- SKU, prices and stock, so nothing is lost. Hand-written: the generated
-- version would have dropped those columns before copying them.

-- CreateTable
CREATE TABLE "ProductOption" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProductOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductOptionValue" (
    "id" TEXT NOT NULL,
    "optionId" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProductOptionValue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductVariant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "pricePaise" INTEGER,
    "mrpPaise" INTEGER,
    "position" INTEGER NOT NULL DEFAULT 0,
    "hidden" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VariantOptionValue" (
    "variantId" TEXT NOT NULL,
    "optionId" TEXT NOT NULL,
    "optionValueId" TEXT NOT NULL,

    CONSTRAINT "VariantOptionValue_pkey" PRIMARY KEY ("variantId","optionId")
);

-- AlterTable
ALTER TABLE "ProductImage" ADD COLUMN     "optionValueId" TEXT;

-- Copy each product's SKU and prices into its first variant.
INSERT INTO "ProductVariant" ("id", "productId", "sku", "pricePaise", "mrpPaise", "position", "updatedAt")
SELECT uuidv7()::text, "id", "sku", "pricePaise", "mrpPaise", 0, CURRENT_TIMESTAMP
FROM "Product";

-- Re-point stock from the product to that variant.
ALTER TABLE "Stock" DROP CONSTRAINT "Stock_productId_fkey";
ALTER TABLE "Stock" ADD COLUMN "variantId" TEXT;
UPDATE "Stock" AS s SET "variantId" = v."id" FROM "ProductVariant" AS v WHERE v."productId" = s."productId";
-- A product without a stock row gets one, so every variant can be counted.
INSERT INTO "Stock" ("productId", "variantId", "updatedAt")
SELECT v."productId", v."id", CURRENT_TIMESTAMP
FROM "ProductVariant" AS v
WHERE NOT EXISTS (SELECT 1 FROM "Stock" AS s WHERE s."variantId" = v."id");
ALTER TABLE "Stock" DROP CONSTRAINT "Stock_pkey";
ALTER TABLE "Stock" DROP COLUMN "productId";
ALTER TABLE "Stock" ALTER COLUMN "variantId" SET NOT NULL;
ALTER TABLE "Stock" ADD CONSTRAINT "Stock_pkey" PRIMARY KEY ("variantId");

-- Now the old product columns can go.
DROP INDEX "Product_sku_key";
ALTER TABLE "Product" DROP COLUMN "mrpPaise",
DROP COLUMN "pricePaise",
DROP COLUMN "sku";

-- CreateIndex
CREATE INDEX "ProductOption_productId_position_idx" ON "ProductOption"("productId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ProductOption_productId_name_key" ON "ProductOption"("productId", "name");

-- CreateIndex
CREATE INDEX "ProductOptionValue_optionId_position_idx" ON "ProductOptionValue"("optionId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ProductOptionValue_optionId_value_key" ON "ProductOptionValue"("optionId", "value");

-- CreateIndex
CREATE UNIQUE INDEX "ProductOptionValue_id_optionId_key" ON "ProductOptionValue"("id", "optionId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_sku_key" ON "ProductVariant"("sku");

-- CreateIndex
CREATE INDEX "ProductVariant_productId_position_idx" ON "ProductVariant"("productId", "position");

-- CreateIndex
CREATE INDEX "VariantOptionValue_optionValueId_optionId_idx" ON "VariantOptionValue"("optionValueId", "optionId");

-- AddForeignKey
ALTER TABLE "ProductOption" ADD CONSTRAINT "ProductOption_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductOptionValue" ADD CONSTRAINT "ProductOptionValue_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES "ProductOption"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VariantOptionValue" ADD CONSTRAINT "VariantOptionValue_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VariantOptionValue" ADD CONSTRAINT "VariantOptionValue_optionId_fkey" FOREIGN KEY ("optionId") REFERENCES "ProductOption"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VariantOptionValue" ADD CONSTRAINT "VariantOptionValue_optionValueId_optionId_fkey" FOREIGN KEY ("optionValueId", "optionId") REFERENCES "ProductOptionValue"("id", "optionId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_optionValueId_fkey" FOREIGN KEY ("optionValueId") REFERENCES "ProductOptionValue"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Stock" ADD CONSTRAINT "Stock_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
