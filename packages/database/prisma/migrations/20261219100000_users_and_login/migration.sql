-- One table for everyone (admin, staff and customers) and login tables of our own,
-- in place of the Staff table and Neon's login service. Staff rows keep their ids.
CREATE TYPE "UserType" AS ENUM ('ADMIN', 'STAFF', 'CUSTOMER');

ALTER TABLE "Staff" RENAME TO "User";
ALTER TABLE "User" RENAME CONSTRAINT "Staff_pkey" TO "User_pkey";
ALTER INDEX "Staff_email_key" RENAME TO "User_email_key";

ALTER TYPE "StaffRole" RENAME TO "OldStaffRole";
CREATE TYPE "StaffRole" AS ENUM ('CATALOGUE', 'ORDERS');

ALTER TABLE "User"
  ADD COLUMN "emailVerified" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "image" TEXT,
  ADD COLUMN "userType" "UserType" NOT NULL DEFAULT 'CUSTOMER',
  ADD COLUMN "staffRole" "StaffRole";
UPDATE "User" SET
  "userType" = CASE WHEN "role" = 'OWNER' THEN 'ADMIN'::"UserType" ELSE 'STAFF'::"UserType" END,
  "staffRole" = CASE WHEN "role" = 'OWNER' THEN NULL ELSE "role"::text::"StaffRole" END;
ALTER TABLE "User" DROP COLUMN "role";
DROP TYPE "OldStaffRole";

-- Staff have a role; admins and customers never do. Emails have one spelling.
ALTER TABLE "User"
  ADD CONSTRAINT "User_role_for_staff_only" CHECK (("userType" = 'STAFF') = ("staffRole" IS NOT NULL)),
  ADD CONSTRAINT "User_email_lower_case" CHECK ("email" = lower("email"));
CREATE INDEX "User_userType_idx" ON "User"("userType");

CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "password" TEXT,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP(3),
    "refreshTokenExpiresAt" TIMESTAMP(3),
    "scope" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Account_userId_idx" ON "Account"("userId");
CREATE UNIQUE INDEX "Account_providerId_accountId_key" ON "Account"("providerId", "accountId");

CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Session_token_key" ON "Session"("token");
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

CREATE TABLE "Verification" (
    "id" TEXT NOT NULL,
    "identifier" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Verification_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Verification_identifier_idx" ON "Verification"("identifier");

CREATE TABLE "LoginLimit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "resetsAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LoginLimit_pkey" PRIMARY KEY ("key")
);
CREATE INDEX "LoginLimit_resetsAt_idx" ON "LoginLimit"("resetsAt");

ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
