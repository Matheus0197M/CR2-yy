create table if not exists public.user_game_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  game_state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_game_state enable row level security;

drop policy if exists "Users can read their own game state" on public.user_game_state;
drop policy if exists "Users can insert their own game state" on public.user_game_state;
drop policy if exists "Users can update their own game state" on public.user_game_state;

create policy "Users can read their own game state"
  on public.user_game_state
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own game state"
  on public.user_game_state
  for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own game state"
  on public.user_game_state
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists user_game_state_updated_at_idx
  on public.user_game_state (updated_at desc);
