-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "avatarUrl" TEXT,
ADD COLUMN     "brandColors" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "handles" JSONB,
ADD COLUMN     "website" TEXT;

