-- Apply after partner_ledger. No import, membership changes or resets.
alter table public.partner_prospects alter column status set default 'neosloven',
  add column category text not null default '' check (length(category)<=100);

-- Explicit provenance for future historic-only organizations. Never assign an
-- ambiguous old record to an event merely because the name looks similar.
alter table public.partner_historical_records add column source_event_id uuid references public.events;
create table svdt_partners.directory_state (
  event_id uuid not null references public.events,
  organization_id uuid not null references public.organizations,
  skipped uuid[] not null default '{}',
  blocked boolean not null default false,
  version integer not null default 0,
  primary key(event_id,organization_id)
);
create table svdt_partners.directory_receipts (
  edition_id uuid not null references public.editions,
  actor_id uuid not null, request_id uuid not null, fingerprint bytea not null,
  primary key(edition_id,actor_id,request_id)
);
alter table svdt_partners.directory_state enable row level security;
alter table svdt_partners.directory_receipts enable row level security;
revoke all on svdt_partners.directory_state, svdt_partners.directory_receipts from public,anon,authenticated;

create function svdt_partners.history_event(h public.partner_historical_records)
returns uuid language sql stable security definer set search_path='' as $$
  select coalesce(h.source_event_id,case when upper(btrim(h.event_name))='SVDT' then
    (select (array_agg(distinct e.event_id))[1] from public.partner_prospects p
     join public.editions e on e.id=p.edition_id where p.organization_id=h.organization_id
     having count(distinct e.event_id)=1) end)
$$;

-- Old imports have no trustworthy owner. Only an administrator with full
-- partner finance access can see the original row (including free text).
-- When the source edition exists its own permissions are mandatory.
create function svdt_partners.history_allowed(h public.partner_historical_records)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.editions e
    join public.edition_members m on m.edition_id=e.id and m.user_id=auth.uid() and m.role='admin'
    join svdt_finance.partner_grants g on g.edition_id=e.id and g.user_id=m.user_id and g.coverage='all_partners'
    where e.event_id=svdt_partners.history_event(h)
      and (e.year=h.year or not exists(select 1 from public.editions src where src.event_id=e.event_id and src.year=h.year))
  )
$$;
revoke all on function svdt_partners.history_event(public.partner_historical_records),
  svdt_partners.history_allowed(public.partner_historical_records) from public,anon,authenticated;
grant execute on function svdt_partners.history_allowed(public.partner_historical_records) to authenticated;
alter policy partner_history_read on public.partner_historical_records
  using (svdt_partners.history_allowed(partner_historical_records));

-- Shared scope for reads and writes. Membership of the target alone does
-- not reveal firms from an inaccessible edition, including other events.
create function svdt_partners.directory_candidates(target uuid, only_org uuid)
returns table(org uuid, previous_owner uuid) language sql stable security definer set search_path='' as $$
  with t as (select e.* from public.editions e where e.id=target and public.is_edition_member(e.id)),
  visible as (
    select p.organization_id oid,p.owner_id,e.year,t.year target_year
    from t join public.editions e on e.event_id=t.event_id
    join public.edition_members m on m.edition_id=e.id and m.user_id=auth.uid()
    join public.partner_prospects p on p.edition_id=e.id
    where only_org is null or p.organization_id=only_org
  ), ids as (
    select oid from visible union
    select h.organization_id from t join public.partner_historical_records h on svdt_partners.history_event(h)=t.event_id
    where (only_org is null or h.organization_id=only_org) and svdt_partners.history_allowed(h)
  )
  select ids.oid, m.user_id from ids
  left join lateral (select owner_id from visible v where v.oid=ids.oid and v.year<v.target_year order by v.year desc limit 1) last_year on true
  left join public.edition_members m on m.edition_id=target and m.user_id=last_year.owner_id and m.role in ('admin','manager')
$$;
revoke all on function svdt_partners.directory_candidates(uuid,uuid) from public,anon,authenticated;

create function public.partner_directory(p_edition uuid,p_org uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare event_key uuid; result jsonb;
begin
  select e.event_id into event_key from public.editions e where e.id=p_edition and public.is_edition_member(e.id);
  if not found then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
  with candidates as materialized (select * from svdt_partners.directory_candidates(p_edition,p_org)),
  annual as (
    select p.organization_id org,e.year,0 rank,jsonb_build_object(
      'year',e.year,'status',p.status,'category',p.category,'source','edition',
      'cooperation',p.status in ('potvrzen','uzavřeno') or (g.user_id is not null and mov.has_income),
      'note',p.internal_note,'fulfillment',coalesce(d.titles,''),
      'finance',g.user_id is not null,'cash',case when g.user_id is not null then mov.cash::text end,
      'barter',case when g.user_id is not null then coalesce(mov.barter,'[]'::jsonb) else '[]'::jsonb end
    ) doc
    from candidates c join public.partner_prospects p on p.organization_id=c.org
    join public.editions e on e.id=p.edition_id and e.event_id=event_key
    join public.edition_members m on m.edition_id=e.id and m.user_id=auth.uid()
    left join svdt_finance.partner_grants g on g.edition_id=e.id and g.user_id=m.user_id
      and (g.coverage='all_partners' or p.owner_id=m.user_id)
    left join lateral (
      select count(*)>0 has_income,
        sum(case v.kind when 'payment' then v.amount_minor when 'refund' then -v.amount_minor end) cash,
        jsonb_agg(jsonb_build_object('note',v.note,'amount',v.amount_minor::text)
          order by v.posted_on,v.id) filter(where v.kind='barter') barter
      from svdt_finance.items i join svdt_finance.movements v on v.item_id=i.id
      where i.edition_id=e.id and i.prospect_id=p.id and g.user_id is not null
    ) mov on true
    left join lateral (
      select string_agg(d.title||' ('||d.status||')',chr(10) order by d.id) titles
      from public.edition_partnerships b join public.partner_deliverables d on d.partnership_id=b.id and d.edition_id=b.edition_id
      where b.prospect_id=p.id and b.edition_id=e.id
    ) d on true
  ), history as (
    select * from annual union all
    select h.organization_id,h.year,1,jsonb_build_object(
      'year',h.year,'status','','category',h.position,'source','legacy','cooperation',false,
      'note','','fulfillment',h.fulfillment,'finance',true,'cash',(h.cash_amount_czk::numeric*100)::text,'barter','[]'::jsonb)
    from public.partner_historical_records h join candidates c on c.org=h.organization_id
    where svdt_partners.history_event(h)=event_key and svdt_partners.history_allowed(h)
  ), timeline as (
    select org,jsonb_agg(doc order by year desc,rank,doc::text) years from history group by org
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',o.id,'name',o.name,'registration',coalesce(o.registration_id,''),
    'prospect',p.id,'status',coalesce(p.status,''),'version',coalesce(s.version,0),'owner',c.previous_owner,
    'decision',case when s.blocked then 'blocked' when p.id is null and p_edition=any(s.skipped) then 'skip' else 'review' end,
    'years',coalesce(t.years,'[]'::jsonb)
  ) order by o.name,o.id),'[]'::jsonb) into result
  from candidates c join public.organizations o on o.id=c.org
  left join public.partner_prospects p on p.organization_id=o.id and p.edition_id=p_edition
  left join svdt_partners.directory_state s on s.organization_id=o.id and s.event_id=event_key
  left join timeline t on t.org=o.id;
  return result;
end;
$$;

-- PostgREST computed field. Resolve from a real, readable row, never from
-- an arbitrary organization id supplied by a caller.
create function public.directory_blocked(p public.partner_prospects)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.partner_prospects r
    join public.editions e on e.id=r.edition_id
    join svdt_partners.directory_state s on s.event_id=e.event_id and s.organization_id=r.organization_id
    where r.id=p.id and public.is_edition_member(e.id) and s.blocked)
$$;
revoke all on function public.directory_blocked(public.partner_prospects) from public,anon,authenticated;
grant execute on function public.directory_blocked(public.partner_prospects) to authenticated;

-- Existing forms and old clients must not bypass a permanent exclusion.
create function svdt_partners.check_directory_insert() returns trigger
language plpgsql security definer set search_path='' as $$
declare event_key uuid;
begin
  select event_id into event_key from public.editions where id=new.edition_id;
  perform 1 from public.organizations where id=new.organization_id for update;
  if exists(select 1 from svdt_partners.directory_state where event_id=event_key
      and organization_id=new.organization_id and blocked) then
    raise exception 'DIRECTORY_BLOCKED';
  end if;
  return new;
end;
$$;
revoke all on function svdt_partners.check_directory_insert() from public,anon,authenticated;
create trigger partner_directory_before_add before insert on public.partner_prospects
  for each row execute function svdt_partners.check_directory_insert();

create function public.change_partner_directory(p_edition uuid,p_request uuid,p_action text,p_rows jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid(); event_key uuid; is_admin boolean; fp bytea; prior bytea;
  item jsonb; oid uuid; prev uuid; responsible uuid; rec public.partner_prospects;
  state svdt_partners.directory_state; before_doc jsonb; after_doc jsonb;
  log_entity text; log_id uuid; label text;
begin
  perform 1 from public.editions where id=p_edition for share;
  perform public.require_edition_editor(p_edition);
  select e.event_id,m.role='admin' into event_key,is_admin from public.editions e
    join public.edition_members m on m.edition_id=e.id and m.user_id=actor
    where e.id=p_edition and not e.archived and m.role in ('admin','manager') for share of m;
  if not found then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
  if p_request is null or p_action is null or p_action not in ('add','skip','block','review','category')
    or jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 500
    or (select count(distinct (j->>'id')::uuid) from jsonb_array_elements(p_rows) j)<>jsonb_array_length(p_rows)
    then raise exception 'INVALID_DIRECTORY_INPUT'; end if;
  if p_action='block' and not is_admin then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
  fp:=sha256(convert_to(jsonb_build_array(p_action,p_rows)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended(concat('directory:',p_edition,':',actor,':',p_request),0));
  select fingerprint into prior from svdt_partners.directory_receipts
    where edition_id=p_edition and actor_id=actor and request_id=p_request;
  if found then
    if prior<>fp then raise exception 'REQUEST_REUSED'; end if;
    return jsonb_array_length(p_rows);
  end if;
  for item in select j from jsonb_array_elements(p_rows) j order by (j->>'id')::uuid loop
    oid:=(item->>'id')::uuid;
    perform 1 from public.organizations where id=oid for update;
    select previous_owner into prev from svdt_partners.directory_candidates(p_edition,oid);
    if not found then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
    select * into rec from public.partner_prospects where edition_id=p_edition and organization_id=oid for update;
    if p_action='category' then
      if rec.id is null or rec.version is distinct from (item->>'version')::integer then raise exception 'VERSION_CONFLICT'; end if;
      label:=btrim(item->>'category');
      if label is null or length(label)>100 then raise exception 'INVALID_DIRECTORY_INPUT'; end if;
      before_doc:=jsonb_build_object('category',rec.category);
      update public.partner_prospects set category=label,version=version+1 where id=rec.id;
      after_doc:=jsonb_build_object('category',label);
      log_entity:='partner'; log_id:=rec.id;
    else
      insert into svdt_partners.directory_state(event_id,organization_id) values(event_key,oid) on conflict do nothing;
      select * into state from svdt_partners.directory_state where event_id=event_key and organization_id=oid for update;
      if state.version is distinct from (item->>'version')::integer then raise exception 'VERSION_CONFLICT'; end if;
      if state.blocked and (not is_admin or p_action<>'review') then raise exception 'DIRECTORY_BLOCKED'; end if;
      if (state.blocked or p_action='block') and exists(
        select 1 from public.editions e where e.event_id=event_key and not e.archived
          and not exists(select 1 from public.edition_members m where m.edition_id=e.id and m.user_id=actor and m.role='admin')
      ) then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
      if rec.id is not null and not (p_action='block' or (state.blocked and p_action='review')) then
        raise exception 'VERSION_CONFLICT';
      end if;
      before_doc:=jsonb_build_object('blocked',state.blocked,'skipped',p_edition=any(state.skipped));
      log_entity:='partner_directory'; log_id:=oid;
      if p_action='add' then
        if prev is distinct from (item->>'owner')::uuid then raise exception 'VERSION_CONFLICT'; end if;
        responsible:=coalesce(prev,(item->>'fallback')::uuid);
        perform 1 from public.edition_members where edition_id=p_edition and user_id=responsible and role in ('admin','manager') for share;
        if not found then raise exception 'INVALID_OWNER'; end if;
        insert into public.partner_prospects(edition_id,organization_id,owner_id,status)
          values(p_edition,oid,responsible,'neosloven') returning * into rec;
        log_entity:='partner'; log_id:=rec.id;
        after_doc:=jsonb_build_object('prospect',to_jsonb(rec));
      else
        after_doc:=jsonb_build_object('blocked',p_action='block','skipped',p_action='skip');
      end if;
      update svdt_partners.directory_state set version=version+1,blocked=p_action='block',
        skipped=case when p_action='skip' then array_append(array_remove(skipped,p_edition),p_edition)
                     else array_remove(skipped,p_edition) end
        where event_id=event_key and organization_id=oid;
    end if;
    insert into public.audit_log(edition_id,actor_id,entity,entity_id,action,old_data,new_data)
      values(p_edition,actor,log_entity,log_id,case when p_action='add' then 'created' else p_action end,before_doc,after_doc);
  end loop;
  insert into svdt_partners.directory_receipts values(p_edition,actor,p_request,fp);
  return jsonb_array_length(p_rows);
end;
$$;
revoke all on function public.partner_directory(uuid,uuid),public.change_partner_directory(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.partner_directory(uuid,uuid),public.change_partner_directory(uuid,uuid,text,jsonb) to authenticated;

-- Opening an edition is a separate, explicit administrative action. No
-- invitations, inherited finance grants, roster copies or automatic archival.
create function public.open_partner_year(p_edition uuid,p_request uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=auth.uid(); event_key uuid; next_year integer; title text; who text;
  new_id uuid; prior bytea; fp bytea:=sha256(convert_to('open_partner_year','UTF8'));
begin
  if p_request is null then raise exception 'INVALID_DIRECTORY_INPUT'; end if;
  select e.event_id,e.year+1,v.name,m.display_name into event_key,next_year,title,who
    from public.editions e join public.events v on v.id=e.event_id
    join public.edition_members m on m.edition_id=e.id and m.user_id=actor and m.role='admin'
    where e.id=p_edition for update of v for share of e,m;
  if not found then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended(concat('directory:',p_edition,':',actor,':',p_request),0));
  select fingerprint into prior from svdt_partners.directory_receipts
    where edition_id=p_edition and actor_id=actor and request_id=p_request;
  if found then
    if prior<>fp then raise exception 'REQUEST_REUSED'; end if;
    select id into new_id from public.editions where event_id=event_key and year=next_year and public.is_edition_member(id);
    if new_id is null then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
    return new_id;
  end if;
  -- The latest year may already be archived. Its data remains immutable.
  if exists(select 1 from public.editions e where e.event_id=event_key and not e.archived
    and not exists(select 1 from public.edition_members m where m.edition_id=e.id and m.user_id=actor and m.role='admin'))
    then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
  if exists(select 1 from public.editions where event_id=event_key and year>=next_year) then raise exception 'YEAR_EXISTS'; end if;
  insert into public.editions(event_id,year,name) values(event_key,next_year,left(title,190)||' '||next_year) returning id into new_id;
  insert into public.edition_members(edition_id,user_id,role,display_name) values(new_id,actor,'admin',who);
  insert into public.audit_log(edition_id,actor_id,entity,entity_id,action,new_data)
    values(new_id,actor,'edition',new_id,'created',jsonb_build_object('year',next_year,'admin',actor));
  insert into svdt_partners.directory_receipts values(p_edition,actor,p_request,fp);
  return new_id;
end;
$$;
revoke all on function public.open_partner_year(uuid,uuid) from public,anon,authenticated;
grant execute on function public.open_partner_year(uuid,uuid) to authenticated;
