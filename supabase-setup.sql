-- Create the shared Auth user in the dashboard first, then replace the UUID below.
create table public.family_members (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.family_members enable row level security;
create table public.family_plans (id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id), people jsonb not null default '[]', birthdates jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());
alter table public.family_plans enable row level security;
create policy family_read on public.family_plans for select to authenticated using (owner_id = auth.uid() and exists (select 1 from public.family_members m where m.user_id = auth.uid()));
create policy family_insert on public.family_plans for insert to authenticated with check (owner_id = auth.uid() and exists (select 1 from public.family_members m where m.user_id = auth.uid()));
create policy family_update on public.family_plans for update to authenticated using (owner_id = auth.uid() and exists (select 1 from public.family_members m where m.user_id = auth.uid())) with check (owner_id = auth.uid());
create policy membership_self on public.family_members for select to authenticated using (user_id = auth.uid());
-- Insert the shared Auth user's UUID into family_members as database administrator.
