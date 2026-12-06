/**
 * Stage 6 repositories against the embedded database (same migrations and
 * demo seed as production): the admin read models and the audited admin_*
 * functions, in the scope the real services use.
 */
import { adminRepository as admin, mapAdminError } from "@/features/administration/server";
import type { DbExecutor } from "@/lib/db/types";
import { asScope, demoId } from "../support/embedded-db";

const ADMIN = 100;
const as = <T>(n: number, fn: (tx: DbExecutor) => Promise<T>) =>
  asScope<T>({ kind: "user", userId: demoId(n) }, fn);
const asAdmin = <T>(fn: (tx: DbExecutor) => Promise<T>) => as(ADMIN, fn);
const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => null,
    (error) => mapAdminError(error),
  );
const page = { q: "", page: 1, pageSize: 25 };

describe("administration (embedded database)", () => {
  it("summarizes the platform for the overview", async () => {
    const overview = await asAdmin((tx) => admin.overview(tx));
    expect(overview.pendingInstructors).toBeGreaterThanOrEqual(1);
    expect(overview.pendingCourses).toBeGreaterThanOrEqual(1);
    expect(overview.parents).toBe(6);
    expect(overview.listedCourses).toBeGreaterThan(0);
  });

  it("refuses the admin functions to other roles", async () => {
    const error = await failure(
      as(201, (tx) => admin.setInstructorStatus(tx, demoId(112), "approved", null)),
    );
    expect(error?.code).toBe("FORBIDDEN");
  });

  it("approves a pending instructor and records it in the audit log", async () => {
    const pending = await asAdmin((tx) => admin.listInstructors(tx, { ...page, status: "pending" }));
    const target = pending.items[0]!;
    expect(target.status).toBe("pending");

    const noReason = await failure(
      asAdmin((tx) => admin.setInstructorStatus(tx, target.id, "rejected", null)),
    );
    expect(noReason?.details).toMatchObject({ fieldErrors: { reason: expect.any(String) } });

    await asAdmin((tx) => admin.setInstructorStatus(tx, target.id, "approved", null));
    const detail = await asAdmin((tx) => admin.getInstructor(tx, target.id));
    expect(detail).toMatchObject({ status: "approved" });
    expect(detail?.approvedAt).toBeTruthy();

    const audit = await asAdmin((tx) =>
      admin.listAudit(tx, { entityType: "instructor", entityId: target.id, page: 1, pageSize: 10 }),
    );
    expect(audit.items[0]).toMatchObject({ action: "instructor.approved", actorRole: "admin" });
  });

  it("moderates a pending course: reject back to draft with a reason", async () => {
    const pending = await asAdmin((tx) => admin.listCourses(tx, { ...page, statuses: ["pending_approval"] }));
    const course = await asAdmin((tx) => admin.getCourse(tx, pending.items[0]!.id));
    expect(course?.issues).toEqual([]);
    const status = await asAdmin((tx) => admin.moderateCourse(tx, course!.id, "reject", "أضف صورة أوضح"));
    expect(status).toBe("draft");
    expect(await asAdmin((tx) => admin.getCourse(tx, course!.id))).toMatchObject({
      status: "draft",
      statusReason: "أضف صورة أوضح",
    });
  });

  it("adds a city without code changes and blocks duplicate slugs", async () => {
    const [region] = await asAdmin((tx) => admin.listRegions(tx));
    const id = await asAdmin((tx) =>
      admin.saveLocation(tx, {
        id: null,
        regionId: region!.id,
        slug: "kafr-qara",
        name: { ar: "كفر قرع", en: "Kafr Qara" } as never,
        latitude: null,
        longitude: null,
        sortOrder: 40,
        isActive: true,
      }),
    );
    const locations = await asAdmin((tx) => admin.listLocations(tx));
    expect(locations.find((l) => l.id === id)).toMatchObject({ slug: "kafr-qara", isActive: true, usage: 0 });

    const duplicate = await failure(
      asAdmin((tx) =>
        admin.saveLocation(tx, {
          id: null,
          regionId: region!.id,
          slug: "kafr-qara",
          name: { ar: "مكرر" } as never,
          latitude: null,
          longitude: null,
          sortOrder: 0,
          isActive: true,
        }),
      ),
    );
    expect(duplicate?.details).toMatchObject({ fieldErrors: { slug: expect.any(String) } });

    // A city in use by listed courses can't be deactivated.
    const used = locations.find((l) => l.usage > 0)!;
    const inUse = await failure(
      asAdmin((tx) => admin.saveLocation(tx, { ...used, id: used.id, isActive: false })),
    );
    expect(inUse?.userMessage).toContain(String(used.usage));
  });

  it("updates a setting and lists it with the new value", async () => {
    await asAdmin((tx) => admin.updateSetting(tx, "billing.commission_rate_bps", 1200));
    const settings = await asAdmin((tx) => admin.listSettings(tx));
    expect(settings.find((s) => s.key === "billing.commission_rate_bps")?.value).toBe(1200);
    const types = await asAdmin((tx) => admin.auditEntityTypes(tx));
    expect(types).toContain("platform_setting");
    await asAdmin((tx) => admin.updateSetting(tx, "billing.commission_rate_bps", 1000));
  });

  it("records a payout of an instructor's positive balance", async () => {
    const balances = await asAdmin((tx) => admin.instructorBalances(tx));
    const owed = balances.find((b) => b.balanceAgorot > 0)!;
    expect(owed).toBeTruthy();
    const missingReference = await failure(
      asAdmin((tx) => admin.recordPayout(tx, owed.instructorId, "", null)),
    );
    expect(missingReference?.details).toMatchObject({ fieldErrors: { reference: expect.any(String) } });

    await asAdmin((tx) => admin.recordPayout(tx, owed.instructorId, "BANK-1", null));
    const after = await asAdmin((tx) => admin.instructorBalances(tx));
    expect(after.find((b) => b.instructorId === owed.instructorId)).toBeUndefined();
    const [settlement] = await asAdmin((tx) => admin.recentSettlements(tx));
    expect(settlement).toMatchObject({ netPayoutAgorot: owed.balanceAgorot, reference: "BANK-1" });

    const nothing = await failure(asAdmin((tx) => admin.recordPayout(tx, owed.instructorId, "BANK-2", null)));
    expect(nothing?.code).toBe("BUSINESS_RULE_VIOLATION");
  });

  it("an administrator can't suspend their own account", async () => {
    const error = await failure(asAdmin((tx) => admin.setAccountStatus(tx, demoId(ADMIN), "suspended", "x")));
    expect(error?.userMessage).toBeTruthy();
    const users = await asAdmin((tx) => admin.listUsers(tx, { ...page, role: "parent" }));
    expect(users.total).toBe(6);
  });
});
