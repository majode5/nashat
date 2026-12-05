/**
 * Access control: row-level security policies and privilege guard triggers.
 * Requires TEST_DATABASE_URL (run with `npm run test:db`).
 */
import type { Client } from "pg";
import {
  TEST_DATABASE_URL,
  actAs,
  actAsSystem,
  connect,
  createCompleteCourse,
  createUser,
  expectDbError,
  inRollbackTransaction,
} from "./db-test-utils";

describe.skipIf(!TEST_DATABASE_URL)("database access control", () => {
  let client: Client;

  beforeAll(async () => {
    client = await connect();
  });
  afterAll(async () => {
    await client?.end();
  });

  it("shows anonymous visitors published courses only", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      const publishedId = await createCompleteCourse(client, instructorId, { status: "published" });
      const draftId = await createCompleteCourse(client, instructorId, { status: "draft" });

      await actAs(client, "anon");
      const { rows } = await client.query<{ id: string }>(
        "select id from public.courses where id = any($1)",
        [[publishedId, draftId]],
      );
      expect(rows.map((r) => r.id)).toEqual([publishedId]);

      const categories = await client.query("select count(*)::int as count from public.categories");
      expect(categories.rows[0].count).toBe(16);
    });
  });

  it("denies anonymous visitors any access to private and financial tables", async () => {
    await inRollbackTransaction(client, async () => {
      await actAs(client, "anon");
      for (const table of [
        "users",
        "bookings",
        "payments",
        "financial_ledger_entries",
        "audit_logs",
        "messages",
      ]) {
        const error = await expectDbError(client, `select * from public.${table} limit 1`);
        expect(error.code).toBe("42501");
      }
    });
  });

  it("lets users edit their own name but never their own role", async () => {
    await inRollbackTransaction(client, async () => {
      const parentId = await createUser(client, "parent");
      const otherId = await createUser(client, "parent");
      await actAs(client, "authenticated", parentId);

      await client.query("update public.users set full_name = 'اسم جديد' where id = $1", [parentId]);
      const escalate = await expectDbError(client, "update public.users set role = 'admin' where id = $1", [
        parentId,
      ]);
      expect(escalate.code).toBe("42501");

      const others = await client.query("select id from public.users where id = $1", [otherId]);
      expect(others.rowCount).toBe(0);
    });
  });

  it("keeps parents' children private from unrelated instructors", async () => {
    await inRollbackTransaction(client, async () => {
      const parentId = await createUser(client, "parent");
      const instructorId = await createUser(client, "instructor");
      await actAs(client, "authenticated", parentId);
      await client.query(
        "insert into public.children (parent_id, first_name, birth_date) values ($1, 'آدم', '2019-05-05')",
        [parentId],
      );
      await actAsSystem(client);
      await actAs(client, "authenticated", instructorId);
      const visible = await client.query("select id from public.children");
      expect(visible.rowCount).toBe(0);
    });
  });

  it("lets instructors create drafts but not self-publish or edit system fields", async () => {
    await inRollbackTransaction(client, async () => {
      const instructorId = await createUser(client, "instructor");
      await actAs(client, "authenticated", instructorId);

      const selfPublished = await expectDbError(
        client,
        "insert into public.courses (instructor_id, title, status) values ($1, 'دورة', 'published')",
        [instructorId],
      );
      expect(selfPublished.code).toBe("42501");

      const draft = await client.query<{ id: string }>(
        "insert into public.courses (instructor_id, title) values ($1, 'دورة جديدة') returning id",
        [instructorId],
      );
      const draftId = draft.rows[0]!.id;

      const publish = await expectDbError(
        client,
        "update public.courses set status = 'published' where id = $1",
        [draftId],
      );
      expect(publish.code).toBe("42501");

      const seats = await expectDbError(
        client,
        "update public.courses set reserved_seats = 1 where id = $1",
        [draftId],
      );
      expect(seats.code).toBe("42501");

      await client.query("update public.courses set status = 'archived' where id = $1", [draftId]);
    });
  });

  it("blocks instructors from modifying other instructors' courses", async () => {
    await inRollbackTransaction(client, async () => {
      const ownerId = await createUser(client, "instructor");
      const intruderId = await createUser(client, "instructor");
      const courseId = await createCompleteCourse(client, ownerId);
      await actAs(client, "authenticated", intruderId);
      const result = await client.query("update public.courses set title = 'مخترق' where id = $1", [
        courseId,
      ]);
      expect(result.rowCount).toBe(0);
    });
  });

  it("prevents instructors from approving themselves", async () => {
    await inRollbackTransaction(client, async () => {
      const { rows } = await client.query<{ id: string }>(
        "insert into auth.users (email) values ('pending@test.local') returning id",
      );
      const userId = rows[0]!.id;
      await client.query(
        "insert into public.users (id, role, full_name) values ($1, 'instructor', 'مدرب جديد')",
        [userId],
      );
      await actAs(client, "authenticated", userId);
      await client.query(
        "insert into public.instructor_profiles (user_id, display_name, slug) values ($1, 'مدرب جديد', 'new-coach')",
        [userId],
      );
      const approve = await expectDbError(
        client,
        "update public.instructor_profiles set status = 'approved' where user_id = $1",
        [userId],
      );
      expect(approve.code).toBe("42501");
    });
  });

  it("restricts reference data and settings changes to administrators", async () => {
    await inRollbackTransaction(client, async () => {
      const parentId = await createUser(client, "parent");
      const adminId = await createUser(client, "admin");

      await actAs(client, "authenticated", parentId);
      const insertCategory = await expectDbError(
        client,
        `insert into public.categories (slug, name) values ('hack', '{"ar": "اختراق"}')`,
      );
      expect(insertCategory.code).toBe("42501");
      const changeSetting = await client.query(
        "update public.platform_settings set value = '0' where key = 'billing.commission_rate_bps'",
      );
      expect(changeSetting.rowCount).toBe(0);

      await actAsSystem(client);
      await actAs(client, "authenticated", adminId);
      const adminChange = await client.query(
        "update public.platform_settings set value = '1200' where key = 'billing.commission_rate_bps'",
      );
      expect(adminChange.rowCount).toBe(1);
    });
  });
});
