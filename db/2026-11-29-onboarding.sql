-- Onboarding follow-through (2026-11-29): the campaign plan becomes a tracked step, the daily feed learns whether
-- the brief is in, agency follow-ups run for 40 days, and reps who have not started get one reminder.
alter table public.leads add column if not exists plan_sent_at timestamptz, add column if not exists plan_approved_at timestamptz;

create or replace function public.client_status(p_secret text, p_lead uuid)
 returns jsonb language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  return (select jsonb_build_object(
    'business', l.business, 'lang', l.lang, 'name', l.name, 'email', l.email, 'paid_at', l.paid_at, 'amount_paid', l.amount_paid, 'setup_due', l.setup_due,
    'step_account_at', l.step_account_at, 'step_tracking_at', l.step_tracking_at, 'step_ads_at', l.step_ads_at, 'step_audience_at', l.step_audience_at,
    'live_at', l.live_at, 'intake_at', l.intake_at, 'intake', l.intake, 'website', l.website, 'formats', l.formats, 'market', l.market, 'goals', l.goals,
    'plan_sent_at', l.plan_sent_at, 'plan_approved_at', l.plan_approved_at,
    'strategy_id', l.strategy_id, 'plan', (select s.plan from public.strategies s where s.id = l.strategy_id))
    from public.leads l where l.id = p_lead and l.paid_at is not null);
end $function$;

create or replace function public.ops_feed(p_secret text, p_lead uuid default null::uuid)
 returns jsonb language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  return jsonb_build_object(
    'today', private.today(),
    'leads', coalesce((select jsonb_agg(to_jsonb(x)) from (
      select l.id, l.email, l.name, l.business, l.industry, l.market, l.lang, p.lang as partner_lang, l.amount_paid, l.paid_at, l.setup_due,
        l.step_account_at, l.step_tracking_at, l.step_ads_at, l.step_audience_at, l.live_at,
        l.intake_at, l.plan_sent_at, l.plan_approved_at,
        p.id as partner_id, p.name as partner_name, p.email as partner_email,
        coalesce((select sum(s.amount) from public.spend_entries s where s.lead_id = l.id), 0) as spent_total,
        coalesce((select sum(s.amount) from public.spend_entries s where s.lead_id = l.id and s.day >= private.today() - 7 and s.day < private.today()), 0) as spent_7d,
        (select max(s.day) from public.spend_entries s where s.lead_id = l.id) as last_spend_day
      from public.leads l left join public.partners p on p.id = l.partner_id
      where l.paid_at is not null and (p_lead is null or l.id = p_lead)
      order by l.paid_at) x), '[]'::jsonb),
    'unpaid', case when p_lead is not null then '[]'::jsonb else coalesce((select jsonb_agg(to_jsonb(u)) from (
      select distinct on (lower(l.email)) l.id, l.email, l.name, l.business, l.budget, l.created_at, l.lang
      from public.leads l
      where l.kind = 'account' and l.paid_at is null and l.unsubscribed_at is null
        and l.created_at < now() - interval '1 day' and l.created_at > now() - interval '7 days'
        and not exists (select 1 from public.leads x where lower(x.email) = lower(l.email) and (x.paid_at is not null or x.unsubscribed_at is not null))
        and not exists (select 1 from public.notices n join public.leads y on y.id = n.subject_id where n.kind = 'finish_signup' and lower(y.email) = lower(l.email))
      order by lower(l.email), l.created_at desc) u), '[]'::jsonb) end,
    'demo', case when p_lead is not null then '[]'::jsonb else coalesce((select jsonb_agg(to_jsonb(dm)) from (
      select distinct on (lower(l.email)) l.id, l.email, l.name, l.business, l.industry, l.market, l.lang,
        (private.today() - (l.created_at at time zone 'America/Phoenix')::date) as days,
        (select jsonb_build_object('id', s.id, 'website', s.website, 'plan', s.plan) from public.strategies s
          where lower(s.email) = lower(l.email) order by s.created_at desc limit 1) as plan
      from public.leads l
      where l.kind = 'market_check' and l.unsubscribed_at is null and l.created_at > now() - interval '16 days'
        and not exists (select 1 from public.leads x where lower(x.email) = lower(l.email) and (x.kind in ('account','agency') or x.paid_at is not null or x.unsubscribed_at is not null))
      order by lower(l.email), l.created_at asc) dm), '[]'::jsonb) end,
    -- Agency enquiries in the last 40 days that have not become an account, paid or unsubscribed. First per email only.
    'agency', case when p_lead is not null then '[]'::jsonb else coalesce((select jsonb_agg(to_jsonb(ag)) from (
      select distinct on (lower(l.email)) l.id, l.email, l.name, l.business, l.lang,
        (private.today() - (l.created_at at time zone 'America/Phoenix')::date) as days
      from public.leads l
      where l.kind = 'agency' and l.unsubscribed_at is null and l.created_at > now() - interval '40 days'
        and not exists (select 1 from public.leads x where lower(x.email) = lower(l.email) and (x.kind = 'account' or x.paid_at is not null or x.unsubscribed_at is not null))
      order by lower(l.email), l.created_at asc) ag), '[]'::jsonb) end,
    'partner_onboarding', case when p_lead is not null then '[]'::jsonb else coalesce((select jsonb_agg(to_jsonb(po)) from (
      select p.id, p.name, p.email, p.lang, p.status, p.invite_token, p.payouts_ready, p.company_name, p.stripe_account_id,
        (private.today() - (coalesce(p.decided_at, p.created_at) at time zone 'America/Phoenix')::date) as days_approved,
        case when p.signed_at is not null then (private.today() - (p.signed_at at time zone 'America/Phoenix')::date) end as days_signed,
        case when p.training_done_at is not null then (private.today() - (p.training_done_at at time zone 'America/Phoenix')::date) end as days_trained,
        p.training_done_at is not null as trained,
        (select count(*) from public.leads l where l.partner_id = p.id and l.kind = 'account') as clients
      from public.partners p
      where p.status in ('invited','admitted','active') and p.unsubscribed_at is null) po), '[]'::jsonb) end,
    -- Reps a Sales Partner added 3 to 12 days ago who have not started the training.
    'members', case when p_lead is not null then '[]'::jsonb else coalesce((select jsonb_agg(to_jsonb(mb)) from (
      select m.id, m.name, m.email, m.lang, coalesce(p.company_name, p.name) as company, p.name as owner,
        (private.today() - (m.created_at at time zone 'America/Phoenix')::date) as days
      from public.partner_members m join public.partners p on p.id = m.partner_id
      where m.removed_at is null and p.status in ('admitted','active')
        and m.created_at < now() - interval '3 days' and m.created_at > now() - interval '12 days'
        and not exists (select 1 from public.partner_member_training t where t.member_id = m.id)) mb), '[]'::jsonb) end,
    'applications_waiting', coalesce((select jsonb_agg(coalesce(p.company_name, p.name) order by p.created_at) from public.partners p where p.status = 'applied'), '[]'::jsonb),
    'pending_commission', (select coalesce(sum(amount), 0) from public.commissions where status = 'pending'),
    'due_commission', (select coalesce(sum(amount), 0) from public.commissions where status = 'approved' and release_on <= private.today()),
    'partners_not_ready', coalesce((select jsonb_agg(distinct p.name) from public.commissions c join public.partners p on p.id = c.partner_id
        where c.status in ('pending','approved') and not p.payouts_ready), '[]'::jsonb)
  );
end $function$;
