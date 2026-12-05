import { resetPublicEnvCache } from "@/config/env";
import { isUnoptimizedImage, resolveMediaUrl } from ".";

describe("resolveMediaUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetPublicEnvCache();
  });

  it("maps demo assets and passes absolute URLs through", () => {
    expect(resolveMediaUrl("demo/covers/chess.svg")).toBe("/demo/covers/chess.svg");
    expect(resolveMediaUrl("https://cdn.example.com/a.jpg")).toBe("https://cdn.example.com/a.jpg");
    expect(resolveMediaUrl(null)).toBeNull();
  });

  it("serves locally uploaded images through /media", () => {
    expect(resolveMediaUrl("local/course-images/a/b.webp")).toBe("/media/course-images/a/b.webp");
    expect(isUnoptimizedImage("/media/course-images/a/b.webp")).toBe(true);
  });

  it("builds Supabase Storage public URLs", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co/");
    resetPublicEnvCache();
    expect(resolveMediaUrl("course-images/x/cover 1.jpg")).toBe(
      "https://abc.supabase.co/storage/v1/object/public/course-images/x/cover%201.jpg",
    );
  });

  it("returns null for storage paths when Supabase isn't configured", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    resetPublicEnvCache();
    expect(resolveMediaUrl("course-images/x.jpg")).toBeNull();
  });

  it("detects images that skip optimization", () => {
    expect(isUnoptimizedImage("/demo/covers/chess.svg")).toBe(true);
    expect(isUnoptimizedImage("https://abc.supabase.co/x.jpg")).toBe(false);
  });
});
