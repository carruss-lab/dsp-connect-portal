-- Slack (2026-11-29): which Slack channel belongs to which client, Sales Partner, agency or internal purpose.
create table if not exists public.slack_links (
  subject_id uuid primary key,
  kind text not null,
  channel_id text not null,
  channel_name text,
  invited_email text,
  invited_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.slack_links enable row level security;
revoke all on public.slack_links from anon, authenticated;

create or replace function public.slack_link_get(p_secret text, p_subject uuid)
 returns jsonb language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  return (select to_jsonb(s) from public.slack_links s where s.subject_id = p_subject);
end $function$;

create or replace function public.slack_link_put(p_secret text, p_subject uuid, p_kind text, p_channel text, p_name text)
 returns void language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  insert into public.slack_links(subject_id, kind, channel_id, channel_name) values (p_subject, p_kind, p_channel, p_name)
    on conflict (subject_id) do update set kind = excluded.kind, channel_id = excluded.channel_id, channel_name = excluded.channel_name;
end $function$;

create or replace function public.slack_link_invited(p_secret text, p_subject uuid, p_email text)
 returns void language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  update public.slack_links s set invited_email = p_email, invited_at = now() where s.subject_id = p_subject;
end $function$;

create or replace function public.slack_links_all(p_secret text)
 returns jsonb language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  return coalesce((select jsonb_agg(to_jsonb(s) order by s.created_at) from public.slack_links s), '[]'::jsonb);
end $function$;

-- Who a channel is for: a lead (client or agency) or a Sales Partner.
create or replace function public.slack_subject(p_secret text, p_subject uuid)
 returns jsonb language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  return coalesce(
    (select jsonb_build_object('type', case when l.kind = 'agency' then 'agency' else 'client' end, 'name', l.name, 'email', l.email, 'business', l.business,
       'lang', l.lang, 'paid', l.paid_at is not null, 'live', l.live_at is not null, 'partner_id', l.partner_id) from public.leads l where l.id = p_subject),
    (select jsonb_build_object('type', 'partner', 'name', p.name, 'email', p.email, 'business', p.company_name, 'lang', p.lang, 'paid', false, 'live', false, 'partner_id', null)
       from public.partners p where p.id = p_subject));
end $function$;

revoke all on function public.slack_link_get(text, uuid), public.slack_link_put(text, uuid, text, text, text), public.slack_link_invited(text, uuid, text), public.slack_links_all(text), public.slack_subject(text, uuid) from public;
grant execute on function public.slack_link_get(text, uuid), public.slack_link_put(text, uuid, text, text, text), public.slack_link_invited(text, uuid, text), public.slack_links_all(text), public.slack_subject(text, uuid) to anon, authenticated;
