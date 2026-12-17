-- Core budgeting schema for the Budget App (FJD).
-- Every table is private to the signed-in user via Row Level Security.

-- ── Profiles ──────────────────────────────────────────────
create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  currency     text not null default 'FJD',
  created_at   timestamptz not null default now()
);

-- Create a profile row automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── Categories (expense categories and income sources) ────
create table if not exists public.categories (
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind           text not null check (kind in ('expense', 'income')),
  name           text not null check (char_length(name) between 1 and 60),
  monthly_budget numeric(12, 2) check (monthly_budget is null or monthly_budget >= 0),
  position       integer not null default 0,
  created_at     timestamptz not null default now(),
  primary key (user_id, kind, name)
);

-- ── Transactions ──────────────────────────────────────────
-- kind:    expense | income | savings | account
-- account: where the money sits (cash, mycash, mpaisa, other_bank)
create table if not exists public.transactions (
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id          text not null,                -- client-generated id (works offline)
  kind        text not null check (kind in ('expense', 'income', 'savings', 'account')),
  account     text check (account in ('cash', 'mycash', 'mpaisa', 'other_bank')),
  category    text,
  description text not null default '',
  amount      numeric(12, 2) not null check (amount > 0),
  currency    text not null default 'FJD',
  occurred_on date not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists transactions_user_date_idx
  on public.transactions (user_id, occurred_on desc);

-- ── Settings (pay calculator, monthly net pay) ────────────
create table if not exists public.budget_settings (
  user_id             uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  income_settings     jsonb,
  actual_pay_by_month jsonb not null default '{}'::jsonb,
  updated_at          timestamptz not null default now()
);

-- ── Row Level Security ────────────────────────────────────
alter table public.profiles        enable row level security;
alter table public.categories      enable row level security;
alter table public.transactions    enable row level security;
alter table public.budget_settings enable row level security;

create policy "own profile" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "own categories" on public.categories
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "own transactions" on public.transactions
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "own settings" on public.budget_settings
  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
