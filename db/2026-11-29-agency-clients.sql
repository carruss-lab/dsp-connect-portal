-- Agency clients (2026-11-29, owner rule): a client who came through an agency's PartnerStack link stays with the
-- agency. We never contact them: every update goes to the agency instead.
-- leads.agency_key = the PartnerStack partner key. On a client's row it is the agency that brought them; on an
-- agency's own row (kind 'agency', agency_approved_at set) it is that agency's key.
alter table public.leads add column if not exists agency_key text;
create index if not exists leads_agency_key_idx on public.leads (agency_key) where agency_key is not null;
grant insert (agency_key) on public.leads to anon;

-- Null unless this lead is an agency's client. Otherwise: the key, the client's email and business, and the approved
-- agency on file for that key (null when we have not been told who the agency is yet).
create or replace function public.lead_agency(p_secret text, p_lead uuid)
 returns jsonb language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  return (select jsonb_build_object('key', l.agency_key, 'client_email', l.email, 'business', l.business,
      'agency', (select jsonb_build_object('id', a.id, 'email', a.email, 'name', coalesce(a.business, a.name), 'lang', a.lang)
                 from public.leads a where a.kind = 'agency' and a.agency_key = l.agency_key and a.agency_approved_at is not null
                 order by a.agency_approved_at desc limit 1))
    from public.leads l where l.id = p_lead and l.kind <> 'agency' and l.agency_key is not null and l.agency_key <> '');
end $function$;
revoke all on function public.lead_agency(text, uuid) from public;
grant execute on function public.lead_agency(text, uuid) to anon, authenticated;
