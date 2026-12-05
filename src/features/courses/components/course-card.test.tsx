import { render, screen } from "@testing-library/react";
import type { CourseListItem } from "../types";
import { CourseCard } from "./course-card";

const course: CourseListItem = {
  id: "d0000000-0000-4000-8000-000000001001",
  title: "سباحة للمبتدئين",
  summary: null,
  minAge: 5,
  maxAge: 8,
  priceAgorot: 65_000,
  startDate: "2027-01-10",
  endDate: "2027-03-20",
  sessionsCount: 20,
  capacity: 10,
  seatsLeft: 7,
  status: "published",
  coverUrl: "/demo/covers/swimming.svg",
  category: { slug: "swimming", name: "سباحة", icon: "waves" },
  location: { slug: "baqa-al-gharbiyye", name: "باقة الغربية" },
  instructor: {
    id: "d0000000-0000-4000-8000-000000000101",
    slug: "mawj-swim",
    name: "مركز الموج للسباحة",
    kind: "center",
    avatarUrl: null,
    ratingAverage: 4.67,
    ratingCount: 3,
  },
  weeklySchedule: [
    { day: 0, start: "16:00", end: "16:45" },
    { day: 2, start: "16:00", end: "16:45" },
  ],
  isDemo: true,
};

describe("CourseCard", () => {
  it("shows the key facts and links to the course page", () => {
    render(<CourseCard course={course} />);
    expect(screen.getByRole("link", { name: course.title })).toHaveAttribute("href", `/courses/${course.id}`);
    expect(screen.getByText("650 ₪")).toBeInTheDocument();
    expect(screen.getByText("20 لقاءً")).toBeInTheDocument();
    expect(screen.getByText("الأحد، الثلاثاء")).toBeInTheDocument();
    expect(screen.getByText("4.7")).toBeInTheDocument();
    expect(screen.getByText("بيانات تجريبية")).toBeInTheDocument();
    expect(screen.getByText("بقي 7 أماكن")).toBeInTheDocument();
  });

  it("marks full courses", () => {
    render(<CourseCard course={{ ...course, seatsLeft: 0, status: "full", isDemo: false }} />);
    expect(screen.getByText("اكتمل العدد")).toBeInTheDocument();
    expect(screen.queryByText("بيانات تجريبية")).not.toBeInTheDocument();
  });
});
