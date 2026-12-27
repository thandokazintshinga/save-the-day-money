-- Daily limits so strangers can't run up the AI bill.
create table public.ai_usage (day date not null, who text not null, n int not null default 0, primary key (day, who));
alter table public.ai_usage enable row level security;

create function public.ai_take(p_who text, p_max int, p_all int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare mine int; total int; d date := (now() at time zone 'Africa/Johannesburg')::date;
begin
  insert into public.ai_usage values (d, p_who, 1)
    on conflict (day, who) do update set n = public.ai_usage.n + 1 returning n into mine;
  if mine > p_max then return false; end if;
  insert into public.ai_usage values (d, '*', 1)
    on conflict (day, who) do update set n = public.ai_usage.n + 1 returning n into total;
  delete from public.ai_usage where day < d - 30;
  return total <= p_all;
end $$;

revoke execute on function public.ai_take(text, int, int) from public, anon, authenticated;
grant execute on function public.ai_take(text, int, int) to service_role;
