-- Keep the four stored status keys and historic audit snapshots.
alter table public.partner_prospects
  drop constraint partner_prospects_status_check,
  add constraint partner_prospects_status_check
    check (status in ('neosloven','osloven','řeší se','potvrzen','uzavřeno','zamítnut')),
  add column next_step text not null default '' check (char_length(next_step) <= 300);

create schema svdt_partners;
revoke all on schema svdt_partners from public, anon, authenticated;
create table svdt_partners.save_receipts (
  edition_id uuid not null references public.editions(id) on delete cascade,
  actor_id uuid not null,
  request_id uuid not null,
  fingerprint bytea not null,
  prospect_id uuid not null,
  foreign key (prospect_id, edition_id) references public.partner_prospects(id, edition_id) on delete cascade,
  primary key (edition_id, actor_id, request_id)
);
alter table svdt_partners.save_receipts enable row level security;
revoke all on svdt_partners.save_receipts from public, anon, authenticated;

-- Keep RPC signatures and privileges for deployed clients.
create or replace function public.save_partner(e uuid, payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  scope text := coalesce(payload->>'scope', 'both');
  prospect_id_input uuid := nullif(payload->>'id','')::uuid;
  org_id uuid := nullif(payload->>'organization_id','')::uuid;
  owner_account uuid;
  actor uuid := auth.uid();
  request_id_input uuid := (payload->>'request_id')::uuid;
  fingerprint bytea;
  receipt svdt_partners.save_receipts;
  contact_id uuid;
  prospect public.partner_prospects;
  org public.organizations;
  contact public.people;
  was_created boolean := prospect_id_input is null;
  before_change jsonb := '{}';
  after_change jsonb := '{}';
begin
  perform public.require_edition_editor(e);
  if scope not in ('both', 'edition', 'profile') or (was_created and scope <> 'both') then
    raise exception 'INVALID_PARTNER_SCOPE';
  end if;
  if scope = 'edition' and not (payload ?& array['owner_id','status','internal_note','next_contact_on'])
     or scope = 'profile' and not (payload ?& array['name','country_code','registration_id','website','contact_name','contact_email','contact_phone']) then
    raise exception 'INCOMPLETE_PARTNER_INPUT';
  end if;

  if request_id_input is not null then
    fingerprint := sha256(convert_to((payload - 'request_id')::text, 'UTF8'));
    -- Concurrent replays, including new partners with no row to lock yet, share this lock.
    perform pg_advisory_xact_lock(hashtextextended(
      concat('save_partner:', e, ':', actor, ':', request_id_input), 0
    ));
    select * into receipt from svdt_partners.save_receipts
      where edition_id = e and actor_id = actor and request_id = request_id_input;
    if found then
      if receipt.fingerprint <> fingerprint then raise exception 'REQUEST_REUSED'; end if;
      return receipt.prospect_id;
    end if;
  end if;

  if not was_created then
    select * into prospect from public.partner_prospects
      where id = prospect_id_input and edition_id = e for update;
    if not found then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
    if org_id is distinct from prospect.organization_id then raise exception 'ORGANIZATION_IMMUTABLE'; end if;
    if scope <> 'profile' and prospect.version is distinct from (payload->>'version')::integer then
      raise exception 'VERSION_CONFLICT';
    end if;
  end if;

  -- Old clients may update legacy states and the shared profile. They cannot
  -- replace or write a state they cannot select, even if they have a fresh version.
  if request_id_input is null and scope <> 'profile'
     and (prospect.status in ('řeší se','uzavřeno') or payload->>'status' in ('řeší se','uzavřeno')) then
    raise exception 'PARTNER_CLIENT_OUTDATED';
  end if;

  if scope <> 'edition' then
    if org_id is not null then
      if not public.can_read_organization(org_id) then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
      select * into org from public.organizations where id = org_id for update;
      if org.version is distinct from (payload->>'organization_version')::integer then raise exception 'VERSION_CONFLICT'; end if;
      select * into contact from public.people where id = org.primary_contact_id;
    end if;
    before_change := jsonb_build_object('organization', to_jsonb(org), 'contact', to_jsonb(contact));
    contact_id := org.primary_contact_id;
    if btrim(coalesce(payload->>'contact_name','')) <> '' then
      if contact_id is null then
        insert into public.people(name,email,phone)
          values (btrim(payload->>'contact_name'), btrim(coalesce(payload->>'contact_email','')), btrim(coalesce(payload->>'contact_phone','')))
          returning * into contact;
      else
        update public.people set name=btrim(payload->>'contact_name'), email=btrim(coalesce(payload->>'contact_email','')),
          phone=btrim(coalesce(payload->>'contact_phone','')) where id=contact_id returning * into contact;
      end if;
      contact_id := contact.id;
    elsif coalesce(payload->>'contact_email','') <> '' or coalesce(payload->>'contact_phone','') <> '' then
      raise exception 'CONTACT_NAME_REQUIRED';
    else
      contact_id := null;
      contact := null;
    end if;

    if org_id is null then
      insert into public.organizations(name,country_code,registration_id,website,primary_contact_id)
        values (btrim(payload->>'name'), upper(payload->>'country_code'), nullif(btrim(payload->>'registration_id'),''),
                btrim(coalesce(payload->>'website','')), contact_id) returning * into org;
      org_id := org.id;
    else
      update public.organizations set name=btrim(payload->>'name'), country_code=upper(payload->>'country_code'),
        registration_id=nullif(btrim(payload->>'registration_id'),''), website=btrim(coalesce(payload->>'website','')),
        primary_contact_id=contact_id, version=version+1 where id=org_id returning * into org;
    end if;
    after_change := jsonb_build_object('organization', to_jsonb(org), 'contact', to_jsonb(contact));
  end if;

  if scope <> 'profile' then
    owner_account := (payload->>'owner_id')::uuid;
    if not exists(select 1 from public.edition_members where edition_id=e and user_id=owner_account and role in ('admin','manager')) then
      raise exception 'INVALID_OWNER';
    end if;
    before_change := before_change || jsonb_build_object('prospect', to_jsonb(prospect));
    if was_created then
      insert into public.partner_prospects(edition_id,organization_id,owner_id,status,internal_note,next_contact_on,next_step)
        values (e,org_id,owner_account,payload->>'status',coalesce(payload->>'internal_note',''),nullif(payload->>'next_contact_on','')::date,btrim(coalesce(payload->>'next_step','')))
        returning * into prospect;
    else
      update public.partner_prospects set owner_id=owner_account, status=payload->>'status',
        internal_note=coalesce(payload->>'internal_note',''), next_contact_on=nullif(payload->>'next_contact_on','')::date,
        next_step=case when payload ? 'next_step' then btrim(coalesce(payload->>'next_step','')) else prospect.next_step end,
        version=version+1 where id=prospect.id returning * into prospect;
    end if;
    if prospect.status = 'potvrzen' then
      insert into public.edition_partnerships(edition_id,prospect_id) values(e,prospect.id) on conflict(prospect_id) do nothing;
    end if;
    after_change := after_change || jsonb_build_object('prospect', to_jsonb(prospect));
  end if;

  insert into public.audit_log(edition_id,actor_id,entity,entity_id,action,old_data,new_data)
    values (e,actor,'partner',prospect.id,case when was_created then 'created' else 'updated' end,
            case when not was_created then before_change end,after_change);
  if request_id_input is not null then
    insert into svdt_partners.save_receipts(edition_id, actor_id, request_id, fingerprint, prospect_id)
      values (e, actor, request_id_input, fingerprint, prospect.id);
  end if;
  return prospect.id;
end;
$$;

create or replace function public.save_deliverable(e uuid, payload jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare d public.partner_deliverables; old_d jsonb; did uuid; part uuid; partner_status text;
begin
 perform public.require_edition_editor(e);
 part := (payload->>'partnership_id')::uuid;
 -- Lock the prospect, so status changes cannot race with fulfillment updates.
 select p.status into partner_status
 from public.partner_prospects p join public.edition_partnerships s on s.prospect_id=p.id
 where s.id=part and s.edition_id=e and p.edition_id=e for update of p;
 if not found or partner_status not in ('potvrzen','uzavřeno') then
  raise exception 'PARTNERSHIP_NOT_CONFIRMED';
 end if;
 did := nullif(payload->>'id','')::uuid;
 if did is not null then
  select * into d from public.partner_deliverables where id=did and edition_id=e and partnership_id=part for update;
  if not found then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
  if d.version is distinct from (payload->>'version')::integer then raise exception 'VERSION_CONFLICT'; end if;
  if partner_status='uzavřeno' and btrim(d.title) is distinct from btrim(payload->>'title') then
   raise exception 'PARTNERSHIP_CLOSED';
  end if;
  old_d := to_jsonb(d);
  update public.partner_deliverables set title=case when partner_status='uzavřeno' then d.title else btrim(payload->>'title') end,status=payload->>'status',due_on=nullif(payload->>'due_on','')::date,evidence_url=btrim(coalesce(payload->>'evidence_url','')),version=version+1 where id=did returning * into d;
 else
  if partner_status='uzavřeno' then raise exception 'PARTNERSHIP_CLOSED'; end if;
  insert into public.partner_deliverables(edition_id,partnership_id,title,status,due_on,evidence_url)
  values(e,part,btrim(payload->>'title'),payload->>'status',nullif(payload->>'due_on','')::date,btrim(coalesce(payload->>'evidence_url',''))) returning * into d;
 end if;
 insert into public.audit_log(edition_id,actor_id,entity,entity_id,action,old_data,new_data)
 values(e,auth.uid(),'deliverable',d.id,case when old_d is null then 'created' else 'updated' end,old_d,to_jsonb(d));
 return d.id;
end;
$$;
