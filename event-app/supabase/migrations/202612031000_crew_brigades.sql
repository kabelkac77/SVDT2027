-- Brigades reference the same people as Crew. Attendance has its own lifecycle.
create table public.crew_brigades (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null,
  category_id uuid not null,
  work_date date not null check (isfinite(work_date)),
  starts_at time,
  ends_at time,
  place text not null default '' check (length(place) <= 300),
  work text not null default '' check (length(work) <= 2000),
  note text not null default '' check (length(note) <= 2000),
  version integer not null default 1 check (version > 0),
  unique (id, edition_id),
  foreign key (category_id, edition_id) references public.crew_categories(id, edition_id),
  check (starts_at is null or ends_at is null or starts_at <= ends_at)
);
create index crew_brigades_date_idx on public.crew_brigades(edition_id, work_date, id);

create table public.crew_brigade_participants (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null,
  brigade_id uuid not null,
  person_id uuid not null references public.people,
  reply text check (reply in ('yes', 'no', 'unsure')),
  agreement text not null default '' check (length(agreement) <= 500),
  attended boolean,
  hours_minor integer check (hours_minor >= 0),
  version integer not null default 1 check (version > 0),
  foreign key (brigade_id, edition_id) references public.crew_brigades(id, edition_id),
  unique (brigade_id, person_id),
  check (hours_minor is null or attended is true)
);
create index crew_brigade_person_idx on public.crew_brigade_participants(edition_id, person_id);

create table public.crew_brigade_organizers (
  edition_id uuid not null,
  category_id uuid not null,
  user_id uuid not null,
  primary key (edition_id, category_id, user_id),
  foreign key (category_id, edition_id) references public.crew_categories(id, edition_id),
  foreign key (edition_id, user_id) references public.crew_members(edition_id, user_id) on delete cascade
);
create table public.crew_brigade_audit (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions,
  actor_id uuid not null references auth.users,
  kind text not null check (kind in ('term', 'participant', 'response', 'remove')),
  entity_id uuid not null,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
alter table public.crew_brigades enable row level security;
alter table public.crew_brigade_participants enable row level security;
alter table public.crew_brigade_organizers enable row level security;
alter table public.crew_brigade_audit enable row level security;
revoke all on public.crew_brigades, public.crew_brigade_participants,
  public.crew_brigade_organizers, public.crew_brigade_audit from public, anon, authenticated;

create function public.crew_brigades_board(p_edition uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with access as (
    select e.archived,
      exists (select 1 from public.edition_members m
        where m.edition_id = e.id and m.user_id = auth.uid() and m.role = 'admin') as manager
    from public.editions e where e.id = p_edition and public.crew_role(e.id) is not null
  ), areas as (
    select c.id, c.name, a.manager from public.crew_categories c cross join access a
    where c.edition_id = p_edition and (a.manager or exists (
      select 1 from public.crew_brigade_organizers g join public.crew_members m using (edition_id, user_id)
      where g.edition_id = p_edition and g.category_id = c.id and g.user_id = auth.uid() and m.enabled
    ))
  ), terms as (
    select b.id, b.category_id, b.work_date, b.starts_at, b.ends_at, b.place, b.work, b.note, b.version
    from public.crew_brigades b where b.edition_id = p_edition
  )
  select jsonb_build_object(
    'can_manage', not a.archived and (a.manager or exists (select 1 from areas)),
    'can_reply', not a.archived,
    'areas', coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name,
      'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by p.name, p.id)
        from public.people p where exists (select 1 from public.crew_roster r
          where r.edition_id = p_edition and (c.manager or r.category_id = c.id)
            and r.person_id = p.id and not r.archived)), '[]'::jsonb)
    ) order by c.name, c.id) from areas c), '[]'::jsonb),
    'terms', coalesce((select jsonb_agg(to_jsonb(t) || jsonb_build_object(
      'participants', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'person_id', p.person_id, 'name', n.name, 'reply', p.reply, 'agreement', p.agreement,
        'attended', p.attended, 'hours_minor', p.hours_minor, 'version', p.version
      ) order by n.name, p.id) from public.crew_brigade_participants p
        join public.people n on n.id = p.person_id
        where p.brigade_id = t.id), '[]'::jsonb)
    ) order by t.work_date, t.starts_at, t.id) from terms t join areas c on c.id = t.category_id), '[]'::jsonb),
    'mine', coalesce((select jsonb_agg((to_jsonb(t) - array['category_id', 'version']) || jsonb_build_object(
      'participation', jsonb_build_object('id', p.id, 'reply', p.reply, 'agreement', p.agreement,
        'attended', p.attended, 'hours_minor', p.hours_minor, 'version', p.version)
    ) order by t.work_date, t.starts_at, t.id, p.id) from terms t
      join public.crew_brigade_participants p on p.brigade_id = t.id
      where exists (
        select 1 from public.crew_roster r join public.crew_members m
          on m.edition_id = r.edition_id and m.user_id = r.linked_user_id
        where r.edition_id = p_edition and r.person_id = p.person_id
          and r.linked_user_id = auth.uid() and not r.archived and m.enabled
      )), '[]'::jsonb)
  ) from access a;
$$;

create function public.write_crew_brigade(
  p_edition uuid, p_term uuid, p_kind text, p_change jsonb, p_request uuid
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  manager boolean;
  area uuid;
  target uuid;
  person uuid;
  input_version integer;
  term public.crew_brigades;
  participation public.crew_brigade_participants;
  prior jsonb;
  saved jsonb;
  receipt public.crew_requests;
  fingerprint text;
  allowed text[];
begin
  if actor is null or public.crew_role(p_edition) is null then
    raise exception 'BRIGADE_DENIED' using errcode = '42501';
  end if;
  perform 1 from public.editions where id = p_edition and not archived for share;
  if not found then raise exception 'BRIGADE_ARCHIVED' using errcode = '42501'; end if;
  if p_request is null or p_kind is null or p_kind not in ('term', 'participant', 'response', 'remove')
    or jsonb_typeof(p_change) is distinct from 'object'
    or jsonb_typeof(p_change->'version') is distinct from 'number'
    or (p_change->>'version') !~ '^(0|[1-9][0-9]*)$' then
    raise exception 'BRIGADE_INVALID' using errcode = '22023';
  end if;
  input_version := (p_change->>'version')::integer;
  target := (p_change->>'id')::uuid;
  perform pg_advisory_xact_lock(hashtextextended(p_edition::text || actor::text || p_request::text, 0));
  perform 1 from public.edition_members where edition_id = p_edition and user_id = actor and role = 'admin' for share;
  manager := found;

  if p_term is not null then
    select * into term from public.crew_brigades where id = p_term and edition_id = p_edition for update;
    if not found then raise exception 'BRIGADE_DENIED' using errcode = '42501'; end if;
    area := term.category_id;
  elsif p_kind = 'term' then
    area := (p_change->>'category_id')::uuid;
    perform 1 from public.crew_categories where id = area and edition_id = p_edition for share;
    if not found then raise exception 'BRIGADE_DENIED' using errcode = '42501'; end if;
  else
    raise exception 'BRIGADE_INVALID' using errcode = '22023';
  end if;

  if p_kind = 'response' then
    -- Check ownership before replaying a receipt, including after removal or unlinking.
    select * into participation from public.crew_brigade_participants
      where id = target and brigade_id = p_term and edition_id = p_edition for update;
    if not found then raise exception 'BRIGADE_DENIED' using errcode = '42501'; end if;
    perform 1 from public.crew_roster r join public.crew_members m
      on m.edition_id = r.edition_id and m.user_id = r.linked_user_id
      where r.edition_id = p_edition and r.person_id = participation.person_id
        and r.linked_user_id = actor and not r.archived and m.enabled for share of r, m;
    if not found then raise exception 'BRIGADE_DENIED' using errcode = '42501'; end if;
  elsif not manager then
    perform 1 from public.crew_brigade_organizers g join public.crew_members m using (edition_id, user_id)
      where g.edition_id = p_edition and g.category_id = area and g.user_id = actor and m.enabled for share of g, m;
    if not found then raise exception 'BRIGADE_DENIED' using errcode = '42501'; end if;
  end if;

  allowed := case p_kind
    when 'term' then array['version','category_id','work_date','starts_at','ends_at','place','work','note']
    when 'participant' then array['id','version','person_id','reply','agreement','attended','hours_minor']
    when 'response' then array['id','version','reply']
    else array['id','version'] end;
  if p_change - allowed <> '{}'::jsonb then raise exception 'BRIGADE_INVALID' using errcode = '22023'; end if;
  fingerprint := encode(sha256(convert_to(
    'brigade:' || p_kind || ':' || coalesce(p_term::text, '') || ':' || p_change::text, 'UTF8')), 'hex');
  select * into receipt from public.crew_requests
    where edition_id = p_edition and actor_id = actor and request_id = p_request;
  if found then
    if receipt.fingerprint <> fingerprint then raise exception 'BRIGADE_REQUEST_REUSED' using errcode = '40001'; end if;
    return receipt.response;
  end if;

  if p_kind = 'term' then
    if coalesce(term.version, 0) <> input_version then raise exception 'BRIGADE_CONFLICT' using errcode = '40001'; end if;
    if (p_change->>'category_id')::uuid is distinct from area
      or coalesce(p_change->>'work_date', '') !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'BRIGADE_INVALID' using errcode = '22023';
    end if;
    if p_term is not null then prior := to_jsonb(term); end if;
    insert into public.crew_brigades(id, edition_id, category_id, work_date, starts_at, ends_at, place, work, note, version)
    values (coalesce(p_term, gen_random_uuid()), p_edition, area, (p_change->>'work_date')::date,
      (p_change->>'starts_at')::time, (p_change->>'ends_at')::time,
      coalesce(p_change->>'place',''), coalesce(p_change->>'work',''), coalesce(p_change->>'note',''), input_version + 1)
    on conflict (id) do update set work_date = excluded.work_date, starts_at = excluded.starts_at,
      ends_at = excluded.ends_at, place = excluded.place, work = excluded.work, note = excluded.note,
      version = excluded.version
    returning * into term;
    target := term.id;
    saved := to_jsonb(term);
  else
    if p_kind <> 'response' and target is not null then
      select * into participation from public.crew_brigade_participants
        where id = target and brigade_id = p_term and edition_id = p_edition for update;
      if not found then raise exception 'BRIGADE_CONFLICT' using errcode = '40001'; end if;
    end if;
    if coalesce(participation.version, 0) <> input_version then
      raise exception 'BRIGADE_CONFLICT' using errcode = '40001';
    end if;
    if target is not null then prior := to_jsonb(participation); end if;
    case p_kind
      when 'response' then
        update public.crew_brigade_participants set reply = p_change->>'reply', version = version + 1
          where id = target returning * into participation;
        saved := to_jsonb(participation);
      when 'remove' then
        if target is null then raise exception 'BRIGADE_INVALID' using errcode = '22023'; end if;
        delete from public.crew_brigade_participants where id = target;
        saved := jsonb_build_object('id', target);
      else
        person := (p_change->>'person_id')::uuid;
        if coalesce(jsonb_typeof(p_change->'attended'), 'null') not in ('boolean', 'null')
          or coalesce(jsonb_typeof(p_change->'hours_minor'), 'null') not in ('number', 'null')
          or (p_change->>'hours_minor') !~ '^(0|[1-9][0-9]*)$' then
          raise exception 'BRIGADE_INVALID' using errcode = '22023';
        end if;
        if target is null then
          perform 1 from public.crew_roster r where r.edition_id = p_edition and r.person_id = person
            and not r.archived and (manager or r.category_id = area) for share;
          if not found then raise exception 'BRIGADE_DENIED' using errcode = '42501'; end if;
        elsif person is distinct from participation.person_id then
          raise exception 'BRIGADE_INVALID' using errcode = '22023';
        end if;
        insert into public.crew_brigade_participants
          (id, edition_id, brigade_id, person_id, reply, agreement, attended, hours_minor, version)
        values (coalesce(target, gen_random_uuid()), p_edition, p_term, person,
          p_change->>'reply', coalesce(p_change->>'agreement',''), (p_change->>'attended')::boolean,
          (p_change->>'hours_minor')::integer, input_version + 1)
        on conflict (id) do update set reply = excluded.reply, agreement = excluded.agreement,
          attended = excluded.attended, hours_minor = excluded.hours_minor, version = excluded.version
        returning * into participation;
        target := participation.id;
        saved := to_jsonb(participation);
    end case;
  end if;

  insert into public.crew_brigade_audit(edition_id,actor_id,kind,entity_id,before_data,after_data)
    values (p_edition, actor, p_kind, target, prior, case when p_kind <> 'remove' then saved end);
  insert into public.crew_requests values (p_edition, actor, p_request, fingerprint, jsonb_build_object('id', target));
  return jsonb_build_object('id', target);
exception
  when unique_violation then raise exception 'BRIGADE_DUPLICATE' using errcode = '23505';
  when check_violation or not_null_violation or foreign_key_violation or invalid_text_representation
    or numeric_value_out_of_range or datetime_field_overflow or invalid_datetime_format
    then raise exception 'BRIGADE_INVALID' using errcode = '22023';
end;
$$;
revoke all on function public.crew_brigades_board(uuid),
  public.write_crew_brigade(uuid,uuid,text,jsonb,uuid) from public, anon, authenticated;
grant execute on function public.crew_brigades_board(uuid),
  public.write_crew_brigade(uuid,uuid,text,jsonb,uuid) to authenticated;
