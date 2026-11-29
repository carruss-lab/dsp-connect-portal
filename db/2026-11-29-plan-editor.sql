-- Plan editor (2026-11-29): a paying client who made their own ad plan can change it until launch.
-- The first version is kept in plan_original; leads.plan_edited_at records the last change.
alter table public.leads add column if not exists plan_edited_at timestamptz;
alter table public.strategies add column if not exists plan_original jsonb;

create or replace function public.client_plan_update(p_secret text, p_lead uuid, p_plan jsonb)
 returns boolean language plpgsql security definer set search_path to '' as $function$
declare sid uuid;
begin
  perform private.check_secret(p_secret);
  select l.strategy_id into sid from public.leads l where l.id = p_lead and l.paid_at is not null and l.live_at is null;
  if sid is null then return false; end if;
  update public.strategies s set plan_original = coalesce(s.plan_original, s.plan), plan = p_plan where s.id = sid and s.plan is not null;
  if not found then return false; end if;
  update public.leads l set plan_edited_at = now() where l.id = p_lead;
  return true;
end $function$;
revoke all on function public.client_plan_update(text, uuid, jsonb) from public;
grant execute on function public.client_plan_update(text, uuid, jsonb) to anon, authenticated;

create or replace function public.client_status(p_secret text, p_lead uuid)
 returns jsonb language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  return (select jsonb_build_object(
    'business', l.business, 'lang', l.lang, 'name', l.name, 'email', l.email, 'paid_at', l.paid_at, 'amount_paid', l.amount_paid, 'setup_due', l.setup_due,
    'step_account_at', l.step_account_at, 'step_tracking_at', l.step_tracking_at, 'step_ads_at', l.step_ads_at, 'step_audience_at', l.step_audience_at,
    'live_at', l.live_at, 'intake_at', l.intake_at, 'intake', l.intake, 'website', l.website, 'formats', l.formats, 'market', l.market, 'goals', l.goals,
    'plan_sent_at', l.plan_sent_at, 'plan_approved_at', l.plan_approved_at, 'plan_edited_at', l.plan_edited_at,
    'strategy_id', l.strategy_id, 'plan', (select s.plan from public.strategies s where s.id = l.strategy_id))
    from public.leads l where l.id = p_lead and l.paid_at is not null);
end $function$;
