create table public.site_visit_counts (
  visit_date date primary key,
  visits bigint not null default 0 check (visits >= 0)
);

alter table public.site_visit_counts enable row level security;
revoke all on public.site_visit_counts from anon, authenticated;

create or replace function public.increment_site_visit()
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.site_visit_counts as current_counts (visit_date, visits)
  values ((now() at time zone 'Asia/Seoul')::date, 1)
  on conflict (visit_date)
  do update set visits = current_counts.visits + 1;
$$;

revoke all on function public.increment_site_visit() from public, anon, authenticated;
grant execute on function public.increment_site_visit() to service_role;

create or replace function public.get_site_visit_summary()
returns table (total_visits bigint, today_visits bigint)
language sql
security definer
set search_path = ''
as $$
  select
    coalesce(sum(visits), 0)::bigint,
    coalesce(
      sum(visits) filter (
        where visit_date = (now() at time zone 'Asia/Seoul')::date
      ),
      0
    )::bigint
  from public.site_visit_counts;
$$;

revoke all on function public.get_site_visit_summary() from public, anon, authenticated;
grant execute on function public.get_site_visit_summary() to service_role;
