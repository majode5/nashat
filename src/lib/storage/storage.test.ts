// @vitest-environment node
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { detectImageType, prepareImage } from "./image";
import { createLocalStorage, localFilePath } from "./local-storage";

const UUID = "0b7c2a1e-6c1d-4f9a-9a54-1d2f3c4b5a69";

async function makeImage(width: number, height: number, format: "jpeg" | "png" = "jpeg"): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background: { r: 200, g: 120, b: 40 } } })
    [format]()
    .withMetadata({ exif: { IFD0: { Copyright: "secret-camera" } } })
    .toBuffer();
}

const asFile = (bytes: Buffer | Uint8Array, name = "photo.jpg", type = "image/jpeg") =>
  new File([new Uint8Array(bytes)], name, { type });

describe("detectImageType", () => {
  it("recognizes images by their bytes, not their name", async () => {
    expect(detectImageType(await makeImage(10, 10, "jpeg"))).toBe("jpeg");
    expect(detectImageType(await makeImage(10, 10, "png"))).toBe("png");
    expect(detectImageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(detectImageType(new Uint8Array())).toBeNull();
  });
});

describe("prepareImage", () => {
  it("re-encodes to WebP, resizes large images and strips metadata", async () => {
    const result = await prepareImage(asFile(await makeImage(3000, 2000)));
    expect(result.contentType).toBe("image/webp");
    expect(result.width).toBe(1600);
    expect(result.height).toBe(1067);
    const metadata = await sharp(result.bytes).metadata();
    expect(metadata.format).toBe("webp");
    expect(metadata.exif).toBeUndefined();
  });

  it("rejects fake, tiny, empty and oversized files", async () => {
    await expect(prepareImage(asFile(new TextEncoder().encode("not an image")))).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
    });
    await expect(prepareImage(asFile(await makeImage(120, 120)))).rejects.toMatchObject({
      userMessage: expect.stringContaining("صغيرة جدًا"),
    });
    await expect(prepareImage(asFile(new Uint8Array()))).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    big.set([0xff, 0xd8, 0xff]);
    await expect(prepareImage(asFile(big))).rejects.toMatchObject({
      userMessage: expect.stringContaining("5 ميغابايت"),
    });
  });
});

describe("local storage", () => {
  let root: string;
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "nashat-uploads-"));
  });
  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it("accepts only app-generated paths inside the uploads folder", () => {
    expect(localFilePath(`course-images/${UUID}/${UUID}.webp`, root)).toBe(
      join(root, "course-images", UUID, `${UUID}.webp`),
    );
    for (const unsafe of [
      `../${UUID}/${UUID}.webp`,
      `course-images/../../etc/passwd`,
      `secrets/${UUID}/${UUID}.webp`,
      `course-images/${UUID}/${UUID}.svg`,
    ]) {
      expect(localFilePath(unsafe, root)).toBeNull();
    }
  });

  it("writes, then removes, a file", async () => {
    const storage = createLocalStorage(root);
    const stored = await storage.put("avatars", `${UUID}/${UUID}.webp`, Buffer.from("x"), "image/webp");
    expect(stored).toBe(`local/avatars/${UUID}/${UUID}.webp`);
    expect(await readFile(join(root, "avatars", UUID, `${UUID}.webp`), "utf8")).toBe("x");
    await storage.remove(stored);
    await expect(stat(join(root, "avatars", UUID, `${UUID}.webp`))).rejects.toThrow();
    await storage.remove("demo/covers/chess.svg"); // foreign paths are ignored
  });
});
