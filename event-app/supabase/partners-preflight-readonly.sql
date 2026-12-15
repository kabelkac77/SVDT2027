-- Partneři v9. Na potvrzeném projektu spusť celý tento jediný SELECT.
-- Čte pouze systémový katalog. Nevolá aplikační funkce ani nečte řádky evidence.
-- Výsledek je jeden řádek bez kontaktů, klíčů, definic funkcí a údajů o účtech.
-- Do soukromého chatu stačí zkopírovat hodnotu sloupce kontrola_partneru.
-- Přítomnost objektů sama nedokládá provedené migrace ani účinné oddělení účtů.
WITH tabulky(jmeno) AS (VALUES
  ('public.events'), ('public.editions'), ('public.edition_members'),
  ('public.organizations'), ('public.people'), ('public.partner_prospects'),
  ('public.edition_partnerships'), ('public.partner_deliverables'),
  ('public.partner_historical_records'), ('public.audit_log'),
  ('svdt_partners.save_receipts'),
  ('svdt_partners.directory_state'), ('svdt_partners.directory_receipts'), ('svdt_finance.partner_grants'),
  ('svdt_finance.items'), ('svdt_finance.partner_amount_changes'),
  ('svdt_finance.invoices'), ('svdt_finance.invoice_changes'),
  ('svdt_finance.movements'), ('svdt_finance.allocations'), ('svdt_finance.ledger_changes')
), rozhrani(podpis) AS (VALUES
  ('public.save_partner(uuid,jsonb)'),
  ('public.directory_blocked(public.partner_prospects)'), ('public.partner_directory(uuid,uuid)'), ('public.change_partner_directory(uuid,uuid,text,jsonb)'),
  ('public.open_partner_year(uuid,uuid)'), ('public.save_deliverable(uuid,jsonb)'),
  ('public.partner_amounts(uuid)'),
  ('public.save_partner_amount(uuid,uuid,text,bigint,integer,uuid)'),
  ('public.partner_invoices(uuid)'),
  ('public.save_partner_invoice(uuid,uuid,uuid,text,date,date,bigint,text,integer,uuid)'),
  ('public.partner_ledger(uuid)'), ('public.partner_ledger_details(uuid,uuid)'),
  ('public.save_partner_ledger(uuid,uuid,uuid,jsonb)'),
 ('public.partner_payment_receipt(uuid,uuid,uuid,uuid)'),
 ('public.save_partner_payment_attempt(uuid,uuid,uuid,uuid,jsonb)')
), prava AS (
  SELECT pg_catalog.to_regrole('anon') AS anon, pg_catalog.to_regrole('authenticated') AS prihlaseny
), t AS (
  SELECT jmeno, c.oid, c.relrowsecurity AS rls,
    pg_catalog.has_table_privilege(prava.anon,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') AS anonym,
    pg_catalog.has_table_privilege(prava.prihlaseny,c.oid,'INSERT,UPDATE,DELETE,TRUNCATE') AS primy_zapis
  FROM tabulky CROSS JOIN prava
  LEFT JOIN pg_catalog.pg_class c ON c.oid=pg_catalog.to_regclass(jmeno) AND c.relkind IN ('r','p')
), f AS (
  SELECT podpis, p.oid, pg_catalog.md5(p.prosrc) AS otisk,
    pg_catalog.has_function_privilege(prava.anon,p.oid,'EXECUTE') AS anonym,
    pg_catalog.has_function_privilege(prava.prihlaseny,p.oid,'EXECUTE') AS prihlaseny,
    p.proname='save_partner' AND position('PARTNER_CLIENT_OUTDATED' in p.prosrc)>0 AS ochrana_stare_verze
  FROM rozhrani CROSS JOIN prava
  LEFT JOIN pg_catalog.pg_proc p ON p.oid=pg_catalog.to_regprocedure(podpis) AND p.prokind='f'
)
SELECT pg_catalog.json_build_object(
  'obe_role', anon IS NOT NULL AND prihlaseny IS NOT NULL,
  'registr_migraci', pg_catalog.to_regclass('supabase_migrations.schema_migrations') IS NOT NULL,
  'sloupec_dalsi_krok', EXISTS(SELECT 1 FROM pg_catalog.pg_attribute WHERE attrelid=pg_catalog.to_regclass('public.partner_prospects') AND attname='next_step' AND NOT attisdropped),
  'chybi_tabulky', ARRAY(SELECT jmeno FROM t WHERE oid IS NULL ORDER BY 1),
  'bez_rls', ARRAY(SELECT jmeno FROM t WHERE NOT rls ORDER BY 1),
  'anonym_tabulky', ARRAY(SELECT jmeno FROM t WHERE anonym ORDER BY 1),
  'primy_zapis', ARRAY(SELECT jmeno FROM t WHERE primy_zapis ORDER BY 1),
  'chybi_funkce', ARRAY(SELECT podpis FROM f WHERE oid IS NULL ORDER BY 1),
  'anonym_funkce', ARRAY(SELECT podpis FROM f WHERE anonym ORDER BY 1),
  'bez_spusteni_pro_prihlasene', ARRAY(SELECT podpis FROM f WHERE NOT f.prihlaseny ORDER BY 1),
  'ochrana_prirazeni_partneru', EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger tr
    WHERE tr.tgrelid=pg_catalog.to_regclass('public.partner_prospects')
      AND tr.tgname='partner_owner_change_permission'
      AND tr.tgfoid=pg_catalog.to_regprocedure('svdt_partners.require_partner_owner_change()')
      AND tr.tgenabled IN ('O','A') AND NOT tr.tgisinternal
  ),
  'ochrana_stare_verze', EXISTS(SELECT 1 FROM f WHERE ochrana_stare_verze),
  'otisky_pro_porovnani', (SELECT pg_catalog.json_object_agg(split_part(podpis,'(',1),otisk ORDER BY podpis) FROM f WHERE oid IS NOT NULL)
) AS kontrola_partneru
FROM prava;
