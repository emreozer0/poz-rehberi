-- =====================================================================
-- "Pozlarım" = VIP/Pro özelliği + bulut yedeği  (SQL Editor'de bir kez çalıştırın)
-- =====================================================================

-- Pro mu? (is_vip, ömür boyu veya süresi dolmamış aylık plan) — RLS'te kullanılır
create or replace function public.is_pro()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and (p.is_vip or p.plan = 'pro_lifetime'
           or (p.plan = 'pro_monthly' and p.pro_until > now()))
  );
$$;

-- Kullanıcı poz kayıtları
create table if not exists public.user_poses (
  id         text primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  name       text not null,
  path       text not null,                -- storage yolu: <user_id>/<id>.png
  created_at timestamptz not null default now()
);
create index if not exists user_poses_user_idx on public.user_poses(user_id, created_at desc);

alter table public.user_poses enable row level security;
create policy "user_poses_select_own" on public.user_poses for select
  using (user_id = auth.uid() and public.is_pro());
create policy "user_poses_insert_own" on public.user_poses for insert
  with check (user_id = auth.uid() and public.is_pro()
              and (select count(*) from public.user_poses where user_id = auth.uid()) < 100);
create policy "user_poses_delete_own" on public.user_poses for delete
  using (user_id = auth.uid());

-- Özel (private) Storage kovası, dosya başına 3 MB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('user-poses', 'user-poses', false, 3145728, array['image/png','image/jpeg'])
on conflict (id) do nothing;

create policy "user_poses_obj_select" on storage.objects for select
  using (bucket_id = 'user-poses' and (storage.foldername(name))[1] = auth.uid()::text and public.is_pro());
create policy "user_poses_obj_insert" on storage.objects for insert
  with check (bucket_id = 'user-poses' and (storage.foldername(name))[1] = auth.uid()::text and public.is_pro());
create policy "user_poses_obj_delete" on storage.objects for delete
  using (bucket_id = 'user-poses' and (storage.foldername(name))[1] = auth.uid()::text);
