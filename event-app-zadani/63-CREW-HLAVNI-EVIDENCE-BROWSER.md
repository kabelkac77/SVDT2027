# Crew — hlavní evidence v prohlížeči

2026-11-28, přímo Codex dle uživatele/22/AGENTS. Rozsah28f hlavní sdílené evidence a oprava ztráty přístupu. Base49308a45903b387c7cdbe4b2a317772f18ccd676, větev codex/crew-roster-browser. [Strojová evidence](crew-roster-browser-verification.json).

## Co se ověřilo a opravilo

Nová18case CRB sada ovládá skutečné /crew nad fiktivním Auth/HTTP modelem. Pokrývá kategorie a sbalování, barevné pruhy/statusy/cíle, přesné PÁ/SO a inline detail, běžné i finanční úpravy, archiv/člena, konflikty/retry,390px a více než500 řádků. Nová fixture používá existující syntetický Auth bootstrap, pak vlastní kategorie/roster/odměny a modelovanou kontrolu verzí/cache. Skutečné personální soubory, SQLite nebo provozní službu nečte. Úspěch fixture není DB/JWT/RLS autorita.

První16case běh skončil11 úspěchy a5 selháními. **Reálný nedostatek byl CRB15:** crew_write odpověděl prostým HTTP403 bez code/CREW_ACCESS_DENIED. Adapter ztratil HTTP status, workspace nerozpoznal odmítnutí a ponechal detail s kontaktem i draft. Oprava normalizuje HTTP401/403 nebo SQL42501 na CREW_ACCESS_DENIED pro seznam ročníků, role, finance, všechny stránky crew tabulek, adresář a zápis. Stávající clearProtected pak vyčistí snímek/rozepsání; nový workspace/role nebo fallback se nezavádí.

Přesné serverové ochrany CREW_EDITION_ARCHIVED, CREW_LAST_ADMIN, CREW_INHERITED_ADMIN nadále vracejí své srozumitelné konstantní zprávy, **pouze při zápisu**. Read403 a jakékoli401 zneplatní přístup i při textu podobném doménové ochraně. Jiné chyby400/konflikty/výpadky stále dovolují původní retry a raw podrobnosti se nezobrazují.4 nové skutečné HTTP adapter regrese ověřují40 kombinací10 hranic ×2 statusů ×2 těl, SQL42501, běžnou chybu a bezpečné zápisové výjimky/read403/401. Historický typed read adapter59 zůstává beze změny.

Zbývající4 původní selhání byla v testech: dvě kontroly měly ve společné fixture person_id, ale chyběl výslovný druh person, takže správně vyšla neurčená skupina; jeden selector chybně zahrnul frameworkový route announcer a jeden čekal kratší dobu než automatické GET retry služby. Opravené fixture/selektory/čekání, žádná změna produkčního výpočtu pokrytí nebo oslabené očekávání. Dva další scénáře doplnily CRUD kategorií a501 řádků. Finálních18 prošlo.

## Důležité zachované chování

PÁ/SO jsou doslovné texty včetně domluvené poznámky; prázdno je explicitní smazání. Nový záznam je prázdný a nepřebírá2026; potvrzený termín účasti je samostatný. Při neuloženém přesunu se záznam nevypaří z původní kategorie, až úspěšné uložení jej přemístí a otevře nový detail. Kontakty zůstávají mimo hlavní řádek, nové stránky/modaly se nevytvářejí.

Počty řádků/stavů a unikátní potvrzené osoby jsou různé veličiny. Test501 řádků záměrně opakuje jediný person_id: souhrn ukáže501 řádků, cíl2 lidí stále chybí1. U nevyřešené potvrzené skupiny je počet k ověření. Hledání/filtry nesmí přepočítat týmový cíl jen podle filtrovaného výřezu. Člen vidí Moje přiřazení a vlastní readonly výřez, nikoli vymyšlený deficit celého týmu.

Odměna má vlastní formulář a zápis compensation; NULL/0 a haléře/barter/merch se zachovávají a nezapisují znovu PÁ/SO. Bez samostatného finančního práva se finanční tabulka vůbec nečte a její údaje nejsou v DOM. Žádná nová práva, model, SQL/migrace, implicitní účty, import nebo produktová pravidla. Dvě okna v konfliktovém testu sdílejí jednu fiktivní session, nejsou to Vojta a Vlasta na skutečných účtech.

## Scénáře

| ID | Ověření |
| --- | --- |
| CRB01 | Výchozí sbalené kategorie, samostatné počty stavů, barevné pruhy a cíle bez odvozeného počtu lidí ve skupině. |
| CRB02 | Space/Enter rozbalí a sbalí kategorie nezávisle; lidé nesou pruh své kategorie. |
| CRB03 | Kliknutí do buňky PÁ otevře následující tr/td colspan8; kontakty jsou v detailu, nikoli hlavním řádku/nové stránce. |
| CRB04 | Doslovné PÁ/SO uložit/reload, výslovně prázdná SO zůstává prázdná, původní2026 beze změny. |
| CRB05 | Potvrzený stav vyžaduje samostatný termín; samotné PÁ/SO jej nedoplňuje. |
| CRB06 | Neuložený přesun kategorie zůstane ukotvený pod původním řádkem; po uložení stejný záznam/detail přejde do nové barvy. |
| CRB07 | Nový řádek má prázdné PÁ/SO, uloží se jednou se svojí novou identitou. |
| CRB08 | Dirty guard chrání sbalení vlastní kategorie, filtr, ročník, jiný řádek i logout; jinou kategorii lze otevřít bez zahození draftu. |
| CRB09 | Hledání bez diakritiky, stav/archiv a filtrované počty; týmový cíl se nepočítá jen z vyhledaného výřezu. |
| CRB10 | Koordinátor bez finančního grantu nemá odměny v DOM ani HTTP požadavek na kompenzace. |
| CRB11 | Samostatné uložení odměny/barteru/merche zachová NULL/0/haléře a nezapisuje PÁ/SO rosteru. |
| CRB12 | Archiv2026 readonly a odlišný od2027; člen vidí vlastní přiřazení bez týmových deficitů a bez editace. |
| CRB13 | Dva editory téže syntetické session:409 zachová draft, výslovné obnovení přečte novější řádek. |
| CRB14 | Potvrzený zápis a výpadek refresh zachová draft; opakování stejného payloadu/requestId má jediný modelovaný commit. |
| CRB15 | Prostý HTTP403 bez PostgREST code vyčistí soukromý detail, celý snímek i draft, raw detail nezobrazí. |
| CRB16 | 390px: viditelné PÁ/SO popisky, denní hodnoty a inline formulář bez vodorovného přesahu. |
| CRB17 | Úprava/název/barva kategorie a založení nové; neznámý cíl NULL se nezamění za výslovnou0. |
| CRB18 | 501 řádků přes stránky0/500, vždy správný ročník; opakované person_id se nepočítá jako501 unikátních lidí. |

## Skutečně provedené kontroly

18 CRB01–18 a dosavadních57 OPB/OPC/OPK/HUI prošlo, celkem75 browser scénářů.299 app/DB včetně4 nových adapter regresí prošlo. Poslední upřesnění hranice read/write navíc cíleně ověřené4 HTTP testy a CRB15. Typecheck, produkční build a formát prošly, všech8 migračních SHA zachováno. Python313 a izolovaný PG/export/RX01/obnova58/55 jsou dřívější baseline, ne nový běh.8 migrací se nemění.

```sh
cd event-app
npm run typecheck
npm test
npx playwright test -c playwright.crew-roster.config.ts
npx playwright test -c playwright.operations.config.ts
npx playwright test -c playwright.operations-recovery.config.ts
npx playwright test -c playwright.operations-accessibility.config.ts
npx playwright test -c playwright.crew-history.config.ts
npm run build
```

Config sdílí bezpečný localhost4329, fiktivní Supabase Auth/REST, WhatsApp vypnutý a Chrome lokálně/Chromium v CI; žádné trace/video/screenshoty. CI má nový samostatný crew krok po OPK. Kvůli společné .next cestě browser sady spouštět postupně. HTTP fixture simuluje verzi/idempotenci pouze pro roster/category/compensation, nenahrazuje SQL transakce/ACL/živý audit.

## Na později a další backlog

[31](31-AKTIVACE-A-RUCNI-KONTROLY.md)/[45](45-PREDPROVOZNI-PROTOKOL.md): skutečně oddělené účty, HTTPS/JWT/RLS/OAuth, povolené i zakázané finanční/crew případy a revokace, živé verze/retry a readonly2026; společně projít kategorie/počty/skupiny, PÁ/SO/termíny, detaily a odměny/barter/merch. Safari/iPhone/VoiceOver, zoom a externí klávesnice stále otevřené. Fiktivní75 browser scénářů neodškrtává G04/G07 nebo UX schválení. Vlastův finanční rozsah,41/42 a dlouho otevřené obrazovky se nepovažují za vyřešené mlčením.

Další neblokovaná práce: browser hraniční souběhy crew formulářů/odměn a změna relace během ukládání, včetně uzamčení jiné části a pozdních výsledků. Konkrétní přístupy/TLS/Storage/provider/aplikovaná8. migrace, úplná vzdálená záloha/klíč/obnova a aktivace nadále později bez dotazů.4 temporaries54 zachované bez čtení/mazání; bez skutečného importu, DDL, grantů, deploy, merge nebo Claude.
