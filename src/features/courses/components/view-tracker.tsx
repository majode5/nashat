"use client";

import { useEffect, useRef } from "react";
import { recordCourseView } from "../actions/record-course-view";

/** Counts one view of a course page after it renders in the browser. */
export function ViewTracker({ courseId }: { courseId: string }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    void recordCourseView(courseId);
  }, [courseId]);
  return null;
}
