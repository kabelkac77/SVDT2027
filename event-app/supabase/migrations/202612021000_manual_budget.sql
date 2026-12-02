-- Standalone planning rows share the finance item identity used by partners.
alter table svdt_finance.items
  alter column prospect_id drop not null,
  add foreign key (edition_id) references public.editions,
  add column title text,
  add column category text,
  add column note text,
  drop constraint items_direction_check,
  add constraint items_source_check check (
    (prospect_id is not null and direction = 'income'
      and title is null and category is null and note is null)
    or (prospect_id is null and direction in ('income', 'expense')
      and title is not null and length(btrim(title)) between 1 and 200
      and category is not null and length(category) <= 120
      and note is not null and length(note) <= 2000)
  );
create index budget_items_edition_idx on svdt_finance.items(edition_id, id)
  where prospect_id is null;

-- A partner grant by itself never grants access to the rest of the budget.
create table svdt_finance.budget_grants (
  edition_id uuid not null,
  user_id uuid not null,
  permission text not null check (permission in ('read', 'write')),
  primary key (edition_id, user_id),
  foreign key (edition_id, user_id) references public.edition_members on delete cascade
);
create table svdt_finance.budget_item_changes (
  edition_id uuid not null references public.editions,
  actor_id uuid not null,
  request_id uuid not null,
  item_id uuid not null references svdt_finance.items,
  request_payload jsonb not null,
  before_data jsonb,
  after_data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (edition_id, actor_id, request_id)
);
alter table svdt_finance.budget_grants enable row level security;
alter table svdt_finance.budget_item_changes enable row level security;
revoke all on svdt_finance.budget_grants, svdt_finance.budget_item_changes
  from public, anon, authenticated;

create function public.budget_items(p_edition uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'can_write', g.permission = 'write' and not e.archived,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'title', i.title, 'direction', i.direction, 'category', i.category, 'note', i.note,
        'planned_minor', i.planned_minor, 'confirmed_minor', i.confirmed_minor, 'version', i.version
      ) order by i.title, i.id)
      from svdt_finance.items i where i.edition_id = e.id and i.prospect_id is null
    ), '[]'::jsonb)
  )
  from svdt_finance.budget_grants g join public.editions e on e.id = g.edition_id
  where g.edition_id = p_edition and g.user_id = auth.uid();
$$;

create function public.save_budget_item(
  p_edition uuid, p_item uuid, p_version integer, p_request uuid, p_change jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  archived_edition boolean;
  payload jsonb := jsonb_build_object('item', p_item, 'version', p_version, 'change', p_change);
  receipt svdt_finance.budget_item_changes;
  item svdt_finance.items;
  before_data jsonb;
  item_title text;
  item_category text;
  item_note text;
  item_direction text;
  planned numeric;
  confirmed numeric;
begin
  select archived into archived_edition from public.editions where id = p_edition for share;
  perform 1 from svdt_finance.budget_grants
    where edition_id = p_edition and user_id = actor and permission = 'write' for share;
  if not found then raise exception 'ACCESS_DENIED' using errcode = '42501'; end if;
  if p_request is null or p_version is null or p_version < 0
    or (p_item is null) <> (p_version = 0) then
    raise exception 'INVALID_BUDGET_ITEM';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(
    'budget_item:' || p_edition::text || ':' || actor::text || ':' || p_request::text, 0));
  select * into receipt from svdt_finance.budget_item_changes
    where edition_id = p_edition and actor_id = actor and request_id = p_request;
  if found then
    if receipt.request_payload is distinct from payload then raise exception 'REQUEST_REUSED'; end if;
    return receipt.item_id;
  end if;
  if archived_edition then raise exception 'EDITION_ARCHIVED' using errcode = '42501'; end if;
  if jsonb_typeof(p_change) is distinct from 'object' then raise exception 'INVALID_BUDGET_ITEM'; end if;
  if p_change - array['title', 'direction', 'category', 'note', 'planned_minor', 'confirmed_minor'] <> '{}'::jsonb
    or jsonb_typeof(p_change->'title') is distinct from 'string'
    or jsonb_typeof(p_change->'direction') is distinct from 'string'
    or coalesce(jsonb_typeof(p_change->'category'), 'string') <> 'string'
    or coalesce(jsonb_typeof(p_change->'note'), 'string') <> 'string'
    or coalesce(jsonb_typeof(p_change->'planned_minor'), 'null') not in ('number', 'null')
    or coalesce(jsonb_typeof(p_change->'confirmed_minor'), 'null') not in ('number', 'null') then
    raise exception 'INVALID_BUDGET_ITEM';
  end if;
  item_title := btrim(p_change->>'title');
  item_category := btrim(coalesce(p_change->>'category', ''));
  item_note := btrim(coalesce(p_change->>'note', ''));
  item_direction := p_change->>'direction';
  planned := (p_change->>'planned_minor')::numeric;
  confirmed := (p_change->>'confirmed_minor')::numeric;
  if length(item_title) not between 1 and 200 or length(item_category) > 120 or length(item_note) > 2000
    or item_direction not in ('income', 'expense')
    or planned not between 0 and 100000000000 or trunc(planned) <> planned
    or confirmed not between 0 and 100000000000 or trunc(confirmed) <> confirmed then
    raise exception 'INVALID_BUDGET_ITEM';
  end if;
  if p_item is null then
    insert into svdt_finance.items(edition_id, direction, title, category, note, planned_minor, confirmed_minor)
      values (p_edition, item_direction, item_title, item_category, item_note, planned, confirmed)
      returning * into item;
  else
    select * into item from svdt_finance.items
      where id = p_item and edition_id = p_edition and prospect_id is null for update;
    if not found then raise exception 'ACCESS_DENIED' using errcode = '42501'; end if;
    if item.version <> p_version then raise exception 'VERSION_CONFLICT'; end if;
    if item.direction <> item_direction then raise exception 'INVALID_BUDGET_ITEM'; end if;
    before_data := to_jsonb(item);
    update svdt_finance.items set title = item_title, category = item_category, note = item_note,
      planned_minor = planned, confirmed_minor = confirmed, version = version + 1
      where id = item.id returning * into item;
  end if;
  insert into svdt_finance.budget_item_changes
    (edition_id, actor_id, request_id, item_id, request_payload, before_data, after_data)
    values (p_edition, actor, p_request, item.id, payload, before_data, to_jsonb(item));
  return item.id;
end;
$$;

revoke all on function public.budget_items(uuid), public.save_budget_item(uuid,uuid,integer,uuid,jsonb)
  from public, anon, authenticated;
grant execute on function public.budget_items(uuid), public.save_budget_item(uuid,uuid,integer,uuid,jsonb)
  to authenticated;
