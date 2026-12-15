-- Run only on the separately confirmed project. Catalog-only diagnostics; no migration proof.
-- Does not read business rows, issue grants or apply DDL.
BEGIN READ ONLY;
SET LOCAL search_path = pg_catalog;
SELECT 'catalog_only_not_migration_proof' AS scope,
       current_setting('transaction_read_only') AS transaction_read_only;
WITH expected(name,scope) AS (VALUES
 ('public.events','application'),
 ('public.editions','application'),
 ('public.edition_members','application'),
 ('public.people','application'),
 ('public.organizations','application'),
 ('public.partner_prospects','application'),
 ('public.edition_partnerships','application'),
 ('public.partner_deliverables','application'),
 ('public.audit_log','application'),
 ('public.partner_historical_records','application'),
 ('public.crew_members','application'),
 ('public.crew_categories','application'),
 ('public.crew_roster','application'),
 ('public.crew_compensation','application'),
 ('public.crew_audit','application'),
 ('public.crew_requests','application'),
 ('public.crew_shifts','application'),
 ('public.crew_shift_assignments','application'),
 ('public.crew_shift_leads','application'),
 ('public.crew_shift_audit','application'),
 ('public.crew_brigades','application'),
 ('public.crew_brigade_participants','application'),
 ('public.crew_brigade_organizers','application'),
 ('public.crew_brigade_audit','application'),
 ('public.crew_transfer_packages','application'),
 ('public.crew_transfer_links','application'),
 ('public.crew_import_approvals','application'),
 ('public.crew_import_revocations','application'),
 ('public.crew_import_requests','application'),
 ('public.crew_import_source_rows','application'),
 ('public.operations_grants','application'),
 ('public.operations_zones','application'),
 ('public.operations_tasks','application'),
 ('public.operations_registrations','application'),
 ('svdt_partners.save_receipts','application'),
  ('svdt_partners.directory_state','application'), ('svdt_partners.directory_receipts','application'),
 ('svdt_finance.partner_grants','application'),
 ('svdt_finance.items','application'),
 ('svdt_finance.partner_amount_changes','application'),
 ('svdt_finance.invoices','application'),
 ('svdt_finance.invoice_changes','application'),
 ('svdt_finance.movements','application'),
 ('svdt_finance.allocations','application'),
 ('svdt_finance.ledger_changes','application'),
 ('svdt_finance.budget_grants','application'),
 ('svdt_finance.budget_item_changes','application'),
 ('auth.users','platform'),
 ('auth.identities','platform'),
 ('storage.buckets','platform'),
 ('storage.objects','platform')
), objects AS (
 SELECT expected.*,c.oid AS object_id
 FROM expected
 LEFT JOIN pg_namespace n ON n.nspname=split_part(expected.name,'.',1)
 LEFT JOIN pg_class c ON c.relnamespace=n.oid AND c.relname=split_part(expected.name,'.',2)
), roles AS (
 SELECT to_regrole('authenticated') AS authenticated_id,to_regrole('anon') AS anon_id
)
SELECT o.name,o.scope,o.object_id IS NOT NULL AS present,c.relrowsecurity AS rls_enabled,
       CASE WHEN o.object_id IS NOT NULL AND r.authenticated_id IS NOT NULL
         THEN has_table_privilege(r.authenticated_id,o.object_id,'SELECT') ELSE false END AS authenticated_select,
       CASE WHEN o.object_id IS NOT NULL AND r.authenticated_id IS NOT NULL
         THEN has_table_privilege(r.authenticated_id,o.object_id,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') ELSE false END AS authenticated_direct_mutation,
       CASE WHEN o.object_id IS NOT NULL AND r.anon_id IS NOT NULL
         THEN has_table_privilege(r.anon_id,o.object_id,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') ELSE false END AS anon_table_access,
       (SELECT count(*)::integer FROM pg_policy p WHERE p.polrelid=o.object_id) AS policy_count
FROM objects o CROSS JOIN roles r LEFT JOIN pg_class c ON c.oid=o.object_id ORDER BY o.name;
WITH expected(signature) AS (VALUES
 ('public.save_partner(uuid,jsonb)'),
  ('public.directory_blocked(public.partner_prospects)'), ('public.partner_directory(uuid,uuid)'), ('public.change_partner_directory(uuid,uuid,text,jsonb)'),
  ('public.open_partner_year(uuid,uuid)'),
 ('public.save_deliverable(uuid,jsonb)'),
 ('public.crew_role(uuid)'),
 ('public.crew_finance(uuid)'),
 ('public.crew_member_directory(uuid)'),
 ('public.crew_write(uuid,text,jsonb,uuid)'),
 ('public.crew_staffing(uuid)'),
 ('public.crew_shift_names(uuid,uuid)'),
 ('public.write_crew_staffing(uuid,text,jsonb,uuid)'),
 ('public.crew_brigades_board(uuid)'),
 ('public.write_crew_brigade(uuid,uuid,text,jsonb,uuid)'),
 ('public.partner_amounts(uuid)'),
 ('public.save_partner_amount(uuid,uuid,text,bigint,integer,uuid)'),
 ('public.partner_invoices(uuid)'),
 ('public.save_partner_invoice(uuid,uuid,uuid,text,date,date,bigint,text,integer,uuid)'),
 ('public.partner_ledger(uuid)'),
 ('public.partner_ledger_details(uuid,uuid)'),
 ('public.save_partner_ledger(uuid,uuid,uuid,jsonb)'),
 ('public.partner_payment_receipt(uuid,uuid,uuid,uuid)'),
 ('public.save_partner_payment_attempt(uuid,uuid,uuid,uuid,jsonb)'),
 ('public.budget_items(uuid)'),
 ('public.save_budget_item(uuid,uuid,integer,uuid,jsonb)'),
 ('public.operations_registration_access(uuid)'),
 ('public.operations_write(uuid,text,jsonb,uuid)'),
 ('public.crew_transfer_source_row(text,text,text)'),
 ('public.crew_transfer_capture()'),
 ('public.crew_transfer_immutable()'),
 ('public.crew_transfer_target_snapshot(uuid)'),
 ('public.crew_import_immutable()'),
 ('public.crew_import_json_unique(json,integer)'),
 ('public.crew_import_json(text)'),
 ('public.crew_import_rows(jsonb,text)'),
 ('public.crew_import_source(text)'),
 ('public.crew_import_uuid(text)'),
 ('public.crew_import_plan(uuid,text)'),
 ('public.crew_import_actor(uuid,boolean)'),
 ('public.crew_import_target_fingerprint(uuid)'),
 ('public.crew_import_target_preview(uuid)'),
 ('public.crew_import_stage_approval(uuid,text,text,timestamptz)'),
 ('public.crew_import_revoke(uuid,uuid)'),
 ('public.crew_import_apply(uuid,uuid,uuid,text,text)'),
 ('public.crew_transfer_history_index(uuid,uuid)'),
 ('public.crew_transfer_history_row(uuid,uuid,uuid)')
), procedures AS (
 SELECT signature,to_regprocedure(signature) AS object_id FROM expected
), roles AS (
 SELECT to_regrole('authenticated') AS authenticated_id,to_regrole('anon') AS anon_id
)
SELECT p.signature,p.object_id IS NOT NULL AS present,
       CASE WHEN p.object_id IS NOT NULL AND r.authenticated_id IS NOT NULL
         THEN has_function_privilege(r.authenticated_id,p.object_id,'EXECUTE') ELSE false END AS authenticated_execute,
       CASE WHEN p.object_id IS NOT NULL AND r.anon_id IS NOT NULL
         THEN has_function_privilege(r.anon_id,p.object_id,'EXECUTE') ELSE false END AS anon_execute,
       EXISTS(SELECT 1 FROM pg_proc q CROSS JOIN LATERAL aclexplode(coalesce(q.proacl,acldefault('f',q.proowner))) a WHERE q.oid=p.object_id AND a.grantee=0 AND a.privilege_type='EXECUTE') AS public_execute
FROM procedures p CROSS JOIN roles r ORDER BY p.signature;
SELECT expected.name AS trigger_name,t.oid IS NOT NULL AS present,
       t.tgenabled IN ('O','A') AS fires_on_normal_writes
FROM (VALUES ('public.crew_shifts','crew_shift_reconfirm_after_time_change')) expected(relation,name)
LEFT JOIN pg_trigger t ON t.tgrelid=to_regclass(expected.relation) AND t.tgname=expected.name AND NOT t.tgisinternal;
SELECT EXISTS(
 SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='supabase_migrations' AND c.relname='schema_migrations'
) AS migration_registry_present;
SELECT expected.name,r.oid IS NOT NULL AS present,r.rolbypassrls AS bypass_rls
FROM (VALUES ('anon'),('authenticated'),('service_role')) expected(name)
LEFT JOIN pg_roles r ON r.rolname=expected.name ORDER BY expected.name;
COMMIT;
