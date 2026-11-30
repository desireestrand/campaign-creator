import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireTenantUser } from "@/middleware/auth";
import { validateJsonBody } from "@/validators/validate";
import { downloadLogo } from "@/lib/logoImport";
import { setTenantAvatar } from "@/database/tenants";
import { deleteUpload, IMAGE_TYPES, saveTenantImage } from "@/lib/storage";
import { badRequest } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

const importSchema = z.object({ url: z.string().trim().min(1).max(600_000) });

export async function POST(req: NextRequest) {
  try {
    const { tenantId } = await requireTenantUser();

    if (req.headers.get("content-type")?.includes("application/json")) {
      const { url } = await validateJsonBody(req, importSchema);
      const avatarUrl = await downloadLogo(tenantId, url, req.signal).catch(
        () => null,
      );
      if (!avatarUrl) {
        throw badRequest(
          "Logotypen kunde inte hämtas. Ladda upp den manuellt.",
        );
      }
      const previous = await setTenantAvatar(tenantId, avatarUrl);
      await deleteUpload(previous);
      return NextResponse.json({ avatarUrl });
    }

    let formData: FormData;
    try {
      formData = await req.formData();
    } catch {
      throw badRequest("Ogiltig formulärförfrågan");
    }
    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw badRequest("Ingen bildfil skickades");
    }
    if (file.size > MAX_AVATAR_BYTES) {
      throw badRequest("Logotypen får vara högst 5 MB");
    }
    const ext = IMAGE_TYPES[file.type as keyof typeof IMAGE_TYPES];
    if (!ext) {
      throw badRequest("Endast JPG-, PNG-, WEBP- och SVG-bilder stöds");
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const avatarUrl = await saveTenantImage(tenantId, buffer, ext);
    const previous = await setTenantAvatar(tenantId, avatarUrl);
    await deleteUpload(previous);

    return NextResponse.json({ avatarUrl });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att spara logotypen");
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { tenantId } = await requireTenantUser();
    const previous = await setTenantAvatar(tenantId, null);
    await deleteUpload(previous);
    return NextResponse.json({ avatarUrl: null });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att ta bort logotypen");
  }
}
