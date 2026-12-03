import "server-only";
import sharp from "sharp";
import { readImage } from "@/lib/storage";
import { notFound } from "@/utils/error";

/** Campaign image as a JPEG on white: Meta rejects transparency and some formats. */
export async function campaignJpeg(imageUrl: string): Promise<Buffer> {
  const image = await readImage(imageUrl);
  if (!image) throw notFound("Kampanjbilden kunde inte läsas");
  return sharp(image.data)
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 90 })
    .toBuffer();
}
