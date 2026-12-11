-- 2027 · 涧水的个人成长系统
-- Run this in Supabase SQL Editor. Enable email OTP in Supabase Auth.
create table if not exists public.growth_2027 (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.growth_2027 enable row level security;
drop policy if exists "Users can read own growth data" on public.growth_2027;
create policy "Users can read own growth data"
  on public.growth_2027 for select
  using (auth.uid() = user_id);
drop policy if exists "Users can insert own growth data" on public.growth_2027;
create policy "Users can insert own growth data"
  on public.growth_2027 for insert
  with check (auth.uid() = user_id);
drop policy if exists "Users can update own growth data" on public.growth_2027;
create policy "Users can update own growth data"
  on public.growth_2027 for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
grant select, insert, update on public.growth_2027 to authenticated;
