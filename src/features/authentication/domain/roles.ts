import type { SelfServiceRole, UserRole } from "../types";

export const SELF_SERVICE_ROLES = ["parent", "instructor"] as const satisfies readonly SelfServiceRole[];

export function isSelfServiceRole(value: unknown): value is SelfServiceRole {
  return value === "parent" || value === "instructor";
}

/** Whether `role` is one of `allowed` (an empty list allows every role). */
export function hasRole(role: UserRole, allowed: readonly UserRole[] | undefined): boolean {
  return !allowed || allowed.length === 0 || allowed.includes(role);
}
