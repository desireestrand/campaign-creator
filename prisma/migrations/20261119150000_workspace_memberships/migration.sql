-- Users can belong to several workspaces: move User.tenantId (and the
-- TENANT_OWNER role) into a Membership table with a per-workspace role.

-- CreateEnum
CREATE TYPE "MemberRole" AS ENUM ('OWNER', 'MEMBER');

-- CreateTable
CREATE TABLE "Membership" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "role" "MemberRole" NOT NULL DEFAULT 'MEMBER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Membership_tenantId_idx" ON "Membership"("tenantId");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_userId_tenantId_key" ON "Membership"("userId", "tenantId");

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Copy every existing workspace link into a membership, keeping owners.
INSERT INTO "Membership" ("id", "userId", "tenantId", "role", "createdAt")
SELECT
    gen_random_uuid()::text,
    "id",
    "tenantId",
    CASE WHEN "role" = 'TENANT_OWNER' THEN 'OWNER'::"MemberRole" ELSE 'MEMBER'::"MemberRole" END,
    "createdAt"
FROM "User"
WHERE "tenantId" IS NOT NULL;

-- Ownership now lives on the membership.
UPDATE "User" SET "role" = 'TENANT_USER' WHERE "role" = 'TENANT_OWNER';

-- AlterEnum (drop TENANT_OWNER)
CREATE TYPE "Role_new" AS ENUM ('SUPER_ADMIN', 'TENANT_USER');
ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN "role" TYPE "Role_new" USING ("role"::text::"Role_new");
ALTER TYPE "Role" RENAME TO "Role_old";
ALTER TYPE "Role_new" RENAME TO "Role";
DROP TYPE "Role_old";
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'TENANT_USER';

-- DropForeignKey
ALTER TABLE "User" DROP CONSTRAINT "User_tenantId_fkey";

-- DropIndex
DROP INDEX "User_tenantId_idx";

-- AlterTable
ALTER TABLE "User" DROP COLUMN "tenantId";
