-- Moving a shift keeps the roster but makes every previous assignment version stale.
create function public.reset_crew_shift_confirmation()
returns trigger language plpgsql set search_path = '' as $$
begin
  with previous as materialized (
    select id, to_jsonb(a) as before_data
    from public.crew_shift_assignments a
    where a.shift_id = new.id and a.edition_id = new.edition_id
  ), changed as (
    update public.crew_shift_assignments a
    set confirmed = false, version = a.version + 1
    from previous p where a.id = p.id
    returning a.id, p.before_data, to_jsonb(a) as after_data
  )
  insert into public.crew_shift_audit
    (edition_id, actor_id, kind, entity_id, before_data, after_data)
    select new.edition_id, auth.uid(), 'assignment', id, before_data, after_data from changed;
  return new;
end;
$$;

create trigger crew_shift_reconfirm_after_time_change
  after update of starts_at, ends_at on public.crew_shifts
  for each row when (
    old.starts_at is distinct from new.starts_at or old.ends_at is distinct from new.ends_at
  ) execute function public.reset_crew_shift_confirmation();

revoke all on function public.reset_crew_shift_confirmation() from public, anon, authenticated;
