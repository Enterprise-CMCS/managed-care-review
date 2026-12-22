BEGIN;

-- AlterTable
ALTER TABLE "User" 
ADD COLUMN     "isDeactivated" BOOLEAN NOT NULL DEFAULT false;

COMMIT;
