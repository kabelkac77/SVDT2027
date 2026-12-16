-- Existing callers submit the full form. New clients send only the edited section.
-- CREATE OR REPLACE keeps the existing RPC signature and privileges.
create or replace function public.save_partner(e uuid, payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  scope text := coalesce(payload->>'scope', 'both');
  prospect_id_input uuid := nullif(payload->>'id','')::uuid;
  org_id uuid := nullif(payload->>'organization_id','')::uuid;
  owner_account uuid;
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

  if not was_created then
    select * into prospect from public.partner_prospects
      where id = prospect_id_input and edition_id = e for update;
    if not found then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
    if org_id is distinct from prospect.organization_id then raise exception 'ORGANIZATION_IMMUTABLE'; end if;
    if scope <> 'profile' and prospect.version is distinct from (payload->>'version')::integer then
      raise exception 'VERSION_CONFLICT';
    end if;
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
      insert into public.partner_prospects(edition_id,organization_id,owner_id,status,internal_note,next_contact_on)
        values (e,org_id,owner_account,payload->>'status',coalesce(payload->>'internal_note',''),nullif(payload->>'next_contact_on','')::date)
        returning * into prospect;
    else
      update public.partner_prospects set owner_id=owner_account, status=payload->>'status',
        internal_note=coalesce(payload->>'internal_note',''), next_contact_on=nullif(payload->>'next_contact_on','')::date,
        version=version+1 where id=prospect.id returning * into prospect;
    end if;
    if prospect.status = 'potvrzen' then
      insert into public.edition_partnerships(edition_id,prospect_id) values(e,prospect.id) on conflict(prospect_id) do nothing;
    end if;
    after_change := after_change || jsonb_build_object('prospect', to_jsonb(prospect));
  end if;

  insert into public.audit_log(edition_id,actor_id,entity,entity_id,action,old_data,new_data)
    values (e,auth.uid(),'partner',prospect.id,case when was_created then 'created' else 'updated' end,
            case when not was_created then before_change end,after_change);
  return prospect.id;
end;
$$;
