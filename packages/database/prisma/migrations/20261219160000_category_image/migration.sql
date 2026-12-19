-- AlterTable
ALTER TABLE "Category" ADD COLUMN     "imageKey" TEXT,
ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "imageWidths" INTEGER[];

-- CreateIndex
CREATE UNIQUE INDEX "Category_imageKey_key" ON "Category"("imageKey");

-- An image is a sample (imageUrl), an upload (imageKey and its widths) or missing, never both kinds.
ALTER TABLE "Category" ADD CONSTRAINT "Category_one_image" CHECK (
  ("imageUrl" IS NULL OR "imageKey" IS NULL)
  AND ("imageKey" IS NULL OR cardinality("imageWidths") > 0)
);
