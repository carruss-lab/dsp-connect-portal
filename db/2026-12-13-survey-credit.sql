-- Small Business Advertising Survey and survey ad credit (2026-12-13, owner decisions in chat).
--
-- The survey runs continuously: four pain-point questions, answers kept per quarter for the quarterly
-- Small Business Advertising Intelligence Report (only answers given with research consent, and only in aggregate).
--
-- The credit: a business that answered the survey and then opens a paid account gets free ad credit of
-- 20% of what it paid (no cap; $150 on the $750 minimum). It is locked until the client has spent half of
-- what it paid, then added to the account. Paid budget is spent first; spend beyond what the client paid is
-- recorded as credit spend. Credit spend never earns Sales Partner commission (Exhibit A, version 2026-12-13.1).
-- If the client is refunded, any credit not yet spent is cancelled.

-- 1. Survey answers ------------------------------------------------------------------------------------------
create table if not exists public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  business text,
  website text,
  acquire text not null,      -- Q1: how the business gets most of its customers
  obstacle text not null,     -- Q2: biggest obstacle to getting more customers
  confidence text not null,   -- Q3: how confident they are their advertising pays off
  ctv_barrier text not null,  -- Q4: what has held them back from streaming TV
  quarter text not null,      -- e.g. 2026-Q4, for the quarterly report
  research_consent boolean not null default false,
  partner_code text,
  lang text not null default 'en',
  created_at timestamptz not null default now()
);
create index if not exists survey_responses_email on public.survey_responses (lower(email));
create index if not exists survey_responses_quarter on public.survey_responses (quarter);
alter table public.survey_responses enable row level security;
drop policy if exists "staff read survey" on public.survey_responses;
create policy "staff read survey" on public.survey_responses for select using ((select private.is_staff()));

-- 2. Credits ---------------------------------------------------------------------------------------------------
create table if not exists public.ad_credits (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null unique references public.leads(id) on delete cascade,
  survey_id uuid references public.survey_responses(id) on delete set null,
  rate numeric not null,
  paid_basis numeric not null,      -- what the client paid when the credit was granted
  amount numeric not null,          -- credit value
  status text not null default 'locked' check (status in ('locked', 'unlocked', 'cancelled')),
  unlocked_at timestamptz,
  notified_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.ad_credits enable row level security;
drop policy if exists "staff read credits" on public.ad_credits;
create policy "staff read credits" on public.ad_credits for select using ((select private.is_staff()));

alter table public.spend_entries add column if not exists credit_amount numeric not null default 0;

create or replace function private.credit_rate() returns numeric language sql immutable as $$ select 0.20::numeric $$;

-- Grant the credit when a surveyed business pays. One credit per email; the survey must come first,
-- within 90 days before payment.
create or replace function private.grant_survey_credit()
 returns trigger language plpgsql security definer set search_path to '' as $function$
declare v_survey uuid;
begin
  if new.paid_at is null or old.paid_at is not null or coalesce(new.amount_paid, 0) <= 0 then return new; end if;
  select s.id into v_survey from public.survey_responses s
   where lower(s.email) = lower(new.email) and s.created_at <= new.paid_at and s.created_at > new.paid_at - interval '90 days'
   order by s.created_at desc limit 1;
  if v_survey is null then return new; end if;
  if exists (select 1 from public.ad_credits c join public.leads l on l.id = c.lead_id where lower(l.email) = lower(new.email)) then return new; end if;
  insert into public.ad_credits (lead_id, survey_id, rate, paid_basis, amount)
  values (new.id, v_survey, private.credit_rate(), new.amount_paid, round(new.amount_paid * private.credit_rate(), 2))
  on conflict (lead_id) do nothing;
  return new;
end $function$;
drop trigger if exists leads_survey_credit on public.leads;
create trigger leads_survey_credit after update of paid_at on public.leads
  for each row execute function private.grant_survey_credit();

-- Refund: cancel the credit not yet spent.
create or replace function private.cancel_credit_on_refund()
 returns trigger language plpgsql security definer set search_path to '' as $function$
begin
  if new.status = 'refunded' and old.status is distinct from 'refunded' then
    update public.ad_credits c set status = 'cancelled', cancelled_at = now()
     where c.lead_id = new.id and c.status <> 'cancelled';
  end if;
  return new;
end $function$;
drop trigger if exists leads_refund_credit on public.leads;
create trigger leads_refund_credit after update of status on public.leads
  for each row execute function private.cancel_credit_on_refund();

-- Split each day's spend: what the client paid is spent first; spend past that comes out of an
-- unlocked credit, up to what is left of it.
create or replace function private.spend_split()
 returns trigger language plpgsql security definer set search_path to '' as $function$
declare v_paid numeric; v_credit numeric; v_before numeric; v_used numeric;
begin
  new.credit_amount := 0;
  select c.amount into v_credit from public.ad_credits c where c.lead_id = new.lead_id and c.status = 'unlocked';
  if v_credit is null then return new; end if;
  select coalesce(l.amount_paid, 0) into v_paid from public.leads l where l.id = new.lead_id;
  select coalesce(sum(s.amount), 0) into v_before from public.spend_entries s where s.lead_id = new.lead_id and s.day < new.day;
  v_used := least(v_credit, greatest(0, v_before - v_paid));
  new.credit_amount := greatest(0, least(new.amount, v_before + new.amount - v_paid, v_credit - v_used));
  return new;
end $function$;
drop trigger if exists spend_entries_split on public.spend_entries;
create trigger spend_entries_split before insert or update of amount, day on public.spend_entries
  for each row execute function private.spend_split();

-- Commission only on paid spend (credit spend earns nothing).
create or replace function private.spend_to_commission()
 returns trigger language plpgsql security definer set search_path to '' as $function$
declare v_partner uuid; v_rate numeric; v_paid numeric;
begin
  select l.partner_id, p.commission_rate into v_partner, v_rate from public.leads l join public.partners p on p.id = l.partner_id
   where l.id = new.lead_id and p.residuals;
  if v_partner is null then return new; end if;
  v_paid := greatest(0, new.amount - coalesce(new.credit_amount, 0));
  insert into public.commissions (partner_id, lead_id, day, spend, amount, release_on)
  values (v_partner, new.lead_id, new.day, v_paid, round(v_paid * coalesce(v_rate, 0.07), 2), new.day + 7)
  on conflict (lead_id, day) do update
    set spend = excluded.spend, amount = excluded.amount
    where public.commissions.status in ('pending','approved');
  return new;
end $function$;

-- Unlock once the client has spent half of what it paid.
create or replace function private.unlock_credit()
 returns trigger language plpgsql security definer set search_path to '' as $function$
begin
  update public.ad_credits c set status = 'unlocked', unlocked_at = now()
   where c.lead_id = new.lead_id and c.status = 'locked'
     and (select coalesce(sum(s.amount), 0) from public.spend_entries s where s.lead_id = new.lead_id) >= c.paid_basis / 2;
  return new;
end $function$;
drop trigger if exists spend_entries_unlock on public.spend_entries;
create trigger spend_entries_unlock after insert or update on public.spend_entries
  for each row execute function private.unlock_credit();

-- 3. Server functions ------------------------------------------------------------------------------------------
create or replace function public.survey_save(p_secret text, p_email text, p_business text, p_website text,
  p_acquire text, p_obstacle text, p_confidence text, p_ctv_barrier text, p_consent boolean, p_partner text, p_lang text)
 returns uuid language plpgsql security definer set search_path to '' as $function$
declare v_id uuid; v_q text;
begin
  perform private.check_secret(p_secret);
  if (select count(*) from public.survey_responses s where lower(s.email) = lower(p_email) and s.created_at > now() - interval '1 day') >= 3 then
    raise exception 'too many';
  end if;
  v_q := to_char(now() at time zone 'America/Phoenix', 'YYYY') || '-Q' || to_char(now() at time zone 'America/Phoenix', 'Q');
  insert into public.survey_responses (email, business, website, acquire, obstacle, confidence, ctv_barrier, quarter, research_consent, partner_code, lang)
  values (lower(trim(p_email)), nullif(trim(p_business), ''), nullif(trim(p_website), ''), p_acquire, p_obstacle, p_confidence, p_ctv_barrier, v_q,
          coalesce(p_consent, false), nullif(trim(p_partner), ''), case when p_lang = 'es' then 'es' else 'en' end)
  returning id into v_id;
  return v_id;
end $function$;

-- Credits unlocked but not yet announced to the client (the daily run emails them once).
create or replace function public.credits_to_notify(p_secret text)
 returns jsonb language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'lead_id', c.lead_id, 'email', l.email, 'business', l.business,
    'lang', l.lang, 'amount', c.amount))
    from public.ad_credits c join public.leads l on l.id = c.lead_id
    where c.status = 'unlocked' and c.notified_at is null), '[]'::jsonb);
end $function$;

create or replace function public.credit_notified(p_secret text, p_id uuid)
 returns void language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  update public.ad_credits set notified_at = now() where id = p_id and notified_at is null;
end $function$;

-- Quarterly report figures: consenting answers only, counts and shares, never a business or an email.
create or replace function public.survey_report(p_secret text, p_quarter text)
 returns jsonb language plpgsql security definer set search_path to '' as $function$
declare v_n int;
begin
  perform private.check_secret(p_secret);
  select count(*) into v_n from public.survey_responses s where s.quarter = p_quarter and s.research_consent;
  return jsonb_build_object('quarter', p_quarter, 'responses', v_n,
    'acquire', (select jsonb_object_agg(a, n) from (select s.acquire a, count(*) n from public.survey_responses s where s.quarter = p_quarter and s.research_consent group by 1) x),
    'obstacle', (select jsonb_object_agg(a, n) from (select s.obstacle a, count(*) n from public.survey_responses s where s.quarter = p_quarter and s.research_consent group by 1) x),
    'confidence', (select jsonb_object_agg(a, n) from (select s.confidence a, count(*) n from public.survey_responses s where s.quarter = p_quarter and s.research_consent group by 1) x),
    'ctv_barrier', (select jsonb_object_agg(a, n) from (select s.ctv_barrier a, count(*) n from public.survey_responses s where s.quarter = p_quarter and s.research_consent group by 1) x));
end $function$;

revoke all on function public.survey_save(text, text, text, text, text, text, text, text, boolean, text, text) from public;
revoke all on function public.credits_to_notify(text) from public;
revoke all on function public.credit_notified(text, uuid) from public;
revoke all on function public.survey_report(text, text) from public;
grant execute on function public.survey_save(text, text, text, text, text, text, text, text, boolean, text, text) to anon, authenticated;
grant execute on function public.credits_to_notify(text) to anon, authenticated;
grant execute on function public.credit_notified(text, uuid) to anon, authenticated;
grant execute on function public.survey_report(text, text) to anon, authenticated;

-- 4. Scorecard (added the same day): the Advertising Clarity Score (0–100) is saved with the answers,
-- so follow-up and the quarterly report can use it.
alter table public.survey_responses add column if not exists score int;
drop function if exists public.survey_save(text, text, text, text, text, text, text, text, boolean, text, text);
create or replace function public.survey_save(p_secret text, p_email text, p_business text, p_website text,
  p_acquire text, p_obstacle text, p_confidence text, p_ctv_barrier text, p_consent boolean, p_partner text, p_lang text, p_score int)
 returns uuid language plpgsql security definer set search_path to '' as $function$
declare v_id uuid; v_q text;
begin
  perform private.check_secret(p_secret);
  if (select count(*) from public.survey_responses s where lower(s.email) = lower(p_email) and s.created_at > now() - interval '1 day') >= 3 then
    raise exception 'too many';
  end if;
  v_q := to_char(now() at time zone 'America/Phoenix', 'YYYY') || '-Q' || to_char(now() at time zone 'America/Phoenix', 'Q');
  insert into public.survey_responses (email, business, website, acquire, obstacle, confidence, ctv_barrier, quarter, research_consent, partner_code, lang, score)
  values (lower(trim(p_email)), nullif(trim(p_business), ''), nullif(trim(p_website), ''), p_acquire, p_obstacle, p_confidence, p_ctv_barrier, v_q,
          coalesce(p_consent, false), nullif(trim(p_partner), ''), case when p_lang = 'es' then 'es' else 'en' end, greatest(0, least(100, p_score)))
  returning id into v_id;
  return v_id;
end $function$;
revoke all on function public.survey_save(text, text, text, text, text, text, text, text, boolean, text, text, int) from public;
grant execute on function public.survey_save(text, text, text, text, text, text, text, text, boolean, text, text, int) to anon, authenticated;

-- 5. For the ad plan email (added the same day): if this email took the scorecard in the last 90 days and has
-- not used a credit yet, the last day to open an account and still get the credit; otherwise null.
create or replace function public.survey_credit_until(p_secret text, p_email text)
 returns date language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  if exists (select 1 from public.ad_credits c join public.leads l on l.id = c.lead_id where lower(l.email) = lower(p_email)) then return null; end if;
  return (select ((max(s.created_at) + interval '90 days') at time zone 'America/Phoenix')::date from public.survey_responses s
           where lower(s.email) = lower(p_email) and s.created_at > now() - interval '90 days');
end $function$;
revoke all on function public.survey_credit_until(text, text) from public;
grant execute on function public.survey_credit_until(text, text) to anon, authenticated;

-- 6. Question 1 ranked (added the same day): up to 3 channels in order of importance. `acquire` keeps the first pick.
alter table public.survey_responses add column if not exists acquire_ranked text[];
drop function if exists public.survey_save(text, text, text, text, text, text, text, text, boolean, text, text, int);
create or replace function public.survey_save(p_secret text, p_email text, p_business text, p_website text,
  p_acquire text, p_obstacle text, p_confidence text, p_ctv_barrier text, p_consent boolean, p_partner text, p_lang text, p_score int, p_acquire_ranked text[])
 returns uuid language plpgsql security definer set search_path to '' as $function$
declare v_id uuid; v_q text;
begin
  perform private.check_secret(p_secret);
  if (select count(*) from public.survey_responses s where lower(s.email) = lower(p_email) and s.created_at > now() - interval '1 day') >= 3 then
    raise exception 'too many';
  end if;
  v_q := to_char(now() at time zone 'America/Phoenix', 'YYYY') || '-Q' || to_char(now() at time zone 'America/Phoenix', 'Q');
  insert into public.survey_responses (email, business, website, acquire, acquire_ranked, obstacle, confidence, ctv_barrier, quarter, research_consent, partner_code, lang, score)
  values (lower(trim(p_email)), nullif(trim(p_business), ''), nullif(trim(p_website), ''), p_acquire, p_acquire_ranked[1:3], p_obstacle, p_confidence, p_ctv_barrier, v_q,
          coalesce(p_consent, false), nullif(trim(p_partner), ''), case when p_lang = 'es' then 'es' else 'en' end, greatest(0, least(100, p_score)))
  returning id into v_id;
  return v_id;
end $function$;
revoke all on function public.survey_save(text, text, text, text, text, text, text, text, boolean, text, text, int, text[]) from public;
grant execute on function public.survey_save(text, text, text, text, text, text, text, text, boolean, text, text, int, text[]) to anon, authenticated;

-- Index figures: channels ranked 1st / 2nd / 3rd and a weighted total (3 / 2 / 1), plus the average score.
create or replace function public.survey_report(p_secret text, p_quarter text)
 returns jsonb language plpgsql security definer set search_path to '' as $function$
declare v_n int;
begin
  perform private.check_secret(p_secret);
  select count(*) into v_n from public.survey_responses s where s.quarter = p_quarter and s.research_consent;
  return jsonb_build_object('quarter', p_quarter, 'responses', v_n,
    'acquire_top', (select jsonb_object_agg(a, n) from (select s.acquire a, count(*) n from public.survey_responses s where s.quarter = p_quarter and s.research_consent group by 1) x),
    'acquire_ranked', (select jsonb_object_agg(ch, jsonb_build_object('first', f, 'second', sd, 'third', th, 'weighted', 3 * f + 2 * sd + th)) from (
        select u.ch, count(*) filter (where u.pos = 1) f, count(*) filter (where u.pos = 2) sd, count(*) filter (where u.pos = 3) th
          from public.survey_responses s, unnest(coalesce(s.acquire_ranked, array[s.acquire])) with ordinality u(ch, pos)
         where s.quarter = p_quarter and s.research_consent group by u.ch) y),
    'obstacle', (select jsonb_object_agg(a, n) from (select s.obstacle a, count(*) n from public.survey_responses s where s.quarter = p_quarter and s.research_consent group by 1) x),
    'confidence', (select jsonb_object_agg(a, n) from (select s.confidence a, count(*) n from public.survey_responses s where s.quarter = p_quarter and s.research_consent group by 1) x),
    'ctv_barrier', (select jsonb_object_agg(a, n) from (select s.ctv_barrier a, count(*) n from public.survey_responses s where s.quarter = p_quarter and s.research_consent group by 1) x),
    'avg_score', (select round(avg(s.score)) from public.survey_responses s where s.quarter = p_quarter and s.research_consent));
end $function$;

-- 7. Benchmark for the result page (added the same day): businesses scored in the last 90 days that are counted in
-- the index, their average, and the share that scored below a given score. Shown once there are at least 30.
create or replace function public.survey_benchmark(p_secret text, p_score int)
 returns jsonb language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  return (select jsonb_build_object('n', count(*), 'avg', round(avg(s.score)),
            'below_pct', case when count(*) = 0 then null else round(100.0 * count(*) filter (where s.score < p_score) / count(*)) end)
            from public.survey_responses s where s.research_consent and s.score is not null and s.created_at > now() - interval '90 days');
end $function$;
revoke all on function public.survey_benchmark(text, int) from public;
grant execute on function public.survey_benchmark(text, int) to anon, authenticated;
