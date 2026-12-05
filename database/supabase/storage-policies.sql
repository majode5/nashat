-- =============================================================================
-- Supabase Storage: public image buckets and upload policies.
-- SUPABASE ONLY — run once in the Supabase SQL editor (or `supabase db push`
-- with this file copied into supabase/migrations). It is not part of
-- database/migrations because plain PostgreSQL has no `storage` schema.
--
-- Object paths are "<user id>/<random>.webp", so each signed-in user can write
-- and delete only inside their own folder. Files are re-encoded by the server
-- before upload (src/lib/storage/image.ts); the buckets also restrict type and
-- size as a second line of defence. Reading is public (images on course pages).
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('course-images', 'course-images', true, 5242880, array['image/webp']),
  ('avatars', 'avatars', true, 5242880, array['image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "nashat images: owners upload" on storage.objects;
create policy "nashat images: owners upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('course-images', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "nashat images: owners delete" on storage.objects;
create policy "nashat images: owners delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('course-images', 'avatars')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
