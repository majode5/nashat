/**
 * Stage 4 repositories against the embedded database (same migrations and
 * demo seed as production): the SQL the instructor dashboard runs, as the
 * signed-in instructor, under row-level security.
 */
import type { CourseEditorInput } from "@/features/courses";
import { instructorCourses as courses, mapCourseDbError } from "@/features/courses/server";
import {
  mapSubscriptionError,
  subscriptionsRepository as subscriptions,
} from "@/features/subscriptions/server";
import type { AppError } from "@/lib/errors";
import { todayIsoDate } from "@/utils/format";
import { asScope, demoId } from "../support/embedded-db";

const asInstructor = <T>(n: number, fn: Parameters<typeof asScope<T>>[1]) =>
  asScope<T>({ kind: "user", userId: demoId(n) }, fn);

/** Resolves to the mapped error, or null if the call succeeded. */
const failure = (promise: Promise<unknown>, map: (error: unknown) => AppError | null) =>
  promise.then(() => null, map);

const addDays = (days: number) => {
  const date = new Date(`${todayIsoDate()}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const completeInput: CourseEditorInput = {
  title: "ورشة فخار للأطفال",
  summary: "نصنع أواني صغيرة من الطين",
  description: "ورشة عملية نتعرّف فيها على الطين ونصنع قطعًا فنية صغيرة نأخذها للبيت.",
  category: "drawing-arts",
  city: "zemer",
  venueName: undefined,
  venueAddress: undefined,
  minAge: 6,
  maxAge: 10,
  price: 30000,
  capacity: 10,
  startDate: addDays(7),
  endDate: addDays(35),
  sessionsCount: 5,
  schedule: [{ day: 2, start: "16:00", end: "17:30" }],
  bookingEnabled: false,
  allowCash: false,
};

async function createCourse(n: number, input: CourseEditorInput, cover: string | null): Promise<string> {
  return asInstructor(n, async (tx) => {
    const { categoryId, locationId } = await courses.resolveCatalogIds(tx, input.category, input.city);
    const id = await courses.insertOwnCourse(tx, demoId(n), {
      input,
      categoryId,
      locationId,
      sessionsCount: input.sessionsCount ?? null,
      coverPath: cover,
    });
    await courses.replaceSchedule(tx, id, input.schedule);
    return id;
  });
}

describe("instructor course management (embedded database)", () => {
  it("lists only the instructor's own courses with their missing requirements", async () => {
    const list = await asInstructor(108, (tx) => courses.listOwnCourses(tx, demoId(108)));
    expect(list.map((course) => course.title)).toContain("كاراتيه — حزام أصفر (مسودة)");
    const draft = list.find((course) => course.status === "draft")!;
    expect(draft.issues).toEqual(expect.arrayContaining(["price", "dates", "cover", "schedule"]));
    expect(
      list.filter((course) => course.status === "published").every((course) => course.issues.length === 0),
    ).toBe(true);

    const foreign = await asInstructor(108, (tx) => courses.findOwnCourse(tx, demoId(108), demoId(1001)));
    expect(foreign).toBeNull();
  });

  it("saves a draft with its schedule and submits it for approval", async () => {
    const id = await createCourse(109, completeInput, "demo/covers/drawing-arts.svg");
    const course = await asInstructor(109, (tx) => courses.findOwnCourse(tx, demoId(109), id));
    expect(course).toMatchObject({ status: "draft", priceAgorot: 30000, citySlug: "zemer", issues: [] });
    expect(course?.schedule).toEqual([{ day: 2, start: "16:00", end: "17:30" }]);

    const status = await asInstructor(109, (tx) => courses.submitOwnCourse(tx, id));
    expect(status).toBe("pending_approval");
  });

  it("refuses incomplete submissions and the plan limit with Arabic messages", async () => {
    const incomplete = await createCourse(109, { ...completeInput, schedule: [] }, null);
    const missing = await failure(
      asInstructor(109, (tx) => courses.submitOwnCourse(tx, incomplete)),
      mapCourseDbError,
    );
    expect(missing?.details?.issues).toEqual(["cover", "schedule"]);
    expect(missing?.details?.fieldErrors).toMatchObject({
      cover: expect.any(String),
      schedule: expect.any(String),
    });

    // Demo instructor 111 is on Basic (1 listed course) and already lists one.
    const extra = await createCourse(111, completeInput, "demo/covers/dabke-dance.svg");
    const limit = await failure(
      asInstructor(111, (tx) => courses.submitOwnCourse(tx, extra)),
      mapCourseDbError,
    );
    expect(limit?.userMessage).toContain("الحد الأقصى لباقتك (1");
  });

  it("returns an edited listed course to draft when it becomes incomplete", async () => {
    const course = await asInstructor(104, (tx) => courses.findOwnCourse(tx, demoId(104), demoId(1007)));
    expect(course?.status).toBe("published");
    await asInstructor(104, async (tx) => {
      const { categoryId, locationId } = await courses.resolveCatalogIds(tx, "horse-riding", "jatt");
      await courses.updateOwnCourse(
        tx,
        demoId(1007),
        {
          input: { ...completeInput, price: undefined },
          categoryId,
          locationId,
          sessionsCount: 5,
          coverPath: course!.coverPath,
        },
        "draft",
      );
    });
    const after = await asInstructor(104, (tx) => courses.findOwnCourse(tx, demoId(104), demoId(1007)));
    expect(after).toMatchObject({ status: "draft", priceAgorot: null, issues: ["price"] });
  });

  it("reads and changes the subscription through the database functions", async () => {
    const trial = await asInstructor(110, (tx) => subscriptions.findLatestSubscription(tx, demoId(110)));
    expect(trial).toMatchObject({ status: "trialing", bookingAddonActive: true, plan: { code: "standard" } });

    const plans = await asInstructor(110, (tx) => subscriptions.listActivePlans(tx));
    expect(plans.map((plan) => [plan.code, plan.maxActiveCourses, plan.monthlyPriceAgorot])).toEqual([
      ["basic", 1, 1000],
      ["standard", 5, 2000],
      ["unlimited", null, 3000],
    ]);

    const tooSmall = await failure(
      asInstructor(110, (tx) => subscriptions.changePlan(tx, "basic")),
      mapSubscriptionError,
    );
    expect(tooSmall?.userMessage).toContain("لديك 3 دورات منشورة");

    await asInstructor(110, (tx) => subscriptions.changePlan(tx, "unlimited"));
    await asInstructor(110, (tx) => subscriptions.setBookingAddon(tx, false));
    const after = await asInstructor(110, (tx) => subscriptions.findLatestSubscription(tx, demoId(110)));
    expect(after).toMatchObject({ plan: { code: "unlimited" }, bookingAddonActive: false });

    const used = await failure(
      asInstructor(110, (tx) => subscriptions.startTrial(tx, "basic", false)),
      mapSubscriptionError,
    );
    expect(used?.userMessage).toBe("استخدمت الفترة التجريبية من قبل.");
  });
});
