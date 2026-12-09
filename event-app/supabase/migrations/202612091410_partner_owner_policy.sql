-- Assignment can affect visibility for owner-scoped grants. Keep the
-- authorization decision alongside the persisted assignment.
create function svdt_partners.require_partner_owner_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1
    from svdt_finance.partner_grants as grant_row
    where grant_row.edition_id = old.edition_id
      and grant_row.coverage = 'owned'
      and grant_row.user_id in (old.owner_id, new.owner_id)
  ) and not exists (
    select 1
    from public.edition_members as member
    where member.edition_id = old.edition_id
      and member.user_id = auth.uid()
      and member.role = 'admin'
  ) then
    raise exception 'PARTNER_OWNER_ADMIN_REQUIRED' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function svdt_partners.require_partner_owner_change()
  from public, anon, authenticated;

create trigger partner_owner_change_permission
before update of owner_id on public.partner_prospects
for each row
when (old.owner_id is distinct from new.owner_id)
execute function svdt_partners.require_partner_owner_change();
