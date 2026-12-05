/**
 * The embedded database (used when DATABASE_URL is unset) must behave like
 * production: same schema, RLS enforced per scope, demo data loaded.
 */
import { asPublic, asScope, demoId } from "../support/embedded-db";

describe("embedded database", () => {
  it("serves the public catalog to anonymous visitors", async () => {
    const [row] = await asPublic((tx) =>
      tx.query<{ role: string; categories: number; listings: number }>(
        `select current_user as role,
                (select count(*) from public.categories) as categories,
                (select count(*) from public.public_course_listings) as listings`,
      ),
    );
    expect(row).toEqual({ role: "anon", categories: 16, listings: 28 });
  });

  it("denies anonymous visitors access to private tables", async () => {
    await expect(asPublic((tx) => tx.query("select * from public.bookings"))).rejects.toThrow(
      /permission denied/,
    );
  });

  it("identifies signed-in users through auth.uid()", async () => {
    const parentId = demoId(201);
    const [row] = await asScope({ kind: "user", userId: parentId }, (tx) =>
      tx.query<{ uid: string; role: string; ownBookings: number; allBookings: number }>(
        `select auth.uid()::text as uid, current_user as role,
                (select count(*) from public.bookings where parent_id = auth.uid()) as "ownBookings",
                (select count(*) from public.bookings) as "allBookings"`,
      ),
    );
    expect(row?.uid).toBe(parentId);
    expect(row?.role).toBe("authenticated");
    // RLS: a parent sees only their own bookings.
    expect(row?.allBookings).toBe(row?.ownBookings);
    expect(row?.ownBookings).toBeGreaterThan(0);
  });

  it("returns dates as ISO strings and counts as numbers", async () => {
    const [row] = await asPublic((tx) =>
      tx.query<{ d: unknown; n: unknown; r: unknown }>(
        "select date '2026-12-05' as d, count(*) as n, 4.5::numeric(3,2) as r from public.categories",
      ),
    );
    expect(row).toEqual({ d: "2026-12-05", n: 16, r: 4.5 });
  });

  it("rolls back a failed transaction", async () => {
    await expect(
      asScope({ kind: "system" }, async (tx) => {
        await tx.query("update public.categories set sort_order = sort_order + 100");
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    const [row] = await asPublic((tx) =>
      tx.query<{ max: number }>("select max(sort_order) as max from public.categories"),
    );
    expect(row?.max).toBeLessThan(100);
  });
});
