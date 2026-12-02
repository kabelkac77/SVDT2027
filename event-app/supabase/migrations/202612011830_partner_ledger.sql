-- Cash and barter follow the same budget item as the agreement and invoices.
create table svdt_finance.movements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references svdt_finance.items(id),
  kind text not null check (kind in ('payment', 'refund', 'barter')),
  posted_on date not null check (isfinite(posted_on)),
  amount_minor bigint check (amount_minor between 0 and 100000000000),
  note text not null check (length(note) <= 2000),
  reverses_id uuid,
  created_at timestamptz not null default now(),
  unique (id, item_id),
  foreign key (reverses_id, item_id) references svdt_finance.movements(id, item_id),
  check ((kind = 'refund') = (reverses_id is not null)),
  check (kind = 'barter' and note <> '' or kind <> 'barter' and amount_minor is not null and amount_minor > 0)
);
create index movement_item_date on svdt_finance.movements(item_id, posted_on desc, id);
create index movement_refunds on svdt_finance.movements(reverses_id) where reverses_id is not null;

alter table svdt_finance.invoices add unique (id, item_id);
create table svdt_finance.allocations (
  item_id uuid not null,
  payment_id uuid not null,
  invoice_id uuid not null,
  amount_minor bigint not null check (amount_minor between 0 and 100000000000),
  version integer not null check (version > 0),
  primary key (payment_id, invoice_id),
  foreign key (payment_id, item_id) references svdt_finance.movements(id, item_id),
  foreign key (invoice_id, item_id) references svdt_finance.invoices(id, item_id)
);
create index allocations_invoice on svdt_finance.allocations(invoice_id);

create table svdt_finance.ledger_changes (
  edition_id uuid not null references public.editions,
  actor_id uuid not null,
  request_id uuid not null,
  item_id uuid not null references svdt_finance.items(id),
  movement_id uuid not null references svdt_finance.movements(id),
  fingerprint bytea not null,
  old_data jsonb,
  new_data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (edition_id, actor_id, request_id)
);

alter table svdt_finance.movements enable row level security;
alter table svdt_finance.allocations enable row level security;
alter table svdt_finance.ledger_changes enable row level security;
revoke all on svdt_finance.movements, svdt_finance.allocations, svdt_finance.ledger_changes
  from public, anon, authenticated;

create function public.partner_ledger(p_edition uuid)
returns table(prospect_id uuid, can_write boolean, confirmed_minor bigint,
              received_minor bigint, barter_minor bigint, unpriced_barters bigint)
language sql stable security definer set search_path = '' as $$
  select a.prospect_id, a.can_write, a.confirmed_minor,
    coalesce(m.cash, 0)::bigint, m.barter::bigint, m.unpriced
  from public.partner_amounts(p_edition) a
  left join svdt_finance.items i on i.prospect_id = a.prospect_id
  left join lateral (
    select sum(case kind when 'payment' then amount_minor when 'refund' then -amount_minor end) cash,
      sum(amount_minor) filter (where kind = 'barter') barter,
      count(*) filter (where kind = 'barter' and amount_minor is null) unpriced
    from svdt_finance.movements where item_id = i.id
  ) m on true
  order by a.prospect_id;
$$;

create function public.partner_ledger_details(p_edition uuid, p_prospect uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'can_write', a.can_write,
    'movements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'posted_on', m.posted_on, 'amount_minor', m.amount_minor,
        'note', m.note, 'reverses_id', m.reverses_id,
        'available_minor', case when m.kind = 'payment' then m.amount_minor
          - coalesce((select sum(r.amount_minor) from svdt_finance.movements r where r.reverses_id = m.id), 0)
          - coalesce((select sum(x.amount_minor) from svdt_finance.allocations x where x.payment_id = m.id), 0) end,
        'allocations', coalesce((
          select jsonb_agg(jsonb_build_object('invoice_id', x.invoice_id, 'amount_minor', x.amount_minor, 'version', x.version)
                           order by x.invoice_id)
          from svdt_finance.allocations x where x.payment_id = m.id
        ), '[]'::jsonb)
      ) order by m.posted_on desc, m.created_at desc, m.id)
      from svdt_finance.movements m where m.item_id = i.id
    ), '[]'::jsonb),
    'invoices', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'reference', d.reference, 'status', d.status, 'amount_minor', d.amount_minor,
        'allocated_minor', paid.minor, 'remaining_minor', d.amount_minor - paid.minor
      ) order by d.issued_on desc nulls last, d.id)
      from svdt_finance.invoices d
      cross join lateral (
        select coalesce(sum(x.amount_minor), 0) minor
        from svdt_finance.allocations x where x.invoice_id = d.id
      ) paid
      where d.item_id = i.id
    ), '[]'::jsonb)
  )
  from public.partner_amounts(p_edition) a
  left join svdt_finance.items i on i.prospect_id = a.prospect_id
  where a.prospect_id = p_prospect;
$$;

create function public.save_partner_ledger(p_edition uuid, p_prospect uuid, p_request uuid, p_change jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  grant_coverage text;
  archived_edition boolean;
  target_item uuid;
  receipt svdt_finance.ledger_changes;
  fingerprint bytea;
  operation text := p_change->>'kind';
  minor bigint := (p_change->>'amount_minor')::bigint;
  posted date := (p_change->>'posted_on')::date;
  note_text text := btrim(coalesce(p_change->>'note', ''));
  payment_id_input uuid := (p_change->>'payment_id')::uuid;
  invoice_id_input uuid := (p_change->>'invoice_id')::uuid;
  expected_version integer := (p_change->>'version')::integer;
  payment svdt_finance.movements;
  doc svdt_finance.invoices;
  allocation svdt_finance.allocations;
  saved_id uuid;
  before_change jsonb;
  after_change jsonb;
  payment_free bigint;
  invoice_others bigint;
begin
  select coverage into grant_coverage from svdt_finance.partner_grants
    where edition_id = p_edition and user_id = actor and permission = 'write' for share;
  if not found then raise exception 'ACCESS_DENIED' using errcode = '42501'; end if;
  select archived into archived_edition from public.editions where id = p_edition for share;
  perform 1 from public.partner_prospects where id = p_prospect and edition_id = p_edition
    and (grant_coverage = 'all_partners' or owner_id = actor) for update;
  if not found then raise exception 'ACCESS_DENIED' using errcode = '42501'; end if;

  if p_request is null or operation is null or operation not in ('payment', 'refund', 'barter', 'allocation')
     or minor not between 0 and 100000000000 or length(note_text) > 2000 then
    raise exception 'INVALID_MOVEMENT';
  end if;
  fingerprint := sha256(convert_to(p_change::text, 'UTF8'));
  -- Also serialize a reused key aimed at a different prospect in the same edition.
  perform pg_advisory_xact_lock(hashtextextended(concat('partner_ledger:', p_edition, ':', actor, ':', p_request), 0));
  select id into target_item from svdt_finance.items where prospect_id = p_prospect;
  select * into receipt from svdt_finance.ledger_changes
    where edition_id = p_edition and actor_id = actor and request_id = p_request;
  if found then
    if receipt.item_id is distinct from target_item or receipt.fingerprint <> fingerprint then
      raise exception 'REQUEST_REUSED';
    end if;
    return receipt.movement_id;
  end if;
  if archived_edition then raise exception 'EDITION_ARCHIVED' using errcode = '42501'; end if;

  if operation in ('refund', 'allocation') then
    select * into payment from svdt_finance.movements
      where id = payment_id_input and item_id = target_item and kind = 'payment';
    if not found then raise exception 'PAYMENT_NOT_FOUND'; end if;
    payment_free := payment.amount_minor
      - coalesce((select sum(amount_minor) from svdt_finance.movements where reverses_id = payment.id), 0)
      - coalesce((select sum(amount_minor) from svdt_finance.allocations where payment_id = payment.id), 0);
  end if;

  if operation = 'allocation' then
    if minor is null or expected_version is null or expected_version < 0 then raise exception 'INVALID_ALLOCATION'; end if;
    select * into doc from svdt_finance.invoices where id = invoice_id_input and item_id = target_item;
    if not found then raise exception 'INVOICE_NOT_FOUND'; end if;
    select * into allocation from svdt_finance.allocations where payment_id = payment.id and invoice_id = doc.id;
    if coalesce(allocation.version, 0) <> expected_version then raise exception 'VERSION_CONFLICT'; end if;
    if minor > payment_free + coalesce(allocation.amount_minor, 0) then raise exception 'PAYMENT_ALLOCATION_LIMIT'; end if;
    if minor > coalesce(allocation.amount_minor, 0) then
      if doc.status <> 'issued' then raise exception 'INVOICE_VOID'; end if;
      select coalesce(sum(amount_minor), 0) into invoice_others from svdt_finance.allocations
        where invoice_id = doc.id and payment_id <> payment.id;
      if minor + invoice_others > doc.amount_minor then raise exception 'INVOICE_ALLOCATION_LIMIT'; end if;
    end if;

    -- Keep zero assignments as versioned rows so a stale draft cannot recreate a removed assignment.
    before_change := case when allocation.version is not null then to_jsonb(allocation) end;
    insert into svdt_finance.allocations(item_id, payment_id, invoice_id, amount_minor, version)
      values(target_item, payment.id, doc.id, minor, expected_version + 1)
      on conflict (payment_id, invoice_id) do update set amount_minor = excluded.amount_minor, version = excluded.version
      returning * into allocation;
    saved_id := payment.id;
    after_change := jsonb_build_object('allocation', to_jsonb(allocation));
  else
    if posted is null or not isfinite(posted)
       or operation = 'barter' and note_text = ''
       or operation <> 'barter' and (minor is null or minor <= 0) then raise exception 'INVALID_MOVEMENT'; end if;
    if operation = 'refund' and (posted < payment.posted_on or minor > payment_free) then raise exception 'REFUND_LIMIT'; end if;
    if target_item is null then
      insert into svdt_finance.items(edition_id, prospect_id, version)
        values(p_edition, p_prospect, 0) returning id into target_item;
    end if;
    insert into svdt_finance.movements as m(item_id, kind, posted_on, amount_minor, note, reverses_id)
      values(target_item, operation, posted, minor, note_text, payment.id)
      returning m.id, to_jsonb(m) into saved_id, after_change;
  end if;

  insert into svdt_finance.ledger_changes(edition_id, actor_id, request_id, item_id, movement_id, fingerprint, old_data, new_data)
    values(p_edition, actor, p_request, target_item, saved_id, fingerprint, before_change, after_change);
  return saved_id;
end;
$$;

revoke all on function public.partner_ledger(uuid), public.partner_ledger_details(uuid,uuid),
  public.save_partner_ledger(uuid,uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.partner_ledger(uuid), public.partner_ledger_details(uuid,uuid),
  public.save_partner_ledger(uuid,uuid,uuid,jsonb) to authenticated;
