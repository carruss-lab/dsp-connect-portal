-- Ad studio queue: at most a few studio jobs (banners or commercials) run at once; the rest wait in line.
create table if not exists public.studio_queue (
  strategy_id uuid not null references public.strategies(id) on delete cascade,
  kind text not null check (kind in ('banners','video')),
  queued_at timestamptz not null default now(),
  started_at timestamptz,
  notify boolean not null default false,
  primary key (strategy_id, kind)
);
alter table public.studio_queue enable row level security;
revoke all on public.studio_queue from anon, authenticated;

create or replace function public.studio_enqueue(p_secret text, p_id uuid, p_kind text, p_notify boolean default false)
returns int language plpgsql security definer set search_path to '' as $$
declare q timestamptz;
begin
  perform private.check_secret(p_secret);
  insert into public.studio_queue(strategy_id, kind, notify) values (p_id, p_kind, p_notify)
    on conflict (strategy_id, kind) do update set notify = public.studio_queue.notify or excluded.notify;
  select sq.queued_at into q from public.studio_queue sq where sq.strategy_id = p_id and sq.kind = p_kind;
  return (select count(*) from public.studio_queue sq where sq.started_at is not null or sq.queued_at < q)::int;
end $$;

create or replace function public.studio_claim(p_secret text, p_max int, p_stale int default 900, p_take int default 1)
returns table(strategy_id uuid, kind text, notify boolean) language plpgsql security definer set search_path to '' as $$
declare running int; free int;
begin
  perform private.check_secret(p_secret);
  perform pg_advisory_xact_lock(hashtext('studio_queue'));
  delete from public.studio_queue q where q.started_at is not null and q.started_at < now() - make_interval(secs => p_stale);
  select count(*) into running from public.studio_queue q where q.started_at is not null;
  free := greatest(p_max - running, 0);
  if free = 0 then return; end if;
  return query
    update public.studio_queue q set started_at = now()
    where (q.strategy_id, q.kind) in (select w.strategy_id, w.kind from public.studio_queue w where w.started_at is null order by w.queued_at limit least(free, p_take))
    returning q.strategy_id, q.kind, q.notify;
end $$;

create or replace function public.studio_done(p_secret text, p_id uuid, p_kind text)
returns boolean language plpgsql security definer set search_path to '' as $$
declare n boolean;
begin
  perform private.check_secret(p_secret);
  delete from public.studio_queue sq where sq.strategy_id = p_id and sq.kind = p_kind returning sq.notify into n;
  return coalesce(n, false);
end $$;

create or replace function public.studio_position(p_secret text, p_id uuid, p_kind text)
returns int language plpgsql security definer set search_path to '' as $$
declare q timestamptz; s timestamptz;
begin
  perform private.check_secret(p_secret);
  select sq.queued_at, sq.started_at into q, s from public.studio_queue sq where sq.strategy_id = p_id and sq.kind = p_kind;
  if q is null or s is not null then return null; end if;
  return (select count(*) from public.studio_queue sq where sq.started_at is not null or sq.queued_at < q)::int;
end $$;

revoke all on function public.studio_enqueue(text, uuid, text, boolean), public.studio_claim(text, int, int, int), public.studio_done(text, uuid, text), public.studio_position(text, uuid, text) from public;
grant execute on function public.studio_enqueue(text, uuid, text, boolean), public.studio_claim(text, int, int, int), public.studio_done(text, uuid, text), public.studio_position(text, uuid, text) to anon, authenticated;
