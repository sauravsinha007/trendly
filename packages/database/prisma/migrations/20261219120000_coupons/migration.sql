CREATE TYPE "CouponKind" AS ENUM ('PERCENT', 'FIXED');

CREATE TABLE "Coupon" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "kind" "CouponKind" NOT NULL,
    "percentOff" INTEGER,
    "amountOffPaise" INTEGER,
    "maxDiscountPaise" INTEGER,
    "minOrderPaise" INTEGER NOT NULL DEFAULT 0,
    "startsOn" DATE NOT NULL,
    "endsOn" DATE,
    "maxUses" INTEGER,
    "maxUsesPerCustomer" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Coupon_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Coupon_code_key" ON "Coupon"("code");

ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_code_capitals" CHECK ("code" = upper("code"));
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_discount" CHECK (
    ("kind" = 'PERCENT' AND "percentOff" IS NOT NULL AND "percentOff" BETWEEN 1 AND 90 AND "amountOffPaise" IS NULL)
    OR ("kind" = 'FIXED' AND "amountOffPaise" IS NOT NULL AND "amountOffPaise" > 0 AND "minOrderPaise" > "amountOffPaise"
        AND "percentOff" IS NULL AND "maxDiscountPaise" IS NULL)
);
ALTER TABLE "Coupon" ADD CONSTRAINT "Coupon_limits" CHECK (
    "minOrderPaise" >= 0 AND "maxDiscountPaise" > 0 AND "maxUses" > 0 AND "maxUsesPerCustomer" > 0 AND "endsOn" >= "startsOn"
);
