import "server-only";
import { requireUser } from "@/features/authentication/server";
import { getMessages } from "@/i18n";
import { withScope } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { findOwnInstructorProfile, updateOwnInstructorProfile } from "../repositories/own-profile.repository";
import type { OwnInstructorProfile } from "../types";
import type { OwnInstructorProfileInput } from "../validators/own-profile";

const t = getMessages().account.instructor;
const UNIQUE_VIOLATION = "23505";
const NEXT = "/account/instructor";

/** The signed-in instructor's profile (null if the account has none yet). */
export async function getMyInstructorProfile(): Promise<OwnInstructorProfile | null> {
  const user = await requireUser({ roles: ["instructor"], next: NEXT });
  return withScope({ kind: "user", userId: user.id }, (tx) => findOwnInstructorProfile(tx, user.id));
}

export async function updateMyInstructorProfile(input: OwnInstructorProfileInput): Promise<void> {
  const user = await requireUser({ roles: ["instructor"], next: NEXT });
  try {
    const updated = await withScope({ kind: "user", userId: user.id }, (tx) =>
      updateOwnInstructorProfile(tx, user.id, input),
    );
    if (!updated)
      throw new AppError("NOT_FOUND", "Instructor profile missing", {
        userMessage: getMessages().auth.errors.generic,
      });
  } catch (error) {
    if ((error as { code?: unknown }).code === UNIQUE_VIOLATION) {
      throw new AppError("CONFLICT", "Slug taken", {
        userMessage: t.slugTaken,
        details: { fieldErrors: { slug: t.slugTaken } },
        cause: error,
      });
    }
    throw error;
  }
}
