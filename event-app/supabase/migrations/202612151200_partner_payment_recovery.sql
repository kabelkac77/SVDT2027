-- Only the original actor, with current financial access to the same prospect,
-- can look up the payment receipt. Absence is not a reservation or cancellation.
create function public.partner_payment_receipt(p_edition uuid, p_prospect uuid, p_actor uuid, p_request uuid)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare
  payment_id uuid;
begin
  if p_actor is null or p_actor is distinct from auth.uid() or not exists (
    select 1 from public.partner_amounts(p_edition) a where a.prospect_id = p_prospect
  ) then
    raise exception 'ACCESS_DENIED' using errcode = '42501';
  end if;

  select c.movement_id into payment_id
  from svdt_finance.ledger_changes c
  join svdt_finance.items i on i.id = c.item_id
  where c.edition_id = p_edition and c.actor_id = p_actor and c.request_id = p_request
    and i.edition_id = p_edition and i.prospect_id = p_prospect
    and c.new_data->>'kind' = 'payment';
  return payment_id;
end;
$$;

-- Bind payment submissions to the same actor as the browser's recovery ID.
-- Reuse the existing write transaction, locking and fingerprint comparison.
create function public.save_partner_payment_attempt(p_edition uuid, p_prospect uuid, p_actor uuid, p_request uuid, p_change jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
begin
  if p_actor is null or p_actor is distinct from auth.uid() then
    raise exception 'ACCESS_DENIED' using errcode = '42501';
  end if;
  if p_change->>'kind' is distinct from 'payment' then
    raise exception 'INVALID_MOVEMENT';
  end if;
  return public.save_partner_ledger(p_edition, p_prospect, p_request, p_change);
end;
$$;

revoke all on function public.partner_payment_receipt(uuid,uuid,uuid,uuid),
  public.save_partner_payment_attempt(uuid,uuid,uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.partner_payment_receipt(uuid,uuid,uuid,uuid),
  public.save_partner_payment_attempt(uuid,uuid,uuid,uuid,jsonb) to authenticated;
