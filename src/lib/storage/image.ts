import "server-only";
import sharp from "sharp";
import { AppError } from "@/lib/errors";

/** Largest accepted upload (before processing). */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Longest side of a stored image, in pixels. */
export const MAX_IMAGE_DIMENSION = 1600;
/** Smallest accepted side, so covers don't look blurry. */
export const MIN_IMAGE_DIMENSION = 200;

export type DetectedImageType = "jpeg" | "png" | "webp";

/**
 * Identifies an image by its first bytes ("magic numbers"), never by the file
 * name or the browser-supplied MIME type, which are both under the uploader's
 * control.
 */
export function detectImageType(bytes: Uint8Array): DetectedImageType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (
    bytes.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => bytes[index] === value)
  ) {
    return "png";
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

export interface PreparedImage {
  bytes: Buffer;
  contentType: "image/webp";
  width: number;
  height: number;
}

const invalid = (userMessage: string, reason: string) =>
  new AppError("VALIDATION_FAILED", `Rejected image upload: ${reason}`, { userMessage });

/**
 * Validates an uploaded image and re-encodes it as WebP: rotated upright,
 * resized to at most MAX_IMAGE_DIMENSION, and stripped of all metadata (EXIF,
 * GPS location, camera details). Re-encoding also neutralizes files that only
 * pretend to be images.
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (file.size === 0) throw invalid("يرجى اختيار صورة.", "empty file");
  if (file.size > MAX_IMAGE_BYTES) throw invalid("حجم الصورة أكبر من 5 ميغابايت.", "too large");

  const input = new Uint8Array(await file.arrayBuffer());
  if (!detectImageType(input)) {
    throw invalid("صيغة الصورة غير مدعومة. استخدم JPG أو PNG أو WebP.", "unsupported type");
  }

  try {
    const pipeline = sharp(input, { limitInputPixels: 40_000_000, failOn: "error" });
    const metadata = await pipeline.metadata();
    const shortSide = Math.min(metadata.width ?? 0, metadata.height ?? 0);
    if (shortSide < MIN_IMAGE_DIMENSION) {
      throw invalid("الصورة صغيرة جدًا. استخدم صورة لا يقل عرضها وارتفاعها عن 200 بكسل.", "too small");
    }
    const { data, info } = await pipeline
      .rotate()
      .resize({
        width: MAX_IMAGE_DIMENSION,
        height: MAX_IMAGE_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    return { bytes: data, contentType: "image/webp", width: info.width, height: info.height };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw invalid("تعذّرت قراءة الصورة. جرّب صورة أخرى.", `decode failed: ${(error as Error).message}`);
  }
}
