-- Schedule changes invalidate answers while preserving participation and its history.
alter table public.crew_brigades
  add column schedule_version integer not null default 1 check (schedule_version > 0);

create or replace function public.crew_brigades_board(p_edition uuid)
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
    select b.id, b.category_id, b.work_date, b.starts_at, b.ends_at, b.place, b.work, b.note, b.version, b.schedule_version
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

create or replace function public.write_crew_brigade(
  p_edition uuid, p_term uuid, p_kind text, p_change jsonb, p_request uuid
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  manager boolean;
  area uuid;
  target uuid;
  person uuid;
  input_version integer;
  work_date date;
  starts_at time;
  ends_at time;
  moved boolean;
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
    when 'participant' then array['id','version','schedule_version','person_id','reply','agreement','attended','hours_minor']
    when 'response' then array['id','version','schedule_version','reply']
    else array['id','version','schedule_version'] end;
  if p_change - allowed <> '{}'::jsonb then raise exception 'BRIGADE_INVALID' using errcode = '22023'; end if;
  fingerprint := encode(sha256(convert_to(
    'brigade:' || p_kind || ':' || coalesce(p_term::text, '') || ':' || p_change::text, 'UTF8')), 'hex');
  select * into receipt from public.crew_requests
    where edition_id = p_edition and actor_id = actor and request_id = p_request;
  if found then
    if receipt.fingerprint <> fingerprint then raise exception 'BRIGADE_REQUEST_REUSED' using errcode = '40001'; end if;
    return receipt.response;
  end if;

  -- Old clients omit schedule_version. They can still use the original schedule
  -- and replay a receipt, but must reload before writing against a moved term.
  if p_kind <> 'term' and coalesce(p_change->'schedule_version', '1'::jsonb)
    is distinct from to_jsonb(term.schedule_version) then
    raise exception 'BRIGADE_RESCHEDULED' using errcode = '40001';
  end if;

  if p_kind = 'term' then
    if coalesce(term.version, 0) <> input_version then raise exception 'BRIGADE_CONFLICT' using errcode = '40001'; end if;
    if (p_change->>'category_id')::uuid is distinct from area
      or coalesce(p_change->>'work_date', '') !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'BRIGADE_INVALID' using errcode = '22023';
    end if;
    work_date := (p_change->>'work_date')::date;
    starts_at := (p_change->>'starts_at')::time;
    ends_at := (p_change->>'ends_at')::time;
    moved := p_term is not null and
      (term.work_date, term.starts_at, term.ends_at) is distinct from (work_date, starts_at, ends_at);
    if moved and exists (select 1 from public.crew_brigade_participants p
      where p.brigade_id = term.id and (p.attended is not null or p.hours_minor is not null)) then
      raise exception 'BRIGADE_ATTENDANCE_RECORDED' using errcode = '22023';
    end if;
    if p_term is not null then prior := to_jsonb(term); end if;
    insert into public.crew_brigades(id, edition_id, category_id, work_date, starts_at, ends_at, place, work, note, version)
    values (coalesce(p_term, gen_random_uuid()), p_edition, area, work_date, starts_at, ends_at,
      coalesce(p_change->>'place',''), coalesce(p_change->>'work',''), coalesce(p_change->>'note',''), input_version + 1)
    on conflict (id) do update set work_date = excluded.work_date, starts_at = excluded.starts_at,
      ends_at = excluded.ends_at, place = excluded.place, work = excluded.work, note = excluded.note,
      version = excluded.version,
      schedule_version = crew_brigades.schedule_version + moved::integer
    returning * into term;
    if moved then
      with previous_answers as (
        select p.* from public.crew_brigade_participants p
        where p.brigade_id = term.id and p.reply is not null
      ), reset_answers as (
        update public.crew_brigade_participants p set reply = null, version = p.version + 1
        from previous_answers previous_answer where p.id = previous_answer.id
        returning p.id, to_jsonb(previous_answer) as before_data, to_jsonb(p) as after_data
      )
      insert into public.crew_brigade_audit(edition_id, actor_id, kind, entity_id, before_data, after_data)
        select p_edition, actor, 'participant', id, before_data, after_data from reset_answers;
    end if;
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
