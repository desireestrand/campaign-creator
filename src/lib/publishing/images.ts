import "server-only";
import sharp from "sharp";
import { readImage } from "@/lib/storage";
import { notFound } from "@/utils/error";

export async function campaignJpeg(imageUrl: string): Promise<Buffer> {
  const image = await readImage(imageUrl);
  if (!image) throw notFound("Kampanjbilden kunde inte läsas");
  return sharp(image.data)
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 90 })
    .toBuffer();
}
