ALTER TABLE "Tenant"
ADD COLUMN "brandDescription" TEXT,
ADD COLUMN "targetAudience" TEXT,
ADD COLUMN "toneOfVoice" TEXT,
ADD COLUMN "forbiddenWords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "preferredCtaStyle" TEXT;
