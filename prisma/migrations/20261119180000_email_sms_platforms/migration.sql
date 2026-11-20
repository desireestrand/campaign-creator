-- AlterEnum
ALTER TYPE "Platform" ADD VALUE 'EMAIL';
ALTER TYPE "Platform" ADD VALUE 'SMS';

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "preheader" TEXT;
