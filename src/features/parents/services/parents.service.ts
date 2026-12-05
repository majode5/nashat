import "server-only";
import { requireUser } from "@/features/authentication/server";
import { getMessages } from "@/i18n";
import { withScope } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { MAX_CHILDREN_PER_PARENT } from "../domain/children";
import * as repository from "../repositories/parents.repository";
import type { Child, ParentSettings } from "../types";
import type { ChildInput } from "../validators/child";

/**
 * Parent use cases. Each one re-checks that the caller is a signed-in parent;
 * the database (RLS) enforces ownership a second time.
 */
const t = getMessages().account.children;
/** restrict_violation (on delete restrict) and foreign_key_violation. */
const REFERENCED_ROW_CODES = new Set(["23001", "23503"]);

async function asParent<T>(next: string, fn: (parentId: string) => Promise<T>): Promise<T> {
  const user = await requireUser({ roles: ["parent"], next });
  return fn(user.id);
}

function asUser<T>(parentId: string, fn: Parameters<typeof withScope<T>>[1]): Promise<T> {
  return withScope<T>({ kind: "user", userId: parentId }, fn);
}

export function getMyChildren(): Promise<Child[]> {
  return asParent("/account/children", (parentId) =>
    asUser(parentId, (tx) => repository.listChildren(tx, parentId)),
  );
}

export function addChild(input: ChildInput): Promise<Child> {
  return asParent("/account/children", (parentId) =>
    asUser(parentId, async (tx) => {
      if ((await repository.countChildren(tx, parentId)) >= MAX_CHILDREN_PER_PARENT) {
        throw new AppError("BUSINESS_RULE_VIOLATION", "Children limit reached", {
          userMessage: t.limitReached(MAX_CHILDREN_PER_PARENT),
        });
      }
      return repository.insertChild(tx, parentId, input);
    }),
  );
}

export function updateChild(childId: string, input: ChildInput): Promise<void> {
  return asParent("/account/children", (parentId) =>
    asUser(parentId, async (tx) => {
      if (!(await repository.updateChild(tx, parentId, childId, input))) {
        throw new AppError("NOT_FOUND", "Child not found", { userMessage: t.notFound });
      }
    }),
  );
}

export function removeChild(childId: string): Promise<void> {
  return asParent("/account/children", async (parentId) => {
    try {
      const deleted = await asUser(parentId, (tx) => repository.deleteChild(tx, parentId, childId));
      if (!deleted) throw new AppError("NOT_FOUND", "Child not found", { userMessage: t.notFound });
    } catch (error) {
      // Bookings keep a reference to the child (on delete restrict): history must survive.
      if (REFERENCED_ROW_CODES.has(String((error as { code?: unknown }).code))) {
        throw new AppError("BUSINESS_RULE_VIOLATION", "Child has bookings", {
          userMessage: t.hasBookings,
          cause: error,
        });
      }
      throw error;
    }
  });
}

export function getMyParentSettings(): Promise<ParentSettings> {
  return asParent("/account", (parentId) =>
    asUser(parentId, async (tx) => (await repository.findParentSettings(tx, parentId)) ?? { citySlug: null }),
  );
}

export function updateMyCity(citySlug: string | null): Promise<void> {
  return asParent("/account", (parentId) =>
    asUser(parentId, (tx) => repository.updateParentCity(tx, parentId, citySlug)),
  );
}
