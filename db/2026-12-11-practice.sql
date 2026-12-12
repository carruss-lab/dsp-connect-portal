-- Sales call practice for Authorized Sales Partners and the reps on their teams.
-- One row per scored role play. Only the server (with the secret) reads or writes it, through the functions below.
-- A partner sees their own role plays and their team's; a rep sees only their own.

create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  partner_id uuid not null references public.partners(id) on delete cascade,
  member_id uuid references public.partner_members(id) on delete set null,
  name text not null default '',
  scenario text not null,
  persona text not null,
  level text not null,
  score int not null check (score between 0 and 100),
  parts jsonb not null default '{}'::jsonb,
  feedback jsonb not null default '{}'::jsonb,
  turns jsonb not null default '[]'::jsonb
);
create index if not exists practice_sessions_partner on public.practice_sessions (partner_id, created_at desc);
alter table public.practice_sessions enable row level security;
revoke all on public.practice_sessions from anon, authenticated;

-- Who is signed in, and may they practise? Partners who are admitted or active, and active reps of such a partner.
create or replace function private.practice_who(p_session text)
returns table (partner_id uuid, member_id uuid, name text)
language plpgsql security definer set search_path to '' as $$
declare me uuid; mm uuid;
begin
  me := private.session_partner(p_session);
  if me is not null then
    return query select p.id, null::uuid, coalesce(nullif(p.name, ''), p.email)
      from public.partners p where p.id = me and p.status in ('admitted', 'active');
    return;
  end if;
  mm := private.session_member(p_session);
  if mm is null then return; end if;
  return query select m.partner_id, m.id, coalesce(nullif(m.name, ''), m.email)
    from public.partner_members m join public.partners p on p.id = m.partner_id
    where m.id = mm and m.status = 'active' and p.status in ('admitted', 'active');
end $$;
revoke all on function private.practice_who(text) from public, anon, authenticated;

-- True when the session may use practice.
create or replace function public.practice_allowed(p_secret text, p_session text)
returns boolean language plpgsql security definer set search_path to '' as $$
begin
  perform private.check_secret(p_secret);
  return exists (select 1 from private.practice_who(p_session));
end $$;

-- Saves one scored role play and returns its id.
create or replace function public.practice_save(
  p_secret text, p_session text, p_scenario text, p_persona text, p_level text,
  p_score int, p_parts jsonb, p_feedback jsonb, p_turns jsonb)
returns uuid language plpgsql security definer set search_path to '' as $$
declare w record; new_id uuid;
begin
  perform private.check_secret(p_secret);
  select * into w from private.practice_who(p_session);
  if w.partner_id is null then raise exception 'not allowed'; end if;
  insert into public.practice_sessions (partner_id, member_id, name, scenario, persona, level, score, parts, feedback, turns)
  values (w.partner_id, w.member_id, w.name, left(p_scenario, 60), left(p_persona, 60), left(p_level, 20),
          greatest(0, least(100, p_score)), coalesce(p_parts, '{}'), coalesce(p_feedback, '{}'), coalesce(p_turns, '[]'))
  returning id into new_id;
  return new_id;
end $$;

-- Role plays the session may see: a partner gets theirs and their team's; a rep gets their own. Newest first.
create or replace function public.practice_list(p_secret text, p_session text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare w record;
begin
  perform private.check_secret(p_secret);
  select * into w from private.practice_who(p_session);
  if w.partner_id is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', s.id, 'created_at', s.created_at, 'name', s.name, 'mine', (s.member_id is not distinct from w.member_id),
      'scenario', s.scenario, 'persona', s.persona, 'level', s.level, 'score', s.score, 'parts', s.parts, 'feedback', s.feedback
    ) order by s.created_at desc)
    from (select * from public.practice_sessions x
          where x.partner_id = w.partner_id and (w.member_id is null or x.member_id = w.member_id)
          order by x.created_at desc limit 200) s
  ), '[]'::jsonb);
end $$;

grant execute on function public.practice_allowed(text, text) to anon;
grant execute on function public.practice_save(text, text, text, text, text, int, jsonb, jsonb, jsonb) to anon;
grant execute on function public.practice_list(text, text) to anon;
