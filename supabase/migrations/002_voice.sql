-- Dawn's spoken voice: its own daily limit, and settings the server reads. Voice id is added by hand, not stored here.
create table public.app_config (key text primary key, value text not null);
alter table public.app_config enable row level security;

create function public.voice_take(p_who text, p_max int, p_all int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare mine int; total int; d date := (now() at time zone 'Africa/Johannesburg')::date;
begin
  insert into public.ai_usage values (d, 'v' || p_who, 1)
    on conflict (day, who) do update set n = public.ai_usage.n + 1 returning n into mine;
  if mine > p_max then return false; end if;
  insert into public.ai_usage values (d, 'v*', 1)
    on conflict (day, who) do update set n = public.ai_usage.n + 1 returning n into total;
  return total <= p_all;
end $$;

revoke execute on function public.voice_take(text, int, int) from public, anon, authenticated;
grant execute on function public.voice_take(text, int, int) to service_role;
