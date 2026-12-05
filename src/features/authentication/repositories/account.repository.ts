import "server-only";
import type { DbExecutor } from "@/lib/db";
import type { AccountStatus, UserRole } from "../types";

export interface AccountRecord {
  id: string;
  role: UserRole;
  status: AccountStatus;
  fullName: string;
  email: string | null;
  phone: string | null;
  isDemo: boolean;
  deleted: boolean;
}

interface AccountRow {
  id: string;
  role: UserRole;
  status: AccountStatus;
  full_name: string;
  email: string | null;
  phone: string | null;
  is_demo: boolean;
  deleted: boolean;
}

/** The caller's own account row (RLS: users_read allows reading yourself). */
export async function findAccountById(tx: DbExecutor, userId: string): Promise<AccountRecord | null> {
  const rows = await tx.query<AccountRow>(
    `select id, role, status, full_name, email, phone, is_demo, deleted_at is not null as deleted
     from public.users where id = $1`,
    [userId],
  );
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    role: row.role,
    status: row.status,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    isDemo: row.is_demo,
    deleted: row.deleted,
  };
}

/** Updates the caller's own name/phone (RLS: users_update_self; guard trigger protects the rest). */
export async function updateOwnProfile(
  tx: DbExecutor,
  userId: string,
  input: { fullName: string; phone: string | null },
): Promise<void> {
  await tx.query("update public.users set full_name = $2, phone = $3 where id = $1", [
    userId,
    input.fullName,
    input.phone,
  ]);
}

/** Sets the caller's own phone number (RLS: users_update_self). */
export async function updateOwnPhone(tx: DbExecutor, userId: string, phone: string): Promise<void> {
  await tx.query("update public.users set phone = $2 where id = $1", [userId, phone]);
}
