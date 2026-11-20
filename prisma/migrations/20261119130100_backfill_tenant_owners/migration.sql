-- Make the earliest member of each existing workspace its owner.
UPDATE "User" AS u
SET "role" = 'TENANT_OWNER'
FROM (
  SELECT DISTINCT ON ("tenantId") "id"
  FROM "User"
  WHERE "tenantId" IS NOT NULL AND "role" = 'TENANT_USER'
  ORDER BY "tenantId", "createdAt" ASC
) AS first_member
WHERE u."id" = first_member."id"
  AND NOT EXISTS (
    SELECT 1 FROM "User" o
    WHERE o."tenantId" = u."tenantId" AND o."role" = 'TENANT_OWNER'
  );
