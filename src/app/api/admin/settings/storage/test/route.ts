import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { requireSuperAdminUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { storageSettingsSchema } from "@/validators/adminValidator";
import { resolveStorageTestConfig } from "@/lib/storageSettings";
import { s3Verify } from "@/lib/s3Storage";
import { handleRouteError } from "@/utils/handleRouteError";

export async function POST(req: NextRequest) {
  try {
    await requireSuperAdminUser();
    const input: z.output<typeof storageSettingsSchema> =
      await validateJsonBody(req, storageSettingsSchema);

    const config = await resolveStorageTestConfig(input);
    if (!config) {
      return NextResponse.json({
        ok: false,
        message: "Fyll i bucket, region, access key och secret för att testa.",
      });
    }

    try {
      await s3Verify(config);
      return NextResponse.json({ ok: true, bucket: config.bucket });
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } })
        .$metadata?.httpStatusCode;
      console.warn(`[storage] S3 test failed (${status ?? "no status"})`);
      const message =
        status === 403
          ? "Nycklarna saknar behörighet till bucketen."
          : status === 404
            ? `Bucketen ${config.bucket} hittades inte i ${config.region}.`
            : status === 301 || status === 400
              ? "Fel region för bucketen."
              : "Kunde inte nå lagringen. Kontrollera nycklar, region och endpoint.";
      return NextResponse.json({ ok: false, message });
    }
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att testa lagringen");
  }
}
