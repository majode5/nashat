import { cn } from "@/utils/cn";
import type { CourseListItem } from "../types";
import { CourseCard } from "./course-card";

export interface CourseGridProps {
  courses: readonly CourseListItem[];
  /** Number of leading cards whose covers load eagerly. */
  priorityCount?: number;
  className?: string;
}

/** Responsive grid of course cards (1 → 2 → 3 columns). */
export function CourseGrid({ courses, priorityCount = 0, className }: CourseGridProps) {
  return (
    <ul className={cn("grid gap-5 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {courses.map((course, index) => (
        <li key={course.id} className="flex">
          <CourseCard course={course} priority={index < priorityCount} className="w-full" />
        </li>
      ))}
    </ul>
  );
}
