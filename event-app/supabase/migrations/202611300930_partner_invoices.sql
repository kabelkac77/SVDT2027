-- A document may precede the first estimate. Version zero still means no amount has been edited.
alter table svdt_finance.items drop constraint items_version_check,
  add constraint items_version_check check (version >= 0);

create table svdt_finance.invoices (
  id uuid primary key,
  item_id uuid not null references svdt_finance.items,
  reference text not null check (reference = btrim(reference) and length(reference) between 1 and 100),
  issued_on date,
  due_on date,
  amount_minor bigint check (amount_minor between 0 and 100000000000),
  status text not null check (status in ('issued', 'void')),
  version integer not null check (version > 0)
);
create unique index partner_invoice_reference on svdt_finance.invoices(item_id, lower(reference));

create table svdt_finance.invoice_changes (
  edition_id uuid not null references public.editions,
  actor_id uuid not null,
  request_id uuid not null,
  invoice_id uuid not null references svdt_finance.invoices,
  old_data jsonb,
  new_data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (edition_id, actor_id, request_id)
);
alter table svdt_finance.invoices enable row level security;
alter table svdt_finance.invoice_changes enable row level security;
revoke all on svdt_finance.invoices, svdt_finance.invoice_changes from public, anon, authenticated;

create function public.partner_invoices(p_edition uuid)
returns table(prospect_id uuid, can_write boolean, invoice_id uuid, reference text, issued_on date,
              due_on date, amount_minor bigint, status text, version integer)
language sql stable security definer set search_path = '' as $$
  select a.prospect_id, a.can_write, d.id, d.reference, d.issued_on, d.due_on, d.amount_minor, d.status, d.version
  from public.partner_amounts(p_edition) a
  left join svdt_finance.items i on i.prospect_id = a.prospect_id
  left join svdt_finance.invoices d on d.item_id = i.id;
$$;

create function public.save_partner_invoice(
  p_edition uuid, p_prospect uuid, p_invoice uuid, p_reference text, p_issued_on date, p_due_on date,
  p_amount_minor bigint, p_status text, p_version integer, p_request uuid
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  grant_coverage text;
  archived_edition boolean;
  target_item uuid;
  doc svdt_finance.invoices;
  receipt svdt_finance.invoice_changes;
  before_change jsonb;
  fields jsonb;
begin
  select coverage into grant_coverage from svdt_finance.partner_grants
    where edition_id = p_edition and user_id = actor and permission = 'write' for share;
  if not found then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
  select archived into archived_edition from public.editions where id = p_edition for share;
  perform 1 from public.partner_prospects where id = p_prospect and edition_id = p_edition
    and (grant_coverage = 'all_partners' or owner_id = actor) for update;
  if not found then raise exception 'ACCESS_DENIED' using errcode='42501'; end if;
  if p_request is null or p_invoice is null or p_version is null or p_version < 0
     or length(btrim(coalesce(p_reference,''))) not between 1 and 100
     or p_status is null or p_status not in ('issued','void') or p_amount_minor not between 0 and 100000000000 then
    raise exception 'INVALID_INVOICE';
  end if;
  fields := jsonb_build_object('reference', btrim(p_reference), 'issued_on', p_issued_on,
    'due_on', p_due_on, 'amount_minor', p_amount_minor, 'status', p_status);
  select id into target_item from svdt_finance.items where prospect_id = p_prospect;
  select * into receipt from svdt_finance.invoice_changes
    where edition_id = p_edition and actor_id = actor and request_id = p_request;
  if found then
    if receipt.invoice_id <> p_invoice or receipt.new_data->>'item_id' is distinct from target_item::text
       or (receipt.new_data->>'version')::int - 1 <> p_version or not (receipt.new_data @> fields) then
      raise exception 'REQUEST_REUSED';
    end if;
    return (receipt.new_data->>'version')::int;
  end if;
  if archived_edition then raise exception 'EDITION_ARCHIVED' using errcode='42501'; end if;

  select * into doc from svdt_finance.invoices where item_id = target_item and id = p_invoice for update;
  if coalesce(doc.version, 0) <> p_version then raise exception 'VERSION_CONFLICT'; end if;
  if doc.id is null then
    if target_item is null then
      insert into svdt_finance.items(edition_id, prospect_id, version) values(p_edition, p_prospect, 0)
        returning id into target_item;
    end if;
    insert into svdt_finance.invoices(id, item_id, reference, issued_on, due_on, amount_minor, status, version)
      values(p_invoice, target_item, btrim(p_reference), p_issued_on, p_due_on, p_amount_minor, p_status, 1)
      returning * into doc;
  else
    before_change := to_jsonb(doc);
    update svdt_finance.invoices set reference=btrim(p_reference), issued_on=p_issued_on, due_on=p_due_on,
      amount_minor=p_amount_minor, status=p_status, version=version+1 where id=doc.id returning * into doc;
  end if;
  insert into svdt_finance.invoice_changes(edition_id,actor_id,request_id,invoice_id,old_data,new_data)
    values(p_edition,actor,p_request,doc.id,before_change,to_jsonb(doc));
  return doc.version;
exception when unique_violation then
  raise exception 'INVOICE_DUPLICATE';
end;
$$;

revoke all on function public.partner_invoices(uuid),
  public.save_partner_invoice(uuid,uuid,uuid,text,date,date,bigint,text,integer,uuid) from public, anon, authenticated;
grant execute on function public.partner_invoices(uuid),
  public.save_partner_invoice(uuid,uuid,uuid,text,date,date,bigint,text,integer,uuid) to authenticated;
