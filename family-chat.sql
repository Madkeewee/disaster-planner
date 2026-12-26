create table public.family_messages (
 id uuid primary key,
 owner_id uuid not null references auth.users(id),
 sender text not null check (char_length(sender) between 1 and 40),
 message text not null check (char_length(message) between 1 and 500),
 created_at timestamptz not null default now()
);
alter table public.family_messages enable row level security;
create policy chat_read on public.family_messages for select to authenticated using
 (owner_id = auth.uid() and exists(select 1 from public.family_members where user_id = auth.uid()));
create policy chat_write on public.family_messages for insert to authenticated with check
 (owner_id = auth.uid() and exists(select 1 from public.family_members where user_id = auth.uid()));
create index family_messages_time on public.family_messages(owner_id, created_at desc);
