import type { UserRole } from "@/types/common";

export type { UserRole };

/** Roles a visitor can choose when signing up. Administrators are never self-service. */
export type SelfServiceRole = Exclude<UserRole, "admin">;

export type AccountStatus = "active" | "suspended";

/** The signed-in account, as resolved on the server for each request. */
export interface CurrentUser {
  readonly id: string;
  readonly role: UserRole;
  readonly fullName: string;
  readonly email: string | null;
  readonly phone: string | null;
  readonly isDemo: boolean;
}
