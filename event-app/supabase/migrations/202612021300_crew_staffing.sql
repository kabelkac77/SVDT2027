-- Explicit assignments for one shift. Historic roster notes never imply attendance.
create table public.crew_shifts (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null,
  category_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 200),
  day text not null check (day in ('friday', 'saturday')),
  starts_at time,
  ends_at time,
  place text not null default '' check (length(place) <= 300),
  contact text not null default '' check (length(contact) <= 300),
  instructions text not null default '' check (length(instructions) <= 2000),
  required_count integer check (required_count between 0 and 10000),
  version integer not null default 1 check (version > 0),
  unique (id, edition_id),
  foreign key (category_id, edition_id) references public.crew_categories(id, edition_id),
  check (starts_at is null or ends_at is null or starts_at <= ends_at)
);

create table public.crew_shift_assignments (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null,
  shift_id uuid not null,
  roster_id uuid not null,
  person_id uuid not null references public.people,
  confirmed boolean not null default false,
  version integer not null default 1 check (version > 0),
  unique (shift_id, person_id),
  foreign key (shift_id, edition_id) references public.crew_shifts(id, edition_id),
  foreign key (roster_id, edition_id) references public.crew_roster(id, edition_id)
);
create index crew_shifts_scope_idx on public.crew_shifts(edition_id, category_id);
create index crew_shift_assignments_roster_idx on public.crew_shift_assignments(edition_id, roster_id);

create table public.crew_shift_leads (
  edition_id uuid not null,
  category_id uuid not null,
  user_id uuid not null,
  primary key (edition_id, category_id, user_id),
  foreign key (category_id, edition_id) references public.crew_categories(id, edition_id),
  foreign key (edition_id, user_id) references public.crew_members(edition_id, user_id) on delete cascade
);
create table public.crew_shift_audit (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions,
  actor_id uuid not null references auth.users,
  kind text not null check (kind in ('shift', 'assignment', 'remove')),
  entity_id uuid not null,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
alter table public.crew_shifts enable row level security;
alter table public.crew_shift_assignments enable row level security;
alter table public.crew_shift_leads enable row level security;
alter table public.crew_shift_audit enable row level security;
revoke all on public.crew_shifts, public.crew_shift_assignments, public.crew_shift_leads,
  public.crew_shift_audit from public, anon, authenticated;

-- A roster reclassified, transferred or archived by the legacy editor cannot
-- transfer the assignment to a different person or extend service access.
create view public.crew_shift_active_assignments as
  select a.*, r.name, r.linked_user_id
  from public.crew_shift_assignments a
  join public.crew_shifts s on (s.id, s.edition_id) = (a.shift_id, a.edition_id)
  join public.crew_roster r on (r.id, r.edition_id, r.category_id, r.person_id)
    = (a.roster_id, a.edition_id, s.category_id, a.person_id)
  where not r.archived;
revoke all on public.crew_shift_active_assignments from public, anon, authenticated;

create function public.crew_staffing(p_edition uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with access as (
    select e.archived,
      exists (select 1 from public.edition_members m
        where m.edition_id = e.id and m.user_id = auth.uid() and m.role = 'admin') as manager
    from public.editions e where e.id = p_edition and public.crew_role(e.id) is not null
  ), areas as (
    select c.id, c.name from public.crew_categories c cross join access p
    where c.edition_id = p_edition and (p.manager or exists (
      select 1 from public.crew_shift_leads g
      join public.crew_members m using (edition_id, user_id)
      where g.edition_id = p_edition and g.category_id = c.id and g.user_id = auth.uid() and m.enabled
    ))
  )
  select jsonb_build_object(
    'can_manage', p.manager and not p.archived,
    'can_assign', not p.archived and exists (select 1 from areas),
    'areas', coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name,
      'people', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name) order by r.name, r.id)
        from public.crew_roster r where r.edition_id = p_edition and r.category_id = c.id
          and r.kind = 'person' and not r.archived), '[]'::jsonb),
      'shifts', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.id, 'title', s.title, 'day', s.day, 'starts_at', s.starts_at, 'ends_at', s.ends_at,
        'place', s.place, 'contact', s.contact, 'instructions', s.instructions,
        'required_count', s.required_count, 'version', s.version,
        'assignments', coalesce((select jsonb_agg(jsonb_build_object(
          'id', a.id, 'roster_id', case when r.id is not null then a.roster_id end,
          'name', coalesce(r.name, 'Přiřazení už není platné'),
          'confirmed', r.id is not null and a.confirmed, 'version', a.version
        ) order by r.name, a.id) from public.crew_shift_assignments a
          left join public.crew_shift_active_assignments r on r.id = a.id
          where a.shift_id = s.id), '[]'::jsonb)
      ) order by s.day, s.starts_at, s.title, s.id) from public.crew_shifts s
        where s.edition_id = p_edition and s.category_id = c.id), '[]'::jsonb)
    ) order by c.name, c.id) from areas c), '[]'::jsonb),
    'mine', coalesce((select jsonb_agg(jsonb_build_object(
      'id', s.id, 'title', s.title, 'day', s.day, 'starts_at', s.starts_at, 'ends_at', s.ends_at,
      'place', s.place, 'contact', s.contact, 'instructions', s.instructions, 'confirmed', own.confirmed
    ) order by s.day, s.starts_at, s.title, s.id) from public.crew_shifts s
    join lateral (select bool_or(a.confirmed) confirmed from public.crew_shift_active_assignments a
      where a.shift_id = s.id and a.linked_user_id = auth.uid() having count(*) > 0) own on true
    where s.edition_id = p_edition), '[]'::jsonb)
  ) from access p;
$$;

create function public.crew_shift_names(p_edition uuid, p_shift uuid)
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(a.name order by a.name, a.id), array[]::text[])
  from public.crew_shift_active_assignments a
  where a.edition_id = p_edition and a.shift_id = p_shift and a.confirmed
    and a.linked_user_id is distinct from auth.uid()
    and public.crew_role(p_edition) is not null and exists (
      select 1 from public.crew_shift_active_assignments own
      where own.edition_id = p_edition and own.shift_id = p_shift and own.confirmed
        and own.linked_user_id = auth.uid()
    );
$$;

create function public.write_crew_staffing(p_edition uuid, p_kind text, p_change jsonb, p_request uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  manager boolean;
  area uuid;
  target uuid;
  input_version integer;
  shift_row public.crew_shifts;
  assignment public.crew_shift_assignments;
  roster public.crew_roster;
  prior jsonb;
  saved jsonb;
  receipt public.crew_requests;
  fingerprint text;
  allowed text[];
begin
  if actor is null or public.crew_role(p_edition) is null then
    raise exception 'STAFFING_ACCESS_DENIED' using errcode = '42501';
  end if;
  perform 1 from public.editions where id = p_edition and not archived for share;
  if not found then raise exception 'STAFFING_ARCHIVED' using errcode = '42501'; end if;
  if jsonb_typeof(p_change) is distinct from 'object' or p_request is null
    or p_kind is null or p_kind not in ('shift', 'assignment', 'remove')
    or jsonb_typeof(p_change->'version') is distinct from 'number'
    or (p_change->>'version') !~ '^(0|[1-9][0-9]*)$' then
    raise exception 'STAFFING_INVALID' using errcode = '22023';
  end if;
  input_version := (p_change->>'version')::integer;
  target := (p_change->>'id')::uuid;
  if (target is null) <> (input_version = 0) or (p_kind = 'remove' and target is null) then
    raise exception 'STAFFING_INVALID' using errcode = '22023';
  end if;
  -- Match the lock order of crew_write before locking roles or shift rows.
  perform pg_advisory_xact_lock(hashtextextended(p_edition::text || actor::text || p_request::text, 0));
  perform 1 from public.edition_members
    where edition_id = p_edition and user_id = actor and role = 'admin' for share;
  manager := found;
  if p_kind = 'shift' then
    if not manager then raise exception 'STAFFING_ACCESS_DENIED' using errcode = '42501'; end if;
    area := (p_change->>'category_id')::uuid;
    perform 1 from public.crew_categories where edition_id = p_edition and id = area for share;
    if not found then raise exception 'STAFFING_ACCESS_DENIED' using errcode = '42501'; end if;
    allowed := array['id','version','category_id','title','day','starts_at','ends_at',
      'place','contact','instructions','required_count'];
  else
    select * into shift_row from public.crew_shifts
      where edition_id = p_edition and id = (p_change->>'shift_id')::uuid for update;
    if not found then raise exception 'STAFFING_ACCESS_DENIED' using errcode = '42501'; end if;
    area := shift_row.category_id;
    if not manager then
      perform 1 from public.crew_shift_leads g join public.crew_members m using (edition_id, user_id)
        where g.edition_id = p_edition and g.category_id = area and g.user_id = actor and m.enabled
        for share of g, m;
      if not found then raise exception 'STAFFING_ACCESS_DENIED' using errcode = '42501'; end if;
    end if;
    allowed := case when p_kind = 'assignment' then array['id','version','shift_id','roster_id','confirmed']
      else array['id','version','shift_id'] end;
  end if;
  if p_change - allowed <> '{}'::jsonb then raise exception 'STAFFING_INVALID' using errcode = '22023'; end if;

  fingerprint := encode(sha256(convert_to('staffing:' || p_kind || p_change::text, 'UTF8')), 'hex');
  select * into receipt from public.crew_requests
    where edition_id = p_edition and actor_id = actor and request_id = p_request;
  if found then
    if receipt.fingerprint <> fingerprint then raise exception 'STAFFING_REQUEST_REUSED' using errcode = '40001'; end if;
    return receipt.response;
  end if;

  if p_kind = 'shift' then
    if jsonb_typeof(p_change->'title') is distinct from 'string'
      or jsonb_typeof(p_change->'day') is distinct from 'string'
      or coalesce(jsonb_typeof(p_change->'required_count'), 'null') not in ('number', 'null')
      or (p_change->>'required_count') !~ '^(0|[1-9][0-9]*)$' then
      raise exception 'STAFFING_INVALID' using errcode = '22023';
    end if;
    if target is null then
      insert into public.crew_shifts(edition_id, category_id, title, day, starts_at, ends_at,
        place, contact, instructions, required_count)
      values (p_edition, area, btrim(p_change->>'title'), p_change->>'day',
        (p_change->>'starts_at')::time, (p_change->>'ends_at')::time,
        coalesce(p_change->>'place',''), coalesce(p_change->>'contact',''),
        coalesce(p_change->>'instructions',''), (p_change->>'required_count')::integer)
      returning * into shift_row;
      target := shift_row.id;
    else
      select * into shift_row from public.crew_shifts
        where edition_id = p_edition and id = target and category_id = area for update;
      if not found then raise exception 'STAFFING_ACCESS_DENIED' using errcode = '42501'; end if;
      if shift_row.version <> input_version then raise exception 'STAFFING_CONFLICT' using errcode = '40001'; end if;
      prior := to_jsonb(shift_row);
      if shift_row.day <> p_change->>'day' then raise exception 'STAFFING_INVALID' using errcode = '22023'; end if;
      update public.crew_shifts set title = btrim(p_change->>'title'),
        starts_at = (p_change->>'starts_at')::time, ends_at = (p_change->>'ends_at')::time,
        place = coalesce(p_change->>'place',''), contact = coalesce(p_change->>'contact',''),
        instructions = coalesce(p_change->>'instructions',''),
        required_count = (p_change->>'required_count')::integer, version = version + 1
      where id = target returning * into shift_row;
    end if;
    saved := to_jsonb(shift_row);
  else
    if target is not null then
      select * into assignment from public.crew_shift_assignments
        where edition_id = p_edition and id = target and shift_id = shift_row.id for update;
      if not found then raise exception 'STAFFING_CONFLICT' using errcode = '40001'; end if;
      if assignment.version <> input_version then raise exception 'STAFFING_CONFLICT' using errcode = '40001'; end if;
      prior := to_jsonb(assignment);
    end if;
    if p_kind = 'remove' then
      delete from public.crew_shift_assignments where id = target;
      saved := jsonb_build_object('id', target);
    else
      if jsonb_typeof(p_change->'confirmed') is distinct from 'boolean' then
        raise exception 'STAFFING_INVALID' using errcode = '22023';
      end if;
      select * into roster from public.crew_roster where edition_id = p_edition and category_id = area
        and id = (p_change->>'roster_id')::uuid and kind = 'person' and not archived for share;
      if not found then raise exception 'STAFFING_PERSON_INVALID' using errcode = '22023'; end if;
      if target is null then
        insert into public.crew_shift_assignments(edition_id, shift_id, roster_id, person_id, confirmed)
        values (p_edition, shift_row.id, roster.id, roster.person_id, (p_change->>'confirmed')::boolean)
        returning * into assignment;
        target := assignment.id;
      else
        if (assignment.roster_id, assignment.person_id) is distinct from (roster.id, roster.person_id) then
          raise exception 'STAFFING_PERSON_INVALID' using errcode = '22023';
        end if;
        update public.crew_shift_assignments set confirmed = (p_change->>'confirmed')::boolean,
          version = version + 1 where id = target returning * into assignment;
      end if;
      saved := to_jsonb(assignment);
    end if;
  end if;

  insert into public.crew_shift_audit(edition_id,actor_id,kind,entity_id,before_data,after_data)
    values (p_edition, actor, p_kind, target, prior, case when p_kind <> 'remove' then saved end);
  insert into public.crew_requests values (p_edition, actor, p_request, fingerprint, saved);
  return saved;
exception
  when unique_violation then raise exception 'STAFFING_DUPLICATE' using errcode = '23505';
  when check_violation or not_null_violation or foreign_key_violation or invalid_text_representation
    or numeric_value_out_of_range or datetime_field_overflow or invalid_datetime_format
    then raise exception 'STAFFING_INVALID' using errcode = '22023';
end;
$$;
revoke all on function public.crew_staffing(uuid), public.crew_shift_names(uuid,uuid),
  public.write_crew_staffing(uuid,text,jsonb,uuid) from public, anon, authenticated;
grant execute on function public.crew_staffing(uuid), public.crew_shift_names(uuid,uuid),
  public.write_crew_staffing(uuid,text,jsonb,uuid) to authenticated;
