-- Sol's tag install guide (2026-11-30).
-- The team pastes each client's tracking tag in the back office; the client's setup page shows install steps
-- for their website platform and checks their public pages for the tag.
alter table public.leads
  add column if not exists tracking_snippet text,
  add column if not exists tracking_platform text,
  add column if not exists tracking_checked_at timestamptz,
  add column if not exists tracking_found_at timestamptz;

create or replace function public.client_tag_get(p_secret text, p_lead uuid)
 returns jsonb language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  return (select jsonb_build_object(
    'email', l.email, 'business', l.business, 'lang', l.lang, 'website', coalesce(nullif(l.intake->>'landing_page', ''), l.website),
    'snippet', l.tracking_snippet, 'platform', l.tracking_platform, 'checked_at', l.tracking_checked_at, 'found_at', l.tracking_found_at,
    'step_tracking_at', l.step_tracking_at, 'live_at', l.live_at)
    from public.leads l where l.id = p_lead and l.paid_at is not null);
end $function$;

-- Records one check. Returns true the first time the tag is seen, so the team is told once.
-- Seeing the tag also ticks the "Tracking placed" setup step (owner decision, 2026-11-30), unless it is ticked already.
create or replace function public.client_tag_checked(p_secret text, p_lead uuid, p_platform text, p_found boolean)
 returns boolean language plpgsql security definer set search_path to '' as $function$
declare first_time boolean := false;
begin
  perform private.check_secret(p_secret);
  update public.leads l set tracking_checked_at = now(), tracking_platform = coalesce(nullif(p_platform, ''), l.tracking_platform)
    where l.id = p_lead and l.paid_at is not null;
  if p_found then
    update public.leads l set tracking_found_at = now(), step_tracking_at = coalesce(l.step_tracking_at, now())
      where l.id = p_lead and l.paid_at is not null and l.tracking_found_at is null;
    first_time := found;
  end if;
  return first_time;
end $function$;

revoke all on function public.client_tag_get(text, uuid) from public;
revoke all on function public.client_tag_checked(text, uuid, text, boolean) from public;
grant execute on function public.client_tag_get(text, uuid) to anon, authenticated;
grant execute on function public.client_tag_checked(text, uuid, text, boolean) to anon, authenticated;
