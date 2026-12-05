import "server-only";
import { withScope } from "@/lib/db";
import { updateOwnPhone, updateOwnProfile } from "../repositories/account.repository";
import type { ProfileUpdateInput } from "../validators/auth";
import { requireUser } from "./session.service";

/** Updates the signed-in user's own name and phone. */
export async function updateProfile(input: ProfileUpdateInput): Promise<void> {
  const user = await requireUser({ next: "/account" });
  await withScope({ kind: "user", userId: user.id }, (tx) =>
    updateOwnProfile(tx, user.id, { fullName: input.fullName, phone: input.phone ?? null }),
  );
}

/** Saves the signed-in user's phone (asked for when a parent books a course). */
export async function setMyPhone(phone: string): Promise<void> {
  const user = await requireUser({ next: "/account" });
  await withScope({ kind: "user", userId: user.id }, (tx) => updateOwnPhone(tx, user.id, phone));
}
