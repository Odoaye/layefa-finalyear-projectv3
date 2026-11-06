begin;
create table if not exists public.mc_workspaces (
  id text primary key check (id in ('demo','live')),
  created_at timestamptz not null default now()
);
insert into public.mc_workspaces(id) values ('demo'),('live') on conflict do nothing;
create table if not exists public.mc_profiles (
  auth_id uuid primary key references auth.users(id) on delete cascade,
  id text not null,
  workspace text not null references public.mc_workspaces(id),
  role text not null check(role in ('customer','vendor','admin','warehouse','pickup')),
  profile jsonb not null,
  suspended boolean not null default false,
  unique(workspace,id)
);
create table if not exists public.mc_products (workspace text references public.mc_workspaces(id), id text, payload jsonb not null, primary key(workspace,id));
create table if not exists public.mc_vendors (workspace text references public.mc_workspaces(id), id text, payload jsonb not null, primary key(workspace,id));
create table if not exists public.mc_reviews (workspace text references public.mc_workspaces(id), id text, payload jsonb not null, primary key(workspace,id));
create table if not exists public.mc_orders (workspace text references public.mc_workspaces(id), id text, payload jsonb not null, primary key(workspace,id));
create table if not exists public.mc_notifications (workspace text references public.mc_workspaces(id), id text, payload jsonb not null, primary key(workspace,id));
create table if not exists public.mc_messages (workspace text references public.mc_workspaces(id), id text, payload jsonb not null, primary key(workspace,id));
create table if not exists public.mc_config (workspace text primary key references public.mc_workspaces(id), payload jsonb not null);
create table if not exists public.mc_rate_limits (key text primary key, attempts int not null, expires_at timestamptz not null);
-- All data access is through the authenticated server gateway, not browser-supplied SQL.
alter table public.mc_workspaces enable row level security;
alter table public.mc_profiles enable row level security;
alter table public.mc_products enable row level security;
alter table public.mc_vendors enable row level security;
alter table public.mc_reviews enable row level security;
alter table public.mc_orders enable row level security;
alter table public.mc_notifications enable row level security;
alter table public.mc_messages enable row level security;
alter table public.mc_config enable row level security;
alter table public.mc_rate_limits enable row level security;
revoke all on public.mc_workspaces,public.mc_profiles,public.mc_products,public.mc_vendors,public.mc_reviews,public.mc_orders,public.mc_notifications,public.mc_messages,public.mc_config,public.mc_rate_limits from anon,authenticated;
create or replace function public.mc_on_signup() returns trigger language plpgsql security definer set search_path=public as $$
declare r text;
begin
  r := case when new.raw_user_meta_data->>'role' = 'vendor' then 'vendor' else 'customer' end;
  insert into public.mc_profiles(auth_id,id,workspace,role,profile)
  values(new.id,new.id::text,'live',r,jsonb_build_object(
    'id',new.id::text,'role',r,'email',new.email,
    'name',left(coalesce(new.raw_user_meta_data->>'name','New account'),120),
    'phone',left(coalesce(new.raw_user_meta_data->>'phone',''),40),
    'shopName',left(coalesce(new.raw_user_meta_data->>'shopName',''),120),
    'address',left(coalesce(new.raw_user_meta_data->>'address',''),500),
    'description',left(coalesce(new.raw_user_meta_data->>'description',''),2000)
  )) on conflict do nothing;
  return new;
end $$;
revoke all on function public.mc_on_signup() from public;
drop trigger if exists mc_signup on auth.users;
create trigger mc_signup after insert on auth.users for each row execute function public.mc_on_signup();
commit;
