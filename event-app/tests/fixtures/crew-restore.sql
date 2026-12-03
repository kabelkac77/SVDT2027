-- Synthetic extension to the real PostgreSQL restore test. The common fixture
-- already creates the event, active 2027 edition, and first administrator.
do $$
declare
  event_id constant uuid := '00000000-0000-0000-0000-000000000100';
  active constant uuid := '00000000-0000-0000-0000-000000000101';
  archive constant uuid := '00000000-0000-0000-0000-000000000102';
  manager constant uuid := '00000000-0000-0000-0000-000000000001';
  other_manager constant uuid := '00000000-0000-0000-0000-000000000003';
  lead constant uuid := '00000000-0000-0000-0000-000000000004';
  volunteer constant uuid := '00000000-0000-0000-0000-000000000005';
  track constant uuid := '00000000-0000-0000-0000-000000000511';
  vip constant uuid := '00000000-0000-0000-0000-000000000512';
  person constant uuid := '00000000-0000-0000-0000-000000000711';
  roster constant uuid := '00000000-0000-0000-0000-000000000611';
  first_brigade constant uuid := '00000000-0000-0000-0000-000000000811';
  second_brigade constant uuid := '00000000-0000-0000-0000-000000000812';
  organization constant uuid := '00000000-0000-0000-0000-000000000721';
  prospect constant uuid := '00000000-0000-0000-0000-000000000722';
  shift_id uuid;
begin
  insert into auth.users values
    (other_manager, 'second-admin@example.invalid'),
    (lead, 'lead@example.invalid'),
    (volunteer, 'volunteer@example.invalid');
  insert into auth.identities values
    ('00000000-0000-0000-0000-000000000903', other_manager, 'synthetic');
  insert into public.editions(id,event_id,year,name,archived)
    values (archive,event_id,2026,'Synthetic archive',true);
  insert into public.edition_members values
    (active,other_manager,'Synthetic second admin','admin'),
    (archive,manager,'Synthetic admin','admin');
  insert into public.crew_members values
    (active,lead,'member',true,false,1),
    (active,volunteer,'member',true,false,1);
  insert into public.crew_categories(id,edition_id,name)
    values (track,active,'Synthetic track'),(vip,active,'Synthetic VIP');
  insert into public.crew_shift_leads values (active,track,lead);
  insert into public.crew_brigade_organizers values (active,track,lead);
  insert into public.people(id,name) values (person,'Synthetic volunteer');
  insert into public.crew_roster(id,edition_id,category_id,person_id,linked_user_id,kind,name)
    values (roster,active,track,person,volunteer,'person','Synthetic volunteer');
  insert into public.crew_compensation(roster_id,edition_id,agreed) values (roster,active,100000);
  insert into public.crew_brigades(id,edition_id,category_id,work_date) values
    (first_brigade,active,track,'2027-04-04'),
    (second_brigade,active,track,'2027-05-04');
  insert into public.crew_brigade_participants(edition_id,brigade_id,person_id,reply)
    values (active,second_brigade,person,'yes');
  insert into public.organizations(id,name) values (organization,'Synthetic partner');
  insert into public.partner_prospects(id,edition_id,organization_id,owner_id)
    values (prospect,active,organization,manager);
  insert into svdt_finance.budget_grants values
    (active,manager,'write'), (active,other_manager,'write');
  insert into svdt_finance.partner_grants values
    (active,manager,'all_partners','write'), (active,other_manager,'all_partners','write');

  perform set_config('request.jwt.claim.sub',manager::text,true);
  set local role authenticated;
  select (public.write_crew_staffing(active,'shift',
    jsonb_build_object('version',0,'category_id',track,'title','Synthetic Saturday',
      'day','saturday','required_count',1),'00000000-0000-0000-0000-000000000931')->>'id')::uuid
    into shift_id;
  perform set_config('request.jwt.claim.sub',lead::text,true);
  perform public.write_crew_staffing(active,'assignment',
    jsonb_build_object('version',0,'roster_id',roster,'shift_id',shift_id,'confirmed',true),
    '00000000-0000-0000-0000-000000000932');
  perform public.write_crew_brigade(active,first_brigade,'participant',
    jsonb_build_object('version',0,'schedule_version',1,'person_id',person,'attended',true,'hours_minor',425),
    '00000000-0000-0000-0000-000000000933');
  perform set_config('request.jwt.claim.sub',other_manager::text,true);
  perform public.save_partner_ledger(active,prospect,'00000000-0000-0000-0000-000000000934',
    '{"kind":"payment","posted_on":"2027-04-04","amount_minor":1200000}'::jsonb);
  perform public.save_budget_item(active,null,0,'00000000-0000-0000-0000-000000000935',
    '{"title":"Synthetic supplies","direction":"expense","planned_minor":50000,"confirmed_minor":0}'::jsonb);
end $$;
