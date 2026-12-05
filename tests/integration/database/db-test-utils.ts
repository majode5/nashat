/**
 * Helpers for database integration tests.
 *
 * Tests run against a disposable database prepared by `npm run test:db`
 * (scripts/db/verify-local.sh). Each test runs inside a transaction that is
 * rolled back, so tests are isolated and leave no data behind.
 */
import { Client } from "pg";

export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

export async function connect(): Promise<Client> {
  const client = new Client({ connectionString: TEST_DATABASE_URL });
  await client.connect();
  return client;
}

/** Runs `fn` inside a transaction that is always rolled back. */
export async function inRollbackTransaction(client: Client, fn: () => Promise<void>): Promise<void> {
  await client.query("begin");
  try {
    await fn();
  } finally {
    await client.query("rollback");
  }
}

/**
 * Executes SQL that is expected to fail, inside a savepoint so the surrounding
 * transaction stays usable. Resolves with the Postgres error.
 */
export async function expectDbError(
  client: Client,
  sql: string,
  params: unknown[] = [],
): Promise<{ code?: string; message: string }> {
  await client.query("savepoint expect_error");
  try {
    await client.query(sql, params);
  } catch (error) {
    await client.query("rollback to savepoint expect_error");
    return error as { code?: string; message: string };
  }
  await client.query("release savepoint expect_error");
  throw new Error(`Expected SQL to fail but it succeeded: ${sql}`);
}

/** Switches the current transaction to an API role, optionally as a signed-in user. */
export async function actAs(client: Client, role: "anon" | "authenticated", userId?: string): Promise<void> {
  await client.query(`set local role ${role}`);
  await client.query("select set_config('request.jwt.claims', $1, true)", [
    JSON.stringify(userId ? { sub: userId, role } : { role }),
  ]);
}

/** Returns to the privileged connection role (postgres). */
export async function actAsSystem(client: Client): Promise<void> {
  await client.query("reset role");
  await client.query("select set_config('request.jwt.claims', '', true)");
}

type Role = "parent" | "instructor" | "admin";

export async function createUser(client: Client, role: Role, fullName = "مستخدم تجريبي"): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    "insert into auth.users (email) values (gen_random_uuid() || '@test.local') returning id",
  );
  const id = rows[0]!.id;
  await client.query("insert into public.users (id, role, full_name) values ($1, $2, $3)", [
    id,
    role,
    fullName,
  ]);
  if (role === "parent") {
    await client.query("insert into public.parent_profiles (user_id) values ($1)", [id]);
  }
  if (role === "instructor") {
    await client.query(
      "insert into public.instructor_profiles (user_id, display_name, slug, status) values ($1, $2, $3, 'approved')",
      [id, fullName, `instructor-${id.slice(0, 8)}`],
    );
  }
  return id;
}

export async function referenceIds(client: Client): Promise<{ categoryId: string; locationId: string }> {
  const category = await client.query<{ id: string }>(
    "select id from public.categories where slug = 'swimming'",
  );
  const location = await client.query<{ id: string }>("select id from public.locations where slug = 'jatt'");
  return { categoryId: category.rows[0]!.id, locationId: location.rows[0]!.id };
}

/** Inserts a complete course (privileged) and returns its id. */
export async function createCompleteCourse(
  client: Client,
  instructorId: string,
  overrides: { status?: string; capacity?: number; price?: number } = {},
): Promise<string> {
  const { categoryId, locationId } = await referenceIds(client);
  const { rows } = await client.query<{ id: string }>(
    `insert into public.courses (
       instructor_id, category_id, location_id, title, description, min_age, max_age,
       price_agorot, start_date, end_date, sessions_count, capacity, cover_image_path, status
     ) values ($1, $2, $3, 'دورة سباحة للمبتدئين', 'وصف مفصل للدورة يكفي لتجاوز الحد الأدنى للطول.',
       6, 10, $4, current_date + 7, current_date + 70, 10, $5, 'courses/demo/cover.jpg', $6)
     returning id`,
    [
      instructorId,
      categoryId,
      locationId,
      overrides.price ?? 50000,
      overrides.capacity ?? 12,
      overrides.status ?? "published",
    ],
  );
  return rows[0]!.id;
}
