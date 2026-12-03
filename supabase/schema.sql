-- =====================================================================
-- POZ REHBERİ — Supabase şeması (SQL Editor'e yapıştırıp çalıştırın)
-- =====================================================================

-- ---------- TABLOLAR ----------
create table public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  email           text,
  plan            text not null default 'free' check (plan in ('free','pro_monthly','pro_lifetime')),
  pro_until       timestamptz,                 -- aylık plan bitiş tarihi
  is_vip          boolean not null default false,
  promo_code_used text,
  created_at      timestamptz not null default now()
);

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.vip_emails (          -- bu e-postalarla kayıt olan otomatik VIP olur
  email      text primary key,
  created_at timestamptz not null default now()
);

create table public.promo_codes (
  code       text primary key,            -- daima BÜYÜK harf
  max_uses   int  not null default 1 check (max_uses > 0),   -- 1 = tek kullanımlık
  used_count int  not null default 0,
  active     boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.promo_redemptions (
  id          bigint generated always as identity primary key,
  code        text not null references public.promo_codes(code) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  unique (code, user_id)
);

-- ---------- YARDIMCI FONKSİYONLAR ----------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Yeni kullanıcı / e-posta doğrulanınca profil oluştur + VIP e-posta kontrolü
create or replace function public.handle_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do nothing;

  if new.email_confirmed_at is not null
     and exists (select 1 from public.vip_emails where lower(email) = lower(new.email)) then
    update public.profiles set is_vip = true where id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_user();

drop trigger if exists on_auth_user_confirmed on auth.users;
create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users
  for each row execute function public.handle_user();

-- vip_emails'e yeni e-posta eklenince, o e-postayla zaten kayıtlı (doğrulanmış) kullanıcıyı da VIP yap
create or replace function public.vip_email_added()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles p set is_vip = true
  from auth.users u
  where u.id = p.id and lower(u.email) = lower(new.email) and u.email_confirmed_at is not null;
  return new;
end $$;

drop trigger if exists on_vip_email_added on public.vip_emails;
create trigger on_vip_email_added after insert on public.vip_emails
  for each row execute function public.vip_email_added();

-- Promosyon kodu kullanma (kullanıcı doğrudan tabloya yazamaz, sadece bu fonksiyon)
create or replace function public.redeem_promo(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_code promo_codes;
  v_uid  uuid := auth.uid();
begin
  if v_uid is null then return 'not_authenticated'; end if;

  select * into v_code from promo_codes where code = upper(trim(p_code)) for update;
  if not found or not v_code.active then return 'invalid'; end if;
  if v_code.expires_at is not null and v_code.expires_at < now() then return 'expired'; end if;
  if exists (select 1 from promo_redemptions where code = v_code.code and user_id = v_uid) then return 'already_used'; end if;
  if v_code.used_count >= v_code.max_uses then return 'exhausted'; end if;

  insert into promo_redemptions (code, user_id) values (v_code.code, v_uid);
  update promo_codes set used_count = used_count + 1 where code = v_code.code;
  update profiles set is_vip = true, promo_code_used = v_code.code where id = v_uid;
  return 'ok';
end $$;

revoke all on function public.redeem_promo(text) from public;
grant execute on function public.redeem_promo(text) to authenticated;

-- ---------- RLS ----------
alter table public.profiles          enable row level security;
alter table public.admins            enable row level security;   -- politika yok = kimse okuyamaz
alter table public.vip_emails        enable row level security;
alter table public.promo_codes       enable row level security;
alter table public.promo_redemptions enable row level security;

-- profiles: herkes kendi satırını okur; admin hepsini okur/günceller. Kullanıcı kendi satırını GÜNCELLEYEMEZ.
create policy "profiles_select_own_or_admin" on public.profiles for select
  using (id = auth.uid() or public.is_admin());
create policy "profiles_update_admin" on public.profiles for update
  using (public.is_admin()) with check (public.is_admin());

-- vip_emails / promo_codes: sadece admin
create policy "vip_emails_admin_all" on public.vip_emails for all
  using (public.is_admin()) with check (public.is_admin());
create policy "promo_codes_admin_all" on public.promo_codes for all
  using (public.is_admin()) with check (public.is_admin());

-- promo_redemptions: sadece admin okur (yazma redeem_promo ile)
create policy "redemptions_admin_select" on public.promo_redemptions for select
  using (public.is_admin());

-- ---------- İLK ADMİN ----------
-- 1) Uygulamadan admin e-postanızla kayıt olup e-postayı doğrulayın.
-- 2) Sonra aşağıdaki satırı kendi e-postanızla çalıştırın:
-- insert into public.admins (user_id) select id from auth.users where email = 'SENIN_ADMIN_EPOSTAN@ornek.com';

-- ---------- ÖRNEK VERİ (isteğe bağlı) ----------
-- insert into public.vip_emails (email) values ('arkadas@ornek.com');
-- insert into public.promo_codes (code, max_uses) values ('HOSGELDIN', 100);
