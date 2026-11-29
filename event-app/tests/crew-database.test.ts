import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
const actor={admin:'00000000-0000-0000-0000-000000000001',coord:'00000000-0000-0000-0000-000000000002',member:'00000000-0000-0000-0000-000000000003',outsider:'00000000-0000-0000-0000-000000000004',partner:'00000000-0000-0000-0000-000000000005',finance:'00000000-0000-0000-0000-000000000006'};
const e1='20000000-0000-0000-0000-000000000001',e2='20000000-0000-0000-0000-000000000002',e3='20000000-0000-0000-0000-000000000003';
async function setup(){
 const db=new PGlite();
 await db.exec(`create schema auth;create table auth.users(id uuid primary key,email text);create role anon nologin;create role authenticated nologin;grant usage on schema public,auth to authenticated;create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;`);
 for(const filename of ['202609280001_partners.sql','202609290001_partner_history.sql','202611020001_crew.sql'])await db.exec(await readFile(new URL('../supabase/migrations/'+filename,import.meta.url),'utf8'));
 for(const [name,id] of Object.entries(actor))await db.query('insert into auth.users values($1,$2)',[id,name+'@example.invalid']);
 await db.exec(`insert into events(id,name) values('10000000-0000-0000-0000-000000000001','Synthetic event');insert into editions(id,event_id,year,name) values('${e1}','10000000-0000-0000-0000-000000000001',2027,'Synthetic 2027'),('${e2}','10000000-0000-0000-0000-000000000001',2028,'Synthetic 2028'),('${e3}','10000000-0000-0000-0000-000000000001',2029,'Synthetic no inherited admin');insert into edition_members values('${e1}','${actor.admin}','Admin','admin'),('${e2}','${actor.admin}','Admin','admin'),('${e1}','${actor.partner}','Partner viewer','viewer');insert into crew_members values('${e1}','${actor.coord}','coordinator',true,false,1),('${e1}','${actor.member}','member',true,false,1),('${e1}','${actor.finance}','coordinator',true,true,1),('${e3}','${actor.admin}','admin',true,false,1);`);
 return db;
}
async function as(db:PGlite,id:string){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);await db.exec('set role authenticated');}
async function write(db:PGlite,kind:string,p:object,edition=e1,req=randomUUID()){return (await db.query<any>('select crew_write($1,$2,$3::jsonb,$4) result',[edition,kind,JSON.stringify(p),req])).rows[0].result;}
const category=(extra={})=>({version:0,name:'Synthetic registration',color:'cat-0',required_count:null,required_term:'',...extra});
const roster=(cat:string,extra={})=>({version:0,category_id:cat,kind:'person',name:'Fiktivní crew',position:'Registrace',owner_label:'QA',email:'qa@example.invalid',phone:'00123',status:'confirmed',term:'Synthetic slot',friday:'08:00–16:00',saturday:'07:00–18:00',notes:'',archived:false,...extra});
async function seed(db:PGlite){await as(db,actor.admin);const cat=await write(db,'category',category());const row=await write(db,'roster',roster(cat.id,{linked_user_id:actor.member}));return {cat,row};}
async function count(db:PGlite,table:string){return (await db.query<any>('select count(*)::int n from '+table)).rows[0].n;}

test('crew-only member sees own assignment and no partners, compensation or private audit',async()=>{const db=await setup();try{const {cat,row}=await seed(db);await write(db,'roster',roster(cat.id,{name:'Other synthetic person'}));await write(db,'compensation',{id:row.id,version:0,estimate:null,agreed:123450,total:null,paid:0,barter:'Synthetic barter',merch:'T-shirt'});await as(db,actor.member);assert.equal(await count(db,'crew_roster'),1);assert.equal(await count(db,'crew_categories'),1);for(const table of ['crew_compensation','crew_audit','partner_prospects','people','edition_members','audit_log'])assert.equal(await count(db,table),0,table);assert.equal(await count(db,'editions'),1);await assert.rejects(()=>write(db,'roster',roster(cat.id)),/CREW_ACCESS_DENIED/);await assert.rejects(()=>db.exec("insert into crew_categories(edition_id,name) values('"+e1+"','Forbidden')"),/permission denied/);}finally{await db.close();}});

test('coordinator edits operational roster but cannot read or mutate compensation or grant membership',async()=>{const db=await setup();try{const {cat,row}=await seed(db);await write(db,'compensation',{id:row.id,version:0,agreed:100,paid:null,total:null,estimate:null,barter:'',merch:''});await as(db,actor.coord);assert.equal(await count(db,'crew_roster'),1);assert.equal(await count(db,'crew_compensation'),0);assert.equal(await count(db,'crew_audit'),0);await write(db,'roster',{...roster(cat.id),id:row.id,version:row.version,person_id:row.person_id,name:'Changed operation'});await assert.rejects(()=>write(db,'compensation',{id:row.id,version:1,agreed:0}),/CREW_ACCESS_DENIED/);await assert.rejects(()=>write(db,'member',{email:'outsider@example.invalid',role:'admin',version:0}),/CREW_ACCESS_DENIED/);await assert.rejects(()=>write(db,'roster',roster(cat.id,{role:'admin'})),/CREW_INVALID_INPUT/);}finally{await db.close();}});

test('financial grant is independent; unknown and known zero remain distinct',async()=>{const db=await setup();try{const {row}=await seed(db);await as(db,actor.finance);const fee=await write(db,'compensation',{id:row.id,version:0,estimate:null,agreed:0,total:null,paid:0,barter:'Merch separate',merch:'T-shirt'});assert.equal(fee.agreed,0);assert.equal(fee.estimate,null);assert.equal(await count(db,'crew_compensation'),1);assert.equal(await count(db,'crew_audit'),0);await assert.rejects(()=>write(db,'compensation',{id:row.id,version:fee.version,agreed:'100'}),/CREW_INVALID_INPUT/);}finally{await db.close();}});

test('partner viewer, outsider and anonymous have no crew access or direct writes',async()=>{const db=await setup();try{await seed(db);for(const id of [actor.partner,actor.outsider]){await as(db,id);for(const table of ['crew_roster','crew_compensation','crew_audit','crew_categories'])assert.equal(await count(db,table),0);await assert.rejects(()=>write(db,'category',category()),/CREW_ACCESS_DENIED/);await assert.rejects(()=>db.exec("update crew_roster set name='Forbidden'"),/permission denied/);}await db.exec('reset role;set role anon');await assert.rejects(()=>db.query('select crew_write($1,$2,$3::jsonb,$4)',[e1,'category','{}',randomUUID()]),/permission denied/);await assert.rejects(()=>db.exec('select * from crew_roster'),/permission denied/);}finally{await db.close();}});

test('edition boundaries and frozen editions prevent writes without changing global people',async()=>{const db=await setup();try{const {cat,row}=await seed(db);const other=await write(db,'category',category({name:'Other edition'}),e2);await assert.rejects(()=>write(db,'roster',roster(other.id)),/CREW_CATEGORY_INVALID/);await assert.rejects(()=>write(db,'category',{...category(),id:cat.id,version:1},e2),/CREW_ACCESS_DENIED/);const before=await count(db,'people');await assert.rejects(()=>write(db,'roster',roster(cat.id,{term:''})),/CREW_INVALID_INPUT/);assert.equal(await count(db,'people'),before);await db.exec("reset role;update editions set archived=true where id='"+e1+"'");await as(db,actor.admin);await assert.rejects(()=>write(db,'roster',{...roster(cat.id),id:row.id,version:1,person_id:row.person_id}),/CREW_EDITION_ARCHIVED/);assert.equal(await count(db,'crew_roster'),1);}finally{await db.close();}});

test('optimistic versions, retries and authenticated audit remain transactional',async()=>{const db=await setup();try{const {cat,row}=await seed(db);await as(db,actor.coord);const req=randomUUID(),payload={...roster(cat.id),id:row.id,version:1,person_id:row.person_id,friday:'09:00–17:00'};const first=await write(db,'roster',payload,e1,req);assert.deepEqual(await write(db,'roster',payload,e1,req),first);await assert.rejects(()=>write(db,'roster',{...payload,friday:'Different'},e1,req),/CREW_REQUEST_REUSED/);await assert.rejects(()=>write(db,'roster',payload),/CREW_VERSION_CONFLICT/);await as(db,actor.admin);const audit=(await db.query<any>("select * from crew_audit where kind='roster' order by created_at desc")).rows;assert.equal(audit[0].actor_id,actor.coord);assert.equal(audit.length,2);assert.equal((await db.query<any>('select friday from crew_roster')).rows[0].friday,'09:00–17:00');assert.equal(await count(db,'audit_log'),0);}finally{await db.close();}});

test('revoked membership cannot replay cached writes or read previous own records',async()=>{const db=await setup();try{const {cat}=await seed(db);await as(db,actor.coord);const req=randomUUID(),payload=roster(cat.id,{kind:'unresolved',name:'Unresolved source'});await write(db,'roster',payload,e1,req);await as(db,actor.admin);await write(db,'member',{user_id:actor.coord,version:1,role:'coordinator',enabled:false,can_finance:false});await as(db,actor.coord);assert.equal(await count(db,'crew_roster'),0);await assert.rejects(()=>write(db,'roster',payload,e1,req),/CREW_ACCESS_DENIED/);}finally{await db.close();}});

test('membership resolves an existing exact email, prevents last-admin removal and preserves inherited admin',async()=>{const db=await setup();try{await as(db,actor.admin);const member=await write(db,'member',{email:'outsider@example.invalid',role:'member',enabled:true,can_finance:false,version:0});assert.equal(member.user_id,actor.outsider);await assert.rejects(()=>write(db,'member',{email:'missing@example.invalid',role:'member',version:0}),/CREW_ACCOUNT_NOT_FOUND/);await assert.rejects(()=>write(db,'member',{user_id:actor.admin,role:'member',enabled:false,version:0}),/CREW_INHERITED_ADMIN/);await assert.rejects(()=>write(db,'member',{user_id:actor.admin,role:'coordinator',enabled:true,version:1},e3),/CREW_LAST_ADMIN/);await assert.rejects(()=>write(db,'member',{user_id:actor.member,role:'member',enabled:true,can_finance:true,version:1}),/CREW_INVALID_INPUT/);}finally{await db.close();}});

test('only admins can expose account emails or change which account receives a roster row',async()=>{const db=await setup();try{const {cat,row}=await seed(db);const directory=await db.query<any>('select * from crew_member_directory($1)',[e1]);assert.ok(directory.rows.some(r=>r.email==='member@example.invalid'));await as(db,actor.coord);await assert.rejects(()=>db.query('select * from crew_member_directory($1)',[e1]),/CREW_ACCESS_DENIED/);await assert.rejects(()=>write(db,'roster',{...roster(cat.id),id:row.id,version:1,person_id:row.person_id,linked_user_id:actor.coord}),/CREW_ACCESS_DENIED/);}finally{await db.close();}});
test('archive freezes business data while administrators can still revoke historical access',async()=>{const db=await setup();try{const {row}=await seed(db);await db.exec("reset role;update editions set archived=true where id='"+e1+"'");await as(db,actor.admin);await write(db,'member',{user_id:actor.coord,version:1,role:'coordinator',enabled:false,can_finance:false});await assert.rejects(()=>write(db,'compensation',{id:row.id,version:0,agreed:1}),/CREW_EDITION_ARCHIVED/);assert.equal((await db.query<any>('select version from crew_roster where id=$1',[row.id])).rows[0].version,1);await as(db,actor.coord);assert.equal(await count(db,'crew_roster'),0);}finally{await db.close();}});
test('revoking only finance keeps coordination but denies old cached compensation responses',async()=>{const db=await setup();try{const {row}=await seed(db);await as(db,actor.finance);const request=randomUUID(),payload={id:row.id,version:0,estimate:null,agreed:123400,total:null,paid:0,barter:'Synthetic',merch:''};await write(db,'compensation',payload,e1,request);await as(db,actor.admin);await write(db,'member',{user_id:actor.finance,version:1,role:'coordinator',enabled:true,can_finance:false});await as(db,actor.finance);assert.equal(await count(db,'crew_roster'),1);assert.equal(await count(db,'crew_compensation'),0);await assert.rejects(()=>write(db,'compensation',payload,e1,request),/CREW_ACCESS_DENIED/);await assert.rejects(()=>count(db,'crew_requests'),/permission denied/);}finally{await db.close();}});
test('ambiguous authentication email never grants a randomly selected account',async()=>{const db=await setup();try{await db.query('insert into auth.users values($1,$2)',['00000000-0000-0000-0000-000000000007','outsider@example.invalid']);await as(db,actor.admin);const before=await count(db,'crew_members');await assert.rejects(()=>write(db,'member',{email:'outsider@example.invalid',version:0,role:'member',enabled:true,can_finance:false}),/CREW_ACCOUNT_AMBIGUOUS/);assert.equal(await count(db,'crew_members'),before);}finally{await db.close();}});

test('last admin disable and demotion ignore disabled and other-edition successors',async()=>{
 const db=await setup();try{
  await db.exec(`insert into crew_members values('${e3}','${actor.coord}','admin',false,false,1),('${e2}','${actor.outsider}','admin',true,false,1)`);
  await as(db,actor.admin);
  const audit=await count(db,'crew_audit');
  for(const patch of [{role:'admin',enabled:false},{role:'member',enabled:true},{role:'coordinator',enabled:false}]){
   await assert.rejects(()=>write(db,'member',{user_id:actor.admin,version:1,can_finance:false,...patch},e3),/CREW_LAST_ADMIN/);
   assert.equal((await db.query<any>('select version from crew_members where edition_id=$1 and user_id=$2',[e3,actor.admin])).rows[0].version,1);
  }
  assert.equal(await count(db,'crew_audit'),audit);
  await db.exec(`reset role;update crew_members set enabled=true where edition_id='${e3}' and user_id='${actor.coord}'`);
  await as(db,actor.admin);
  const changed=await write(db,'member',{user_id:actor.admin,version:1,role:'coordinator',enabled:true,can_finance:false},e3);
  assert.equal(changed.version,2);
  assert.equal((await db.query<any>('select crew_role($1) role',[e3])).rows[0].role,'coordinator');
  await assert.rejects(()=>write(db,'member',{user_id:actor.coord,version:1,role:'member',enabled:true,can_finance:false},e3),/CREW_ACCESS_DENIED/);
 }finally{await db.close();}
});

test('inherited admin rejects disable and downgrade without audit or cached receipt, with and without explicit row',async()=>{
 const db=await setup();try{
  await as(db,actor.admin);
  for(const version of [0,1]){
   if(version===1) await write(db,'member',{user_id:actor.admin,version:0,role:'admin',enabled:true,can_finance:false});
   const audit=await count(db,'crew_audit');
   await db.exec('reset role');
   const before=(await db.query<any>('select count(*)::int n from crew_requests')).rows[0].n;
   await as(db,actor.admin);
   for(const patch of [{role:'member',enabled:true},{role:'admin',enabled:false},{role:'coordinator',enabled:false}])
    await assert.rejects(()=>write(db,'member',{email:'ADMIN@example.invalid',version,can_finance:false,...patch}),/CREW_INHERITED_ADMIN/);
   assert.equal(await count(db,'crew_audit'),audit);
   assert.deepEqual((await db.query<any>('select crew_role($1) role,crew_finance($1) finance',[e1])).rows[0],{role:'admin',finance:true});
   await db.exec('reset role');
   assert.equal((await db.query<any>('select count(*)::int n from crew_requests')).rows[0].n,before);
   await as(db,actor.admin);
  }
 }finally{await db.close();}
});

test('inherited successor permits explicit self revocation; finance coordinator still cannot manage membership',async()=>{
 const db=await setup();try{
  await as(db,actor.admin);
  const explicit=await write(db,'member',{user_id:actor.outsider,version:0,role:'admin',enabled:true,can_finance:false});
  await as(db,actor.outsider);
  await write(db,'member',{user_id:actor.outsider,version:explicit.version,role:'member',enabled:false,can_finance:false});
  assert.equal((await db.query<any>('select crew_role($1) role',[e1])).rows[0].role,null);
  await as(db,actor.finance);
  await assert.rejects(()=>db.query('select * from crew_member_directory($1)',[e1]),/CREW_ACCESS_DENIED/);
  await assert.rejects(()=>write(db,'member',{user_id:actor.member,version:1,role:'admin',enabled:true,can_finance:false}),/CREW_ACCESS_DENIED/);
 }finally{await db.close();}
});
