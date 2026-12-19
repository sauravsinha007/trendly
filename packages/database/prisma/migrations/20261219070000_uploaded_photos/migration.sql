-- AlterTable
ALTER TABLE "ProductImage" ADD COLUMN     "storageKey" TEXT,
ADD COLUMN     "widths" INTEGER[],
ALTER COLUMN "url" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "ProductImage_storageKey_key" ON "ProductImage"("storageKey");


-- A photo is either a sample (url) or an upload (storageKey and its widths), never both or neither.
ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_one_source" CHECK (
  ("url" IS NULL) <> ("storageKey" IS NULL)
  AND ("storageKey" IS NULL OR cardinality("widths") > 0)
);
