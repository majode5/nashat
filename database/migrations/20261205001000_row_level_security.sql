-- =============================================================================
-- Migration: row-level security (RLS)
-- Every table has RLS enabled. Principle (see docs/ARCHITECTURE.md#security):
--   * Direct writes through the user's session are allowed ONLY for simple,
--     owner-scoped data (own account, own profile, own children, own course
--     drafts with their schedules/images).
--   * Anything with business rules (publishing, bookings, payments, reviews,
--     messages, subscriptions) is written by server services through
--     SECURITY DEFINER functions or the service role, added in later stages.
--   * `(select auth.uid())` is used so Postgres evaluates it once per query.
-- =============================================================================

-- Helper: does the signed-in user own the course?
create or replace function public.owns_course(target_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.courses c
    where c.id = target_course_id and c.instructor_id = auth.uid()
  );
$$;

-- Enable RLS everywhere ---------------------------------------------------------
alter table public.regions                         enable row level security;
alter table public.locations                       enable row level security;
alter table public.categories                      enable row level security;
alter table public.users                           enable row level security;
alter table public.parent_profiles                 enable row level security;
alter table public.children                        enable row level security;
alter table public.instructor_profiles             enable row level security;
alter table public.courses                         enable row level security;
alter table public.course_schedules                enable row level security;
alter table public.course_images                   enable row level security;
alter table public.course_daily_stats              enable row level security;
alter table public.subscription_plans              enable row level security;
alter table public.subscription_addons             enable row level security;
alter table public.platform_settings               enable row level security;
alter table public.instructor_subscriptions        enable row level security;
alter table public.instructor_subscription_addons  enable row level security;
alter table public.subscription_invoices           enable row level security;
alter table public.bookings                        enable row level security;
alter table public.payments                        enable row level security;
alter table public.commissions                     enable row level security;
alter table public.refunds                         enable row level security;
alter table public.instructor_settlements          enable row level security;
alter table public.financial_ledger_entries        enable row level security;
alter table public.conversations                   enable row level security;
alter table public.messages                        enable row level security;
alter table public.reviews                         enable row level security;
alter table public.notifications                   enable row level security;
alter table public.audit_logs                      enable row level security;

-- Anonymous visitors never touch private or financial tables, whatever the policies say.
revoke all on table
  public.users, public.parent_profiles, public.children, public.course_daily_stats,
  public.instructor_subscriptions, public.instructor_subscription_addons, public.subscription_invoices,
  public.bookings, public.payments, public.commissions, public.refunds, public.instructor_settlements,
  public.financial_ledger_entries, public.conversations, public.messages, public.notifications,
  public.audit_logs
from anon;

-- Reference data: public read of active rows, admin write --------------------
create policy regions_read on public.regions for select to anon, authenticated
  using (is_active or public.is_admin());
create policy regions_admin_write on public.regions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy locations_read on public.locations for select to anon, authenticated
  using (is_active or public.is_admin());
create policy locations_admin_write on public.locations for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy categories_read on public.categories for select to anon, authenticated
  using (is_active or public.is_admin());
create policy categories_admin_write on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy subscription_plans_read on public.subscription_plans for select to anon, authenticated
  using (is_active or public.is_admin());
create policy subscription_plans_admin_write on public.subscription_plans for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy subscription_addons_read on public.subscription_addons for select to anon, authenticated
  using (is_active or public.is_admin());
create policy subscription_addons_admin_write on public.subscription_addons for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy platform_settings_read on public.platform_settings for select to anon, authenticated
  using (is_public or public.is_admin());
create policy platform_settings_admin_write on public.platform_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Users -----------------------------------------------------------------------
-- Visible to: self, admins, and counterparties with a booking or conversation.
create policy users_read on public.users for select to authenticated
  using (
    id = (select auth.uid())
    or public.is_admin()
    or exists (
      select 1 from public.bookings b
      where b.parent_id = users.id and b.instructor_id = (select auth.uid())
    )
    or exists (
      select 1 from public.conversations c
      where (c.parent_id = users.id and c.instructor_id = (select auth.uid()))
         or (c.instructor_id = users.id and c.parent_id = (select auth.uid()))
    )
  );
-- Privileged columns are protected by the users_guard_privileged_columns trigger.
create policy users_update_self on public.users for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy users_admin_update on public.users for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Parent profiles & children ------------------------------------------------------
create policy parent_profiles_read on public.parent_profiles for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_admin()
    or exists (
      select 1 from public.bookings b
      where b.parent_id = parent_profiles.user_id and b.instructor_id = (select auth.uid())
    )
  );
create policy parent_profiles_insert_self on public.parent_profiles for insert to authenticated
  with check (user_id = (select auth.uid()) and public.current_user_role() = 'parent');
create policy parent_profiles_update_self on public.parent_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy children_parent_all on public.children for all to authenticated
  using (parent_id = (select auth.uid()))
  with check (parent_id = (select auth.uid()) and public.current_user_role() = 'parent');
create policy children_read_related on public.children for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.bookings b
      where b.child_id = children.id and b.instructor_id = (select auth.uid())
    )
  );

-- Instructor profiles -----------------------------------------------------------
-- Approval/rating columns are protected by instructor_profiles_guard_columns.
create policy instructor_profiles_read on public.instructor_profiles for select to anon, authenticated
  using (status = 'approved' or user_id = (select auth.uid()) or public.is_admin());
create policy instructor_profiles_insert_self on public.instructor_profiles for insert to authenticated
  with check (user_id = (select auth.uid()) and public.current_user_role() = 'instructor');
create policy instructor_profiles_update_self on public.instructor_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy instructor_profiles_admin_all on public.instructor_profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Courses -----------------------------------------------------------------------
-- Status transitions are protected by courses_guard_columns.
-- Public listing (anonymous + signed-in) is kept separate from private access so
-- the anonymous policy never touches tables anonymous visitors cannot read.
create policy courses_public_read on public.courses for select to anon, authenticated
  using (status in ('published', 'full'));
create policy courses_private_read on public.courses for select to authenticated
  using (
    instructor_id = (select auth.uid())
    or public.is_admin()
    or exists (
      select 1 from public.bookings b
      where b.course_id = courses.id and b.parent_id = (select auth.uid())
    )
  );
create policy courses_insert_own on public.courses for insert to authenticated
  with check (instructor_id = (select auth.uid()) and public.current_user_role() = 'instructor');
create policy courses_update_own on public.courses for update to authenticated
  using (instructor_id = (select auth.uid())) with check (instructor_id = (select auth.uid()));
create policy courses_delete_own_draft on public.courses for delete to authenticated
  using (instructor_id = (select auth.uid()) and status = 'draft');
create policy courses_admin_all on public.courses for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Schedules and images follow the visibility of their course.
create policy course_schedules_read on public.course_schedules for select to anon, authenticated
  using (exists (select 1 from public.courses c where c.id = course_schedules.course_id));
create policy course_schedules_owner_write on public.course_schedules for all to authenticated
  using (public.owns_course(course_id) or public.is_admin())
  with check (public.owns_course(course_id) or public.is_admin());

create policy course_images_read on public.course_images for select to anon, authenticated
  using (exists (select 1 from public.courses c where c.id = course_images.course_id));
create policy course_images_owner_write on public.course_images for all to authenticated
  using (public.owns_course(course_id) or public.is_admin())
  with check (public.owns_course(course_id) or public.is_admin());

create policy course_daily_stats_read on public.course_daily_stats for select to authenticated
  using (public.owns_course(course_id) or public.is_admin());

-- Subscriptions (written by the subscriptions service only) ----------------------
create policy instructor_subscriptions_read on public.instructor_subscriptions for select to authenticated
  using (instructor_id = (select auth.uid()) or public.is_admin());
create policy instructor_subscription_addons_read on public.instructor_subscription_addons for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.instructor_subscriptions s
      where s.id = instructor_subscription_addons.subscription_id and s.instructor_id = (select auth.uid())
    )
  );
create policy subscription_invoices_read on public.subscription_invoices for select to authenticated
  using (instructor_id = (select auth.uid()) or public.is_admin());

-- Bookings & finance (written by booking/payment services only) --------------------
create policy bookings_read on public.bookings for select to authenticated
  using (parent_id = (select auth.uid()) or instructor_id = (select auth.uid()) or public.is_admin());

create policy payments_read on public.payments for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = payments.booking_id));

create policy commissions_read on public.commissions for select to authenticated
  using (instructor_id = (select auth.uid()) or public.is_admin());

create policy refunds_read on public.refunds for select to authenticated
  using (exists (select 1 from public.bookings b where b.id = refunds.booking_id));

create policy instructor_settlements_read on public.instructor_settlements for select to authenticated
  using (instructor_id = (select auth.uid()) or public.is_admin());

create policy financial_ledger_read on public.financial_ledger_entries for select to authenticated
  using (instructor_id = (select auth.uid()) or public.is_admin());

-- Messaging, reviews, notifications ----------------------------------------------
create policy conversations_read on public.conversations for select to authenticated
  using (parent_id = (select auth.uid()) or instructor_id = (select auth.uid()) or public.is_admin());

create policy messages_read on public.messages for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and (c.parent_id = (select auth.uid()) or c.instructor_id = (select auth.uid()))
        and (messages.moderation_status <> 'hidden' or messages.sender_id = (select auth.uid()))
    )
  );

create policy reviews_read on public.reviews for select to anon, authenticated
  using (
    status = 'published'
    or parent_id = (select auth.uid())
    or instructor_id = (select auth.uid())
    or public.is_admin()
  );

create policy notifications_read_own on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_update_own on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy audit_logs_admin_read on public.audit_logs for select to authenticated
  using (public.is_admin());
