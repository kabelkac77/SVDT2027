# Crew — souběhy formulářů a změny relace

2026-11-28, přímo Codex dle uživatele/22/AGENTS. Base523265291fba44f485a31f2331f547106801c3c5, větev codex/crew-form-session-races. [Strojová evidence](crew-session-verification.json).

## Reprodukovaná chyba

První14case browser běh měl12 úspěchů a2 selhání: CFS02/03 pro odměnu/kategorii. Doplněný stejný CFS15 pro správu členství také před opravou selhal. Dvě requestSubmit() události ve stejném browser kroku spustily async handler ještě před aktualizací React saving stavu. Parent writeLock správně odmítl druhý zápis, ale odmítnutý druhý callback v dítěti vracel falešné selhání a svým finally předčasně vypnul lokální saving, zatímco první požadavek běžel. **Před opravou nevznikl duplicitní serverový zápis v testu**; problém byl v řízení stavu a chybové zprávě formuláře.

Oprava je12 přidaných řádků v crew-forms.tsx: každá ze3 async forem (category/compensation/member) má vlastní submitting useRef. Disabled nebo opakovaná událost se ignoruje před změnou stavu. Lokální validace proběhne před převzetím zámku, takže chyba nenechá formulář trvale zamknutý. Zámek se převezme synchronně před onSave a uvolní jen ve vlastním finally. Roster ponechává existující parent ochranu a žádný vlastní falešný async stav nepřidává.

Parent workspace, account key/generation, model/payload, práva, backend, SQL i všech8 migrací jsou beze změny. Žádná nová obchodní pravidla, formát peněz, automatické platby nebo produkční přístupy. Stejná změna kryje i disabled formulář bez čekání na překreslení. Původní zdrojové formátování je zachované, nejde o plošný přepis komponenty.

## Hraniční scénáře a hranice důkazu

Zkoušky používají skutečný browser/React a existující syntetický Auth/HTTP model63 s verzemi/cache. requestSubmit spouští nativní validaci a submit událost, nikoli přímé volání privátní funkce. Testy explicitně čekají na zahájení zadrženého requestu, u pozdních výsledků i na doručení/paint; nevydávají předčasnou absenci za úspěch.

Dvě okna sdílejí jednu fiktivní session; změna identity používá nový syntetický Auth callback a skutečný BroadcastChannel knihovny. Nový callback stejného userId s odlišným JWT nezaručuje skutečný protokol expirace/token refresh. Modelovaný HTTP commit není PostgreSQL transakce/revokace a SDK tokeny nejsou živé JWT/RLS přístupy. CFS15 vrací pouze explicitně modelovaný receipt členství; nemodeluje databázové přidání/pozvání účtu a nevydává skutečný grant. Ověřuje klientské jediné odeslání a konzervativní role=member/can_finance=false payload.

CFS09 ověřuje nejen skrytí starého obsahu, ale i stále uzamčený nový pending zápis. CFS10 chrání nový draft proti starému denial. CFS11 po logout kontroluje nulová nová crew čtení/notice. CFS08 odlišuje potvrzený zápis od následně ztraceného čtení; CFS13 ztrátu pouze finančního grantu od ztráty celé crew. RLS/serverovou autoritu tím nenahrazuje žádný zelený mock.

## Scénáře

| ID | Ověření |
| --- | --- |
| CFS01 | Dva requestSubmit ve stejném browser kroku pro roster: jeden HTTP požadavek, bez falešné chyby a s aktivním parent zámkem. |
| CFS02 | Totéž pro odměnu; pending nehlásí selhání druhého handleru ani předčasně nepřestává ukládat. |
| CFS03 | Totéž pro kategorii; lokální zámek před React renderem odmítne druhé odeslání. |
| CFS04 | Dirty roster vypne odměnu, dirty odměna vypne roster; odmítnuté zahození zachová částku, potvrzené zahození ji neuloží. |
| CFS05 | Dirty kategorii nelze potichu nahradit novým člověkem; potvrzené zahození otevře čistý nový řádek. |
| CFS06 | Po modelovaném commit se transport skutečně přeruší; retry zachová přesné částky/barter/body/requestId a jediný commit fixture. |
| CFS07 | Dva odměnové editory téže syntetické session: konflikt zachová draft a explicitní obnovení přečte novou verzi/částky. |
| CFS08 | Potvrzená odměna a následná ztráta crew přístupu odstraní kontakty/odměnu i celý detail. |
| CFS09 | Pozdní receipt původního účtu neodemkne novému účtu vlastní rozpracovaný zápis; oba mají nezávislé zámky. |
| CFS10 | Pozdní403 původního finančního editoru nevymaže nový draft jiné identity ani neodhalí staré finance/chybu. |
| CFS11 | Externí logout odstraní pending finanční editor; pozdní úspěch nevyvolá nový crew read nebo notice. |
| CFS12 | Nový syntetický Auth callback stejného userId zachová pending odměnu; není to skutečný token refresh/expirace. |
| CFS13 | Po potvrzeném zápisu ztráta finančního grantu skryje finance bez dalšího compensation read, roster zůstane čitelný. |
| CFS14 | Neplatná částka ponechá dirty zámek/guard bez zápisu; její platná oprava následně uloží a uvolní roster. |
| CFS15 | Dvojí odeslání členství nevytváří falešnou chybu nebo širší roli; jen modelovaný receipt, žádný skutečný účet/grant. |

## Provedené kontroly

Finálních15 CFS a dosavadních75 CRB/OPB/OPC/OPK/HUI prošlo, celkem90 browser scénářů.299 app/DB testů prošlo, nové unit testy nepřibyly; reálný React souběh ověřují browser regrese. Typecheck, produkční build a kontrola nových test/config souborů prošly.12 přidaných runtime řádků, všech8 migračních SHA zachováno. Python313/izolovaný PG/export/RX01/obnova58/55 je předchozí baseline, ne nový běh.

```sh
cd event-app
npm run typecheck
npm test
npx playwright test -c playwright.crew-session.config.ts
npx playwright test -c playwright.crew-roster.config.ts
npx playwright test -c playwright.operations.config.ts
npx playwright test -c playwright.operations-recovery.config.ts
npx playwright test -c playwright.operations-accessibility.config.ts
npx playwright test -c playwright.crew-history.config.ts
npm run build
```

Nový config dědí bezpečné crew/operations nastavení: localhost4329, fiktivní Auth/REST, WhatsApp vypnutý, Chrome lokálně/Chromium v CI, žádné trace/video/screenshoty. Sady spouštět postupně kvůli společné .next. CI má nový samostatný CFS krok po CRB. Žádný personální soubor, SQLite, soukromý export/příloha, skutečný token nebo provozní služba se nečte.

## Odložené a další práce

[31](31-AKTIVACE-A-RUCNI-KONTROLY.md)/[45](45-PREDPROVOZNI-PROTOKOL.md): potvrzené HTTPS prostředí a skutečně oddělené účty, JWT/RLS, reálná expirace/token refresh a odebrání role/financí během serverové transakce, nejasná síťová odpověď a opakování; Safari/iPhone/VoiceOver/klávesnice a srozumitelnost zámků/chyb. Finanční scope včetně Vlasty a ostatní produktové41/42 jsou nadále k potvrzení. Živé G04/G06/G07 zůstávají NEPROVEDENO.

Další neblokovaná práce: syntetický browser správy členství/oprávnění crew a bezpečné odmítnutí změny posledního/zděděného správce. Konkrétní přístupy/TLS/Storage/provider/aplikovaná8. migrace, úplná vzdálená záloha/klíč/obnova a aktivace nadále na později bez dotazů.4 temporaries54 se nečtou/nemažou; žádný skutečný import, DDL, grant, deploy, merge nebo Claude.
