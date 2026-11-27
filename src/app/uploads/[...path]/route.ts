import type { NextRequest } from "next/server";
import { readUpload } from "@/lib/storage";

type Context = { params: Promise<{ path: string[] }> };

export async function GET(_req: NextRequest, { params }: Context) {
  const { path } = await params;
  const file = await readUpload(path);
  if (!file) return new Response("Hittades inte", { status: 404 });

  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
