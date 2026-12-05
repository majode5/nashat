import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getMessages } from "@/i18n";
import {
  COURSE_STATUSES,
  COURSE_STATUS_TONES,
  countsTowardPlanLimit,
  isCourseStatus,
  isPubliclyListed,
  requiresPublicationData,
} from "./course-status";

describe("course status domain", () => {
  it("mirrors the course_status enum in the database migrations", () => {
    const sql = readFileSync(join(process.cwd(), "database/migrations/20261205000200_enums.sql"), "utf8");
    const enumBody = /create type public\.course_status as enum \(([^)]+)\)/.exec(sql)![1]!;
    const dbValues = [...enumBody.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    expect(dbValues).toEqual([...COURSE_STATUSES]);
  });

  it("lists only published and full courses publicly", () => {
    expect(COURSE_STATUSES.filter(isPubliclyListed)).toEqual(["published", "full"]);
  });

  it("counts only active published courses toward plan limits", () => {
    expect(COURSE_STATUSES.filter(countsTowardPlanLimit)).toEqual(["published", "full"]);
    expect(countsTowardPlanLimit("archived")).toBe(false);
    expect(countsTowardPlanLimit("draft")).toBe(false);
  });

  it("requires complete data for statuses covered by the DB publication constraint", () => {
    expect(COURSE_STATUSES.filter(requiresPublicationData)).toEqual([
      "pending_approval",
      "published",
      "full",
    ]);
  });

  it("has a label and tone for every status", () => {
    const labels = getMessages().courseStatus;
    for (const status of COURSE_STATUSES) {
      expect(labels[status]).toBeTruthy();
      expect(COURSE_STATUS_TONES[status]).toBeTruthy();
    }
  });

  it("narrows unknown values", () => {
    expect(isCourseStatus("published")).toBe(true);
    expect(isCourseStatus("deleted")).toBe(false);
    expect(isCourseStatus(3)).toBe(false);
  });
});
