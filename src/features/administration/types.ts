import type { LocalizedText } from "@/types/common";
import type { InstructorStatus, RefundAttentionStatus, UserRole } from "./domain/admin";

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AdminOverview {
  pendingInstructors: number;
  pendingCourses: number;
  refundsNeedingAttention: number;
  heldMessages: number;
  reportedReviews: number;
  parents: number;
  approvedInstructors: number;
  listedCourses: number;
  activeBookings: number;
  onlinePaymentsAgorot: number;
  commissionsAgorot: number;
  owedToInstructorsAgorot: number;
  owedByInstructorsAgorot: number;
  subscriptions: { trialing: number; active: number; pastDue: number };
}

export interface AdminInstructorRow {
  id: string;
  displayName: string;
  slug: string;
  kind: "individual" | "center";
  status: InstructorStatus;
  statusReason: string | null;
  email: string | null;
  phone: string | null;
  accountStatus: "active" | "suspended";
  cityName: LocalizedText | null;
  listedCourses: number;
  totalCourses: number;
  subscriptionStatus: string | null;
  planName: LocalizedText | null;
  createdAt: string;
  isDemo: boolean;
}

export interface AdminInstructorDetail extends AdminInstructorRow {
  headline: string | null;
  bio: string | null;
  yearsExperience: number | null;
  approvedAt: string | null;
  trialEndsAt: string | null;
  balanceAgorot: number;
  courses: { id: string; title: string; status: string; startDate: string | null }[];
}

export interface AdminCourseRow {
  id: string;
  title: string;
  status: string;
  statusReason: string | null;
  instructorId: string;
  instructorName: string;
  categoryName: LocalizedText | null;
  cityName: LocalizedText | null;
  startDate: string | null;
  endDate: string | null;
  priceAgorot: number | null;
  capacity: number | null;
  reservedSeats: number;
  submittedAt: string | null;
  isDemo: boolean;
}

export interface AdminCourseDetail extends AdminCourseRow {
  summary: string | null;
  description: string | null;
  minAge: number | null;
  maxAge: number | null;
  venueName: string | null;
  venueAddress: string | null;
  sessionsCount: number | null;
  coverImagePath: string | null;
  issues: string[];
  schedule: { day: number; start: string; end: string }[];
  bookingsCount: number;
  instructorStatus: InstructorStatus;
}

export interface AdminUserRow {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  role: UserRole;
  status: "active" | "suspended";
  createdAt: string;
  isDemo: boolean;
}

export interface AdminBookingRow {
  id: string;
  status: "pending" | "confirmed" | "rejected" | "canceled" | "completed";
  paymentStatus: string;
  paymentOption: "full_online" | "deposit_online" | "cash";
  childName: string;
  parentName: string;
  courseId: string;
  courseTitle: string;
  instructorName: string;
  priceAgorot: number;
  paidOnlineAgorot: number;
  refundedAgorot: number;
  createdAt: string;
}

export interface LedgerSummary {
  onlinePayments: number;
  commissions: number;
  refunds: number;
  payouts: number;
  adjustments: number;
}

export interface InstructorBalance {
  instructorId: string;
  displayName: string;
  balanceAgorot: number;
  lastPayoutAt: string | null;
  isDemo: boolean;
}

export interface RefundNeedingAttention {
  id: string;
  status: RefundAttentionStatus;
  amountAgorot: number;
  failureReason: string | null;
  createdAt: string;
  bookingId: string;
  courseTitle: string;
  parentName: string;
  childName: string;
}

export interface SettlementRow {
  id: string;
  instructorName: string;
  periodStart: string;
  periodEnd: string;
  netPayoutAgorot: number;
  reference: string | null;
  paidAt: string | null;
}

export interface AdminFinance {
  totals: LedgerSummary;
  balances: InstructorBalance[];
  refunds: RefundNeedingAttention[];
  settlements: SettlementRow[];
}

export interface AdminCategory {
  id: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText | null;
  icon: string;
  sortOrder: number;
  isActive: boolean;
  usage: number;
}

export interface AdminRegion {
  id: string;
  slug: string;
  name: LocalizedText;
  sortOrder: number;
  isActive: boolean;
  activeCities: number;
}

export interface AdminLocation {
  id: string;
  regionId: string;
  slug: string;
  name: LocalizedText;
  latitude: number | null;
  longitude: number | null;
  sortOrder: number;
  isActive: boolean;
  usage: number;
}

export interface AdminPlan {
  id: string;
  code: string;
  name: LocalizedText;
  description: LocalizedText | null;
  monthlyPriceAgorot: number;
  maxActiveCourses: number | null;
  sortOrder: number;
  isActive: boolean;
  subscribers: number;
}

export interface AdminAddon {
  id: string;
  code: string;
  name: LocalizedText;
  description: LocalizedText | null;
  monthlyPriceAgorot: number;
  isActive: boolean;
}

export interface AdminSetting {
  key: string;
  value: unknown;
  updatedAt: string;
}

export interface AuditEntry {
  id: number;
  actorName: string | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  before: unknown;
  after: unknown;
  metadata: Record<string, unknown>;
  createdAt: string;
}
