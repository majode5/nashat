/**
 * Account provisioning trigger, guards and row-level security for the
 * Stage 3 account tables, on the embedded database (real migrations).
 */
import { asScope, demoId } from "../support/embedded-db";

const system = { kind: "system" } as const;
const as = (userId: string) => ({ kind: "user", userId }) as const;

async function createAuthUser(email: string, meta: Record<string, unknown>): Promise<string> {
  const [row] = await asScope(system, (tx) =>
    tx.query<{ id: string }>(
      "insert into auth.users (email, raw_user_meta_data) values ($1, $2::jsonb) returning id",
      [email, JSON.stringify(meta)],
    ),
  );
  return row!.id;
}

describe("account provisioning trigger", () => {
  it("creates a parent account with its city", async () => {
    const id = await createAuthUser("Parent.One@Example.com", {
      full_name: " هالة ",
      role: "parent",
      phone: "+972501112233",
      location_slug: "jatt",
    });
    const [user] = await asScope(system, (tx) =>
      tx.query<{ role: string; full_name: string; email: string; city: string | null }>(
        `select u.role, u.full_name, u.email, l.slug as city
           from public.users u
           join public.parent_profiles p on p.user_id = u.id
           left join public.locations l on l.id = p.location_id
          where u.id = $1`,
        [id],
      ),
    );
    expect(user).toEqual({
      role: "parent",
      full_name: "هالة",
      email: "parent.one@example.com",
      city: "jatt",
    });
  });

  it("never grants the admin role from sign-up metadata", async () => {
    const id = await createAuthUser("sneaky@example.com", { full_name: "متسلل", role: "admin" });
    const [user] = await asScope(system, (tx) =>
      tx.query<{ role: string }>("select role from public.users where id = $1", [id]),
    );
    expect(user?.role).toBe("parent");
  });

  it("creates a pending instructor profile with a generated slug", async () => {
    const id = await createAuthUser("center@example.com", {
      full_name: "أحمد",
      role: "instructor",
      instructor_kind: "center",
      display_name: "مركز النجوم",
    });
    const [profile] = await asScope(system, (tx) =>
      tx.query<{ kind: string; display_name: string; status: string; slug: string }>(
        "select kind, display_name, status, slug from public.instructor_profiles where user_id = $1",
        [id],
      ),
    );
    expect(profile).toMatchObject({ kind: "center", display_name: "مركز النجوم", status: "pending" });
    expect(profile?.slug).toMatch(/^coach-[0-9a-f]{8}$/);
  });

  it("ignores auth users created without sign-up metadata", async () => {
    const id = await createAuthUser("dashboard@example.com", {});
    const rows = await asScope(system, (tx) => tx.query("select 1 from public.users where id = $1", [id]));
    expect(rows).toHaveLength(0);
  });

  it("keeps public.users.email in step with the login e-mail", async () => {
    const id = await createAuthUser("old@example.com", { full_name: "تغيير" });
    await asScope(system, (tx) =>
      tx.query("update auth.users set email = 'New@Example.com' where id = $1", [id]),
    );
    const [user] = await asScope(system, (tx) =>
      tx.query<{ email: string }>("select email from public.users where id = $1", [id]),
    );
    expect(user?.email).toBe("new@example.com");
  });
});

describe("account guards", () => {
  const parent = demoId(201);

  it("lets users edit their name and phone, but not their e-mail or role", async () => {
    await asScope(as(parent), (tx) =>
      tx.query("update public.users set full_name = 'منى ع.', phone = '+972501234567' where id = $1", [
        parent,
      ]),
    );
    await expect(
      asScope(as(parent), (tx) =>
        tx.query("update public.users set email = 'victim@example.com' where id = $1", [parent]),
      ),
    ).rejects.toThrow(/e-mail/);
    await expect(
      asScope(as(parent), (tx) => tx.query("update public.users set role = 'admin' where id = $1", [parent])),
    ).rejects.toThrow();
  });

  it("isolates children between parents", async () => {
    const other = demoId(202);
    const [child] = await asScope(as(parent), (tx) =>
      tx.query<{ id: string }>(
        "insert into public.children (parent_id, first_name, birth_date) values ($1, 'تجربة', '2019-05-05') returning id",
        [parent],
      ),
    );
    const seenByOther = await asScope(as(other), (tx) =>
      tx.query("select 1 from public.children where id = $1", [child!.id]),
    );
    expect(seenByOther).toHaveLength(0);
    const deletedByOther = await asScope(as(other), (tx) =>
      tx.query("delete from public.children where id = $1 returning id", [child!.id]),
    );
    expect(deletedByOther).toHaveLength(0);
    await expect(
      asScope(as(other), (tx) =>
        tx.query(
          "insert into public.children (parent_id, first_name, birth_date) values ($1, 'x', '2019-05-05')",
          [parent],
        ),
      ),
    ).rejects.toThrow();
  });

  it("refuses to delete a child referenced by bookings", async () => {
    const [booked] = await asScope(system, (tx) =>
      tx.query<{ child_id: string; parent_id: string }>(
        "select child_id, parent_id from public.bookings limit 1",
      ),
    );
    expect(booked).toBeDefined();
    await expect(
      asScope(as(booked!.parent_id), (tx) =>
        tx.query("delete from public.children where id = $1", [booked!.child_id]),
      ),
    ).rejects.toMatchObject({ code: "23001" }); // restrict_violation
  });

  it("lets instructors edit their profile but not approve themselves", async () => {
    const pending = demoId(112);
    await asScope(as(pending), (tx) =>
      tx.query("update public.instructor_profiles set headline = 'جديد' where user_id = $1", [pending]),
    );
    await expect(
      asScope(as(pending), (tx) =>
        tx.query("update public.instructor_profiles set status = 'approved' where user_id = $1", [pending]),
      ),
    ).rejects.toThrow(/administrators/);
  });
});

describe("rate limiter", () => {
  it("allows up to the limit within a window", async () => {
    const bucket = `test:${Date.now()}`;
    const results: boolean[] = [];
    for (let i = 0; i < 3; i += 1) {
      const [row] = await asScope(system, (tx) =>
        tx.query<{ allowed: boolean }>("select public.consume_rate_limit($1, 2, 600) as allowed", [bucket]),
      );
      results.push(row!.allowed);
    }
    expect(results).toEqual([true, true, false]);
  });

  it("is not callable through the public API roles", async () => {
    await expect(
      asScope({ kind: "public" }, (tx) => tx.query("select public.consume_rate_limit('x', 1, 60)")),
    ).rejects.toThrow(/permission denied/);
    await expect(
      asScope({ kind: "public" }, (tx) => tx.query("select * from public.rate_limit_hits")),
    ).rejects.toThrow(/permission denied/);
  });
});
