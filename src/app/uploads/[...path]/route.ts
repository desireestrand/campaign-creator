import { readUpload } from "@/lib/storage";

export async function GET(_req, { params }) {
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
