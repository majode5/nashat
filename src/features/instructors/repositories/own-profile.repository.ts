import "server-only";
import type { DbExecutor } from "@/lib/db";
import type { OwnInstructorProfile } from "../types";
import type { OwnInstructorProfileInput } from "../validators/own-profile";

/**
 * The instructor's own profile, queried AS the instructor (RLS policies
 * `instructor_profiles_read` / `_update_self`). The guard trigger rejects any
 * attempt to change status, approval or rating columns from here.
 */
interface OwnProfileRow {
  slug: string;
  kind: "individual" | "center";
  display_name: string;
  headline: string | null;
  bio: string | null;
  years_experience: number | null;
  city_slug: string | null;
  public_phone: string | null;
  public_whatsapp: string | null;
  public_email: string | null;
  website_url: string | null;
  show_contact_info: boolean;
  status: OwnInstructorProfile["status"];
  status_reason: string | null;
}

export async function findOwnInstructorProfile(
  tx: DbExecutor,
  userId: string,
): Promise<OwnInstructorProfile | null> {
  const [row] = await tx.query<OwnProfileRow>(
    `select p.slug, p.kind, p.display_name, p.headline, p.bio, p.years_experience, l.slug as city_slug,
            p.public_phone, p.public_whatsapp, p.public_email, p.website_url, p.show_contact_info,
            p.status, p.status_reason
       from public.instructor_profiles p
       left join public.locations l on l.id = p.location_id
      where p.user_id = $1`,
    [userId],
  );
  if (!row) return null;
  return {
    slug: row.slug,
    kind: row.kind,
    displayName: row.display_name,
    headline: row.headline,
    bio: row.bio,
    yearsExperience: row.years_experience,
    citySlug: row.city_slug,
    publicPhone: row.public_phone,
    publicWhatsapp: row.public_whatsapp,
    publicEmail: row.public_email,
    websiteUrl: row.website_url,
    showContactInfo: row.show_contact_info,
    status: row.status,
    statusReason: row.status_reason,
  };
}

/** Returns false when the caller has no instructor profile. Throws 23505 on a duplicate slug. */
export async function updateOwnInstructorProfile(
  tx: DbExecutor,
  userId: string,
  input: OwnInstructorProfileInput,
): Promise<boolean> {
  const rows = await tx.query<{ user_id: string }>(
    `update public.instructor_profiles set
        kind = $2, display_name = $3, slug = $4, headline = $5, bio = $6, years_experience = $7,
        location_id = (select id from public.locations where slug = $8 and is_active),
        public_phone = $9, public_whatsapp = $10, public_email = $11, website_url = $12,
        show_contact_info = $13
      where user_id = $1
      returning user_id`,
    [
      userId,
      input.kind,
      input.displayName,
      input.slug,
      input.headline ?? null,
      input.bio ?? null,
      input.yearsExperience ?? null,
      input.city ?? null,
      input.publicPhone ?? null,
      input.publicWhatsapp ?? null,
      input.publicEmail ?? null,
      input.websiteUrl ?? null,
      input.showContactInfo,
    ],
  );
  return rows.length > 0;
}
