import "server-only";
import type { DbExecutor } from "@/lib/db";
import type { Child, ParentSettings } from "../types";

/**
 * Parent data, always queried AS the parent (user scope): RLS policy
 * `children_parent_all` limits every statement to the caller's own children.
 */
interface ChildRow {
  id: string;
  first_name: string;
  birth_date: string;
}

const toChild = (row: ChildRow): Child => ({
  id: row.id,
  firstName: row.first_name,
  birthDate: row.birth_date,
});

export async function listChildren(tx: DbExecutor, parentId: string): Promise<Child[]> {
  const rows = await tx.query<ChildRow>(
    "select id, first_name, birth_date from public.children where parent_id = $1 order by birth_date, created_at",
    [parentId],
  );
  return rows.map(toChild);
}

export async function countChildren(tx: DbExecutor, parentId: string): Promise<number> {
  const [row] = await tx.query<{ total: number }>(
    "select count(*)::int as total from public.children where parent_id = $1",
    [parentId],
  );
  return row?.total ?? 0;
}

export async function insertChild(
  tx: DbExecutor,
  parentId: string,
  input: { firstName: string; birthDate: string },
): Promise<Child> {
  const [row] = await tx.query<ChildRow>(
    `insert into public.children (parent_id, first_name, birth_date) values ($1, $2, $3)
     returning id, first_name, birth_date`,
    [parentId, input.firstName, input.birthDate],
  );
  if (!row) throw new Error("Child insert returned no row");
  return toChild(row);
}

/** Returns false when no such child belongs to the parent. */
export async function updateChild(
  tx: DbExecutor,
  parentId: string,
  childId: string,
  input: { firstName: string; birthDate: string },
): Promise<boolean> {
  const rows = await tx.query<{ id: string }>(
    `update public.children set first_name = $3, birth_date = $4
     where id = $2 and parent_id = $1 returning id`,
    [parentId, childId, input.firstName, input.birthDate],
  );
  return rows.length > 0;
}

/** Returns false when no such child belongs to the parent. Throws 23001 (restrict) if bookings reference it. */
export async function deleteChild(tx: DbExecutor, parentId: string, childId: string): Promise<boolean> {
  const rows = await tx.query<{ id: string }>(
    "delete from public.children where id = $2 and parent_id = $1 returning id",
    [parentId, childId],
  );
  return rows.length > 0;
}

export async function findParentSettings(tx: DbExecutor, parentId: string): Promise<ParentSettings | null> {
  const [row] = await tx.query<{ city_slug: string | null }>(
    `select l.slug as city_slug
       from public.parent_profiles p
       left join public.locations l on l.id = p.location_id
      where p.user_id = $1`,
    [parentId],
  );
  return row ? { citySlug: row.city_slug } : null;
}

/** Sets the home town (null clears it). Unknown/inactive slugs clear it too. */
export async function updateParentCity(
  tx: DbExecutor,
  parentId: string,
  citySlug: string | null,
): Promise<void> {
  await tx.query(
    `update public.parent_profiles
        set location_id = (select id from public.locations where slug = $2 and is_active)
      where user_id = $1`,
    [parentId, citySlug],
  );
}
