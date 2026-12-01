-- Sol's connector (2026-11-30): Intercom's AI agent looks a paying client up by the email it is talking to.
-- Returns the newest paid account for that email, or null. Server-only (needs the server secret).
create or replace function public.client_by_email(p_secret text, p_email text)
 returns uuid language plpgsql security definer set search_path to '' as $function$
begin
  perform private.check_secret(p_secret);
  return (select l.id from public.leads l
    where lower(l.email) = lower(trim(p_email)) and l.paid_at is not null
    order by l.paid_at desc limit 1);
end $function$;
revoke all on function public.client_by_email(text, text) from public;
grant execute on function public.client_by_email(text, text) to anon, authenticated;
