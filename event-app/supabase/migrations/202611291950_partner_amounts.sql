-- The first budget items are CZK partner income. One item follows an outreach across status changes.
create schema svdt_finance;
revoke all on schema svdt_finance from public, anon, authenticated;

create table svdt_finance.partner_grants (
  edition_id uuid not null,
  user_id uuid not null,
  coverage text not null check (coverage in ('owned', 'all_partners')),
  permission text not null check (permission in ('read', 'write')),
  primary key (edition_id, user_id),
  foreign key (edition_id, user_id) references public.edition_members on delete cascade
);

create table svdt_finance.items (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null,
  prospect_id uuid not null unique,
  direction text not null default 'income' check (direction = 'income'),
  currency text not null default 'CZK' check (currency = 'CZK'),
  planned_minor bigint check (planned_minor between 0 and 100000000000),
  confirmed_minor bigint check (confirmed_minor between 0 and 100000000000),
  version integer not null default 1 check (version > 0),
  foreign key (prospect_id, edition_id) references public.partner_prospects(id, edition_id)
);

-- A committed change is also the receipt for a retried request.
create table svdt_finance.partner_amount_changes (
  edition_id uuid not null references public.editions,
  actor_id uuid not null,
  request_id uuid not null,
  item_id uuid not null references svdt_finance.items,
  field_name text not null,
  old_minor bigint,
  new_minor bigint,
  expected_version integer not null,
  saved_version integer not null,
  created_at timestamptz not null default now(),
  primary key (edition_id, actor_id, request_id)
);
alter table svdt_finance.partner_grants enable row level security;
alter table svdt_finance.items enable row level security;
alter table svdt_finance.partner_amount_changes enable row level security;
revoke all on all tables in schema svdt_finance from public, anon, authenticated;

create function public.partner_amounts(p_edition uuid)
returns table(prospect_id uuid, planned_minor bigint, confirmed_minor bigint, version integer, can_write boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, i.planned_minor, i.confirmed_minor, coalesce(i.version, 0), g.permission = 'write' and not e.archived
  from svdt_finance.partner_grants g
  join public.partner_prospects p on p.edition_id = g.edition_id
  join public.editions e on e.id = p.edition_id
  left join svdt_finance.items i on i.prospect_id = p.id
  where g.edition_id = p_edition and g.user_id = auth.uid() and (g.coverage = 'all_partners' or p.owner_id = g.user_id)
  order by p.id;
$$;

create function public.save_partner_amount(
  p_edition uuid, p_prospect uuid, p_field text, p_minor bigint, p_version integer, p_request uuid
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  grant_row svdt_finance.partner_grants;
  item svdt_finance.items;
  receipt svdt_finance.partner_amount_changes;
  prior_minor bigint;
  archived_edition boolean;
begin
  select * into grant_row from svdt_finance.partner_grants
    where edition_id = p_edition and user_id = actor and permission = 'write' for share;
  if not found then raise exception 'ACCESS_DENIED' using errcode = '42501'; end if;
  select archived into archived_edition from public.editions where id = p_edition for share;
  -- Serializes first creation as well as changes of the owner used by an owned grant.
  perform 1 from public.partner_prospects where id = p_prospect and edition_id = p_edition
    and (grant_row.coverage = 'all_partners' or owner_id = actor) for update;
  if not found then raise exception 'ACCESS_DENIED' using errcode = '42501'; end if;
  if p_request is null or p_version is null or p_version < 0 or p_field is null
     or p_field not in ('planned_minor', 'confirmed_minor') or p_minor not between 0 and 100000000000 then
    raise exception 'INVALID_AMOUNT_CHANGE';
  end if;

  select * into item from svdt_finance.items where prospect_id = p_prospect for update;
  select * into receipt from svdt_finance.partner_amount_changes
    where edition_id = p_edition and actor_id = actor and request_id = p_request;
  if found then
    if receipt.item_id is distinct from item.id or receipt.field_name <> p_field
       or receipt.new_minor is distinct from p_minor or receipt.expected_version <> p_version then
      raise exception 'REQUEST_REUSED';
    end if;
    return receipt.saved_version;
  end if;
  if archived_edition then raise exception 'EDITION_ARCHIVED' using errcode = '42501'; end if;
  if coalesce(item.version, 0) <> p_version then raise exception 'VERSION_CONFLICT'; end if;
  prior_minor := case when p_field = 'planned_minor' then item.planned_minor else item.confirmed_minor end;
  if item.id is null then
    insert into svdt_finance.items(edition_id, prospect_id, planned_minor, confirmed_minor)
      values (p_edition, p_prospect, case when p_field = 'planned_minor' then p_minor end,
              case when p_field = 'confirmed_minor' then p_minor end)
      returning * into item;
  else
    update svdt_finance.items set
      planned_minor = case when p_field = 'planned_minor' then p_minor else planned_minor end,
      confirmed_minor = case when p_field = 'confirmed_minor' then p_minor else confirmed_minor end,
      version = version + 1 where id = item.id returning * into item;
  end if;
  insert into svdt_finance.partner_amount_changes
    (edition_id, actor_id, request_id, item_id, field_name, old_minor, new_minor, expected_version, saved_version)
    values (p_edition, actor, p_request, item.id, p_field, prior_minor, p_minor, p_version, item.version);
  return item.version;
end;
$$;

revoke all on function public.partner_amounts(uuid), public.save_partner_amount(uuid,uuid,text,bigint,integer,uuid)
  from public, anon, authenticated;
grant execute on function public.partner_amounts(uuid), public.save_partner_amount(uuid,uuid,text,bigint,integer,uuid)
  to authenticated;
