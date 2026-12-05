import "server-only";
import type { DbExecutor } from "@/lib/db";
import { localize } from "@/i18n/localize";
import { resolveMediaUrl } from "@/lib/media";
import type { LocalizedText } from "@/types/common";
import { buildContactOptions } from "../domain/contact-options";
import type { InstructorProfile } from "../types";

interface InstructorProfileRow {
  id: string;
  slug: string;
  kind: "individual" | "center";
  display_name: string;
  headline: string | null;
  bio: string | null;
  avatar_path: string | null;
  cover_path: string | null;
  years_experience: number | null;
  rating_average: number | null;
  rating_count: number;
  public_phone: string | null;
  public_whatsapp: string | null;
  public_email: string | null;
  website_url: string | null;
  location_name: LocalizedText | null;
  created_at: string;
  is_demo: boolean;
}

/**
 * Reads an approved instructor from `public_instructor_profiles`. The view
 * already hides contact details unless the instructor opted in.
 */
export async function findPublicInstructorBySlug(
  tx: DbExecutor,
  slug: string,
  options: { includeDemo: boolean },
): Promise<InstructorProfile | null> {
  const [row] = await tx.query<InstructorProfileRow>(
    `select id, slug, kind, display_name, headline, bio, avatar_path, cover_path, years_experience,
            rating_average, rating_count, public_phone, public_whatsapp, public_email, website_url,
            location_name, created_at, is_demo
       from public.public_instructor_profiles
      where slug = $1 and ($2 or not is_demo)`,
    [slug, options.includeDemo],
  );
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    displayName: row.display_name,
    headline: row.headline,
    bio: row.bio,
    avatarUrl: resolveMediaUrl(row.avatar_path),
    coverUrl: resolveMediaUrl(row.cover_path),
    yearsExperience: row.years_experience,
    ratingAverage: row.rating_count > 0 ? row.rating_average : null,
    ratingCount: row.rating_count,
    locationName: row.location_name ? localize(row.location_name) : null,
    memberSince: row.created_at.slice(0, 10),
    contactOptions: buildContactOptions({
      phone: row.public_phone,
      whatsapp: row.public_whatsapp,
      email: row.public_email,
      website: row.website_url,
    }),
    isDemo: row.is_demo,
  };
}

/** Contact links for one instructor (by id), e.g. on a course page. */
export async function findInstructorContactOptions(tx: DbExecutor, instructorId: string) {
  const [row] = await tx.query<
    Pick<InstructorProfileRow, "public_phone" | "public_whatsapp" | "public_email" | "website_url">
  >(
    `select public_phone, public_whatsapp, public_email, website_url
       from public.public_instructor_profiles where id = $1`,
    [instructorId],
  );
  if (!row) return [];
  return buildContactOptions({
    phone: row.public_phone,
    whatsapp: row.public_whatsapp,
    email: row.public_email,
    website: row.website_url,
  });
}
