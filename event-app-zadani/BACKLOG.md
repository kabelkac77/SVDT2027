# MASTER BACKLOG

## 6. prosince 2026 · Nejprve dokončit Partnery

- [x] Připravit ve vývoji [adresář, výběr do ročníku, kategorie a historii](86-ADRESAR-A-HISTORIE.md). Zachovat souběžnou práci na registracích a původní místní dokumenty.
- [x] Po schválení aktualizovat sdílenou databázi a nasadit adresář na testovací web. Ověřit obnovu včetně nových tabulek, vzdálené kopie a postup návratu webu. [Záznam vydání](86-ADRESAR-A-HISTORIE.md#vydání-6-prosince-2026).
- [ ] Projít adresář na telefonu po skutečném přihlášení. Před založením dalšího společného ročníku ověřit návaznost registrací a děděné role.
- [x] Připravit a ověřit [místní porovnání původní a doplněné kopie Excelu](86-ADRESAR-A-HISTORIE.md#porovnání-dvou-verzí-excelu). Zadání [#111](https://github.com/kabelkac77/SVDT2027/issues/111).
- [ ] Po dodání podkladů soukromě porovnat rok 2026 a následně starší roky. Předložit neshody, duplicity a neověřené částky. Připravit oddělený náhled případné opravy stavů roku 2027. Do té doby je zachovat.
- [ ] Po dokončení Partnerů navázat adresářem Crew podle dokumentu 86. Bez automatického importu lidí a přístupů.

Následující zápisy popisují dřívější pořadí práce.

## Aktuální priorita · pouze Partneři

- [x] Implementovat a místně ověřit [Partnery v9 včetně ročníkového Plnění](84-PARTNERI-V9.md).
- [x] Místně vyzkoušet [samostatné sestavení Partnerů a návrat webových souborů](85-PARTNERI-VYDANI.md).
- [ ] Ověřit cílovou databázi a přístupy, obnovu zálohy, kompatibilní návrat po nových zápisech a fyzický telefon. Předložit konkrétní rozsah ke schválení. Další moduly zatím počkají.

## Po kontrole ze 4. prosince 2026

- [x] [Moje služba na telefonu](83-MOJE-SLUZBA-NA-TELEFONU.md) a společné obnovení ve vývojové větvi.
- [ ] Ověřit chování faktury při souběhu ruční a automatické obnovy. Další prioritou je dokončení nejisté platby po úplném obnovení stránky bez dvojího příjmu.
- [ ] Sjednotit navigaci a výběr ročníku, kontrolovat statické vydání před nahráním a pokračovat ve financích a správě přístupů.
- [ ] Pro živou Crew samostatně doložit katalog, zálohu, obnovu a schválený rozsah aktivace.

## První vydání pro organizaci a ekonomiku ročníku

- [x] [Obnova přihlášení při chybě času a vypršení relace](81-OBNOVA-PRIHLASENI.md) ve vývojové větvi se syntetickou přejímkou.
- [ ] Ověření příčiny na používané instanci a provozní přejímka obnovy přihlášení.
- [x] Implementace a izolované ověření [stavů Partnerů, výchozího filtru a mobilního seznamu](75-PREDANI-SOL-6-2.md).
- [x] Nezávislé review stavů a mobilního seznamu na `b84da91`. Přejímka na schváleném cíli čeká.
- [x] Izolované ověření [partnerských plateb, barteru a Rozpočtu](76-PARTNERSKE-PLATBY-A-BARTR.md).
- [x] Uzavřené připomínky k partnerským příjmům v PR #84 na `c880b90`.
- [ ] Provozní přejímka partnerských příjmů po schválení databáze, migrace, práv a ověření obnovy.
- [x] První ruční tabulka [samostatných rozpočtových položek](77-RUCNI-ROZPOCTOVE-POLOZKY.md).
- [x] Uzavřené připomínky k samostatným rozpočtovým položkám v PR #85 na `0a09bdb`.
- [ ] Provozní přejímka samostatných rozpočtových položek.

- [x] [Rychlé úpravy Partnerů, další krok, barevné stavy, poznámky a režimy](80-PREHLEDY-A-RYCHLE-UPRAVY.md) ve vývojové větvi.
- [x] Nezávislé funkční review úprav rozhraní v PR #88 na `9e8a0d5`. Sdílené vydání čeká.
- [x] [Příprava aktivace Crew](82-PREJIMKA-A-AKTIVACE-CREW.md) zahrnuje diagnostiku API, rozšířený katalogový dotaz, obnovu fiktivních dat a kontrolu souběhu schématu registrací.
- [ ] Provozní katalog podle potvrzené identity cíle, ověřená obnova skutečné zálohy a schválené vydání s právy obou správců.
- [ ] Správa pozvánek a omezených pověření napříč moduly a ročníky. Samostatně připravit náhled převodu skutečných Brigád 2026.
- [x] Personál v kategoriích s konkrétní směnou, počtem potřebných míst, samostatným potvrzením a vlastní mobilní službou. [Průchod a hranice přejímky](78-PERSONAL-SMENY-A-OBSAZENI.md).
- [x] Uzavřené připomínky ke směnám a obsazení v PR #86 na `fff20e2`.
- [ ] Provozní přejímka směn a obsazení. Správa pověření a oprávnění k odměnám podle oblasti mají vlastní návaznost.
- [x] [Brigády během roku](79-BRIGADY-BEHEM-ROKU.md) s termíny, odpověďmi a skutečnými hodinami nad společným adresářem osob.
- [ ] Nezávislé review a provozní přejímka Brigád.
- [ ] Ruční Rozpočet celého ročníku pro Vojtu a Vlastu. Plán, skutečné příjmy a výdaje, zůstatky a osobní proplacení, propojené s Partnery bez dvojího zápisu.

[Pravidla, návaznosti a kritéria převzetí](74-PRODUKTOVE-ROZHODNUTI.md). Roční checklisty a harmonogram z minulých let představují zásobu příkladů pro pozdější úkoly.

## 2026-11-30 — potvrzené zadání další práce na Partnerech

Ruční uzavření a znovuotevření spolupráce je v první kartě. Sloupce Kč a Bartr, ruční pohyby, doplatek a rozdělení jedné platby mezi faktury jsou v [kartě partnerských příjmů](76-PARTNERSKE-PLATBY-A-BARTR.md). Navazuje přehled otevřených závazků napříč moduly, samostatné rozpočtové položky, výdaje a pozdní úhrada v archivu.

## 2026-11-30 — fakturace Partnerů

Místně dokončené ruční zaevidování, oprava a storno dokladů u partnera. Navazují částečné úhrady, vratky, zůstatky a jejich vazba na konkrétní doklad při více fakturách. Zobrazení ve sloupci „Kč real“ závisí na potvrzení jeho významu. Soukromé soubory dokladů mají vlastní pozdější dodávku. [Evidence a přejímka](71-PARTNERSKE-FAKTURY.md).

## 2026-11-29 — finanční částky Partnerů

Odhad a potvrzená částka jsou připravené pro místní práci s explicitním finančním přístupem. Navazují fakturační údaje a evidence úhrad, včetně rozhodnutí o významu „Kč real“. [Přejímka a hranice dodávky](70-PARTNERSKE-CASTKY.md).

## 2026-11-29 — Partneři a ročníkové zápisy

První lokální celek odděluje zápisy ročníku a kontaktu firmy. Navazuje přejímka na izolovaném cíli a potvrzení finančních významů pro první použitelný partnerský finanční zápis. [Architektura a akceptace](69-ARCHITEKTURA-A-AKCEPTACE.md).

## 2026-11-29 — společná kontrola webového testu

- [x] Dlouhé poznámky a jména kontaktů Partnerů se zalamují v automaticky rostoucím poli; textové buňky zachovávají odstavce a vejdou se do sloupce. Uložení při opuštění pole zachované. Ověřeno8 browser scénáři nad exportem včetně persistence/archivu,31 cílenými unit testy a statickým buildem.
- [x] Crew rozlišuje chybějící databázovou službu od chyby uložení. Při načítání už nehlásí neúspěšný zápis. Nová chyba nezpřístupní data ani formuláře.
- [ ] **Blokuje Crew a její správu přístupů:** skutečné Data API vrací crew_role404/PGRST202, crew_roster a crew_categories404/PGRST205. Rozhraní není aktivovaný crew backend. Před případným DDL katalogová kontrola stavu, záloha a ověřená obnova dle31/45; žádné automatické aplikování všech migrací, grant nebo import. Původní personální data zůstávají místně.
- [ ] **Partneři — chybí zadávání:** Fakturace, Kč potvrzené, Kč odhad a Kč real jsou nyní pouhé zástupné sloupce. Doplnit skutečný model, ukládání a finanční oprávnění; přesný význam Kč real a návaznost na úhrady zůstávají k potvrzení, nepovažovat potvrzenou částku za zaplacenou. Před implementací odstranit dojem již funkčních polí.
- [ ] **Uživatelé:** společná správa pro Partnery/Crew/Finance zatím není implementovaná. Účet vzniká přes Supabase Auth; crew členství existujícího účtu je oddělené od partnerských práv a vyžaduje aktivní crew backend a správce. Návrh sjednocení do Nastavení → Uživatelé zůstává otevřený, nikoli hotový modul. Pozvánky neposílat ani práva nerozšiřovat bez konkrétního zadání.

## 2026-11-29 — testovací web68

Na výslovný pokyn uživatele nasazeno rozhraní na **https://svdtpribram.cz/aplikace-test/**, odděleně od veřejného WordPressu. Statický export, označení testu, HTTPS a zákaz indexace ověřené; lokální i vzdálený anonymní browser průchod prošel. **Backend a účty jsou společné s místní aplikací, zápisy mění stejná data**, upozornění je viditelné na všech stránkách. Žádný skutečný import, DDL/grant, změna DNS/tarifu, automatická záloha ani merge. [68](68-TESTOVACI-WEB.md). Později: vlastní přihlášení/role, návrat z obnovovacího e-mailu na novou cestu, crew aktivace31/45 a případná izolovaná testovací DB; Finance jsou stále demo. Střídavé pozadí tabulek a crew osob doplněné bez změny dat.

## 2026-11-29 — Partneři: řazení a vícečetné filtry67

Podle aktuálního požadavku dokončené šipky ↑/↓ u všech14 sloupců a kompaktní zaškrtávací filtry Stav/Owner/Další kontakt s Vše/Nic, více hodnotami a resetem. První sloupec při posunu zůstává viditelný. Prázdné sloupce se nedoplňují smyšlenými financemi. Současně ošetřená chyba body atributů rozšíření prohlížeče; vnořené chyby se dál hlásí. [67](67-PARTNERI-RAZENI-A-FILTRY.md). Prošlo14 browser,310 app/DB, typecheck/build; živá společná kontrola a účty dále31. Bez skutečných zápisů/importu/DDL/grant/merge/deploy.

## 2026-11-29 — obnova hesla66

Doplněné Zapomenuté heslo v Partnerech i crew, žádost e-mailem, bezpečný kořenový recovery callback a formulář nového hesla s ověřenou relací, potvrzením a ochranou souběhů. Žádné vytváření účtu/grantu nebo rozšiřování návratových adres; stávající Site URL zůstává. [66](66-OBNOVA-HESLA.md). Přesné místní výsledky a hranice v66; živé odeslání/doručení/změna hesla odděleně v neveřejném záznamu. Přístupový krok se dokončuje před společnou kontrolou Partnerů. Nové priority Partneři → Crew → Rozpočet/finance platí.

## 2026-11-29 — aktuální priority a společná ruční kontrola

Výslovný aktuální pokyn uživatele určuje tři hlavní moduly: **1. Partneři, 2. Personál / Crew, 3. Rozpočet / finance**. Toto pořadí nahrazuje starší prioritu Crew → sdílení → ostatní provozní moduly jako výchozí plán další práce a společné kontroly. Úkoly/harmonogram, závodníci, zóny/mapa a další provozní rozšiřování jsou nyní vedlejší backlog; hotová práce se zachovává. Sdílené přihlášení, oprávnění, ochrana dat a zálohy jsou společné nutné závislosti tří modulů.

Kontrola probíhá s uživatelem po jednom bodu. Lokální vstup aplikace /crew se zobrazuje, skutečné přihlášení dosud neověřené. Uživatel se přihlásil do Supabase dashboardu a zahájil obnovení pozastaveného projektu. Po přechodných stavech Coming up / Restoration in progress je nyní dokončení obnovy přímo v dashboardu ověřeno stavem Healthy; Auth settings vrací HTTP200 (e-mail zapnutý, Google/Apple/Facebook vypnuté). Partneři jsou otevření na místní kořenové adrese aplikace s přihlašovacím formulářem, bez chyby dostupnosti. Další krok: uživatel zadá vlastní přihlašovací údaje přímo v aplikaci, pak ověřit účet, dostupné ročníky a základní seznam Partnerů. Úspěšné uživatelské přihlášení, role, nasazené migrace a dostupnost samotných modulových dat dosud tímto krokem neověřené. Žádný grant, migrace, import nebo nasazení tímto záznamem neprovedené. Finance ve sdílené evidenci zůstávají návrhem k implementaci, zatím fungují pouze v demu; crew odměny nejsou celý rozpočtový modul.

## 2026-11-29 — členství a ochrany správců65

- [x]21 CMB01–21: bezpečné výchozí členství, role/finance, poslední a zděděný správce, archiv, account lookup, verze/retry, dirty guard,501 členství, dvojí submit a ztráta přístupu. [65](65-CREW-CLENSTVI-A-OCHRANY-SPRAVCU.md).
- [x] Tři nové regrese původního SQL v PGlite pro nástupnictví, dědičnost bez vedlejšího audit/receipt a oddělený finanční grant. Runtime/schema/práva nezměněné; úplné výsledky65/evidence.
- [ ] **Další neblokovaná práce: klávesnice/fokus a mobilní čitelnost správy crew** (členství a kategorie), zachovat existující ovládání, práva a scope.
- [ ]31/45 později: skutečně oddělené účty/JWT/RLS/OAuth/HTTPS, přenos/odvolání rolí a grantů včetně Vlastova finančního rozsahu, skutečný serverový souběh, Safari/iPhone/VoiceOver, UX kontrola zděděných/účinných práv. Změna adresáře/původu role zatím jen návrh, živé G04/G06/G07 neprovedené.
- [ ] Review Draft55–65, přístupy/TLS/Storage/export/provider/aplikovaná8. migrace, úplná vzdálená záloha/klíč/obnova a aktivace,41/42 a dlouho otevřené pohledy. Bez dotazů nyní; skutečný import nespouštět.

## 2026-11-28 — crew formuláře a změny relace64

- [x]15 CFS01–15: zámky více formulářů, stejnočasové dvojí odeslání, odměna/retry/konflikt, grant/revokace, starý receipt/denial proti nové práci/zápisu, externí logout a callback stejné identity. [64](64-CREW-SOUBEHY-FORMULARU-A-RELACE.md).
- [x] Opravené falešné selhání v odměně/kategorii/členství při druhém submitu: synchronní lokální ref zámek, disabled guard, validace před zámkem a uvolnění vlastním finally. Před opravou2/14 selhalo a doplněný CFS15 také; po opravě15 prošlo. Finální úplné výsledky64/evidence. Práva/payload/8 migrací beze změny.
- [ ] **Další neblokovaná práce: syntetický browser správy členství/oprávnění crew** a bezpečné odmítnutí změn posledního/zděděného správce, bez skutečných účtů/grantů nebo produktových voleb.
- [ ]31/45 později: skutečně oddělené účty/JWT/RLS/OAuth/HTTPS, reálná expirace/token refresh/revokace v transakci a nejasná odpověď, finanční scope/Safari/iPhone/VoiceOver a společný UX průchod.15 fiktivních CFS není živé G04/G06/G07 nebo souhlas s oprávněními.
- [ ] Review Draft55–64, cílové přístupy/TLS/export/Storage/provider/aplikovaná8. migrace, úplná vzdálená záloha/klíč/obnova a aktivace,41/42 a dlouho otevřené pohledy.4 temporaries54 beze změny, nyní bez dotazů a bez skutečného importu.

## 2026-11-28 — hlavní crew evidence browser63

- [x]18 CRB01–18: sbalené kategorie/stavy/barvy/cíle, PÁ/SO round-trip a smazání, detail hned pod řádkem, přesun/nový řádek, guardy/filtry, samostatné odměny, readonly2026/člen, konflikt/retry,390px, kategorie a501 řádků/deduplikace osob. [63](63-CREW-HLAVNI-EVIDENCE-BROWSER.md).
- [x] Reprodukovaný CRB15 a oprava vyčištění kontaktů/draftu po bare403.4 nové adapter regrese/40 HTTP kombinací plus bezpečné pojmenované zápisové ochrany a běžné výpadky; finální úplné výsledky63/evidence.8 migrací/práva/model beze změny.
- [ ] **Další neblokovaná práce: browser hraniční souběhy crew formulářů/odměn a změna relace během ukládání**, včetně blokace jiného formuláře a pozdních výsledků. Bez nových produktových pravidel.
- [ ]31/45 později: skutečné oddělené účty/HTTPS/JWT/RLS/OAuth, společný průchod sbalováním/PÁ/SO/odměnami, Safari/iPhone/VoiceOver a finanční rozsahy. Fiktivní HTTP verze/cache není živá serverová autorita, G04/G07 se neodškrtávají.
- [ ] Review Draft55–63, cílové přístupy/TLS/export/Storage/provider/aplikovaná8. migrace, úplná vzdálená záloha/klíč/obnova a aktivace,41/42 a dlouho otevřené pohledy.4 temporaries54 zachované, nyní bez dotazů a skutečný import stále zakázaný.

## 2026-11-28 — provozní klávesnice/fokus/mobil62

- [x] Opravený fokus při otevření/zavření, readonly detailu, nové položce, uložené verzi a změně pohledu; disclosure vazby řádků, chybový fokus a konkrétní neplatná částka. Původně9/12 browser scénářů selhalo, po opravě14 OPK01–14 prošlo. [62](62-PROVOZ-KLAVESNICE-FOKUS-A-MOBIL.md).
- [x]320/390px bez vodorovného přetékání při dlouhých údajích ve všech5 pohledech a inline formulářích; čitelná mobilní navigace,16px vstupy,44px nativní tlačítka, soukromé syntetické vizuální náhledy. Finální úplné testy viz62/evidence;8 migrací neměněno.
- [ ] **Další neblokovaná práce: syntetická browser akceptace hlavní sdílené evidence crew** — kategorie/sbalování, PÁ/SO, inline úpravy, konflikty a oddělená oprávnění. Bez skutečného importu nebo nových produktových pravidel.
- [ ]31/45 později: iPhone/Safari/VoiceOver, externí klávesnice, zoom/zvětšené písmo a společný UX průchod; skutečné účty/HTTPS/JWT/RLS/OAuth,41/42 a dlouho otevřené pohledy. Syntetické viewporty nejsou živé G04/G07 nebo úplný audit přístupnosti.
- [ ] Review Draft55–62, cílové přístupy/TLS/export/Storage/provider/aplikovaná8. migrace, úplná vzdálená záloha/klíč/obnova a samostatná aktivace.4 temporaries54 se nemažou. Bez dotazů nyní, skutečný import stále zakázaný.

## 2026-11-28 — browser souběhy a přerušené relace61

- [x]11 OPC01–11: dva editory úkolu/zóny/registrace, stale konflikt/draft a explicitní obnovení, přerušení transportu před/po commit fixture, přesný retry, změněný draft a pozdější verze druhého editoru. [61](61-PROVOZ-SOUBEHY-A-NAVRAT-PO-PRERUSENI.md).
- [x] beforeunload/reload, žádná automatická obnova draftu ze storage, externí logout a nový login, opožděný receipt/denial starého účtu. Runtime a8 migrací beze změny, další aplikační oprava nebyla potřeba. Finální OPB/HUI/OPC/unit/build výsledky v61/evidenci, CI rozšířené o OPC.
- [ ] **Další neblokovaná práce: klávesnice, fokus a úzké obrazovky stávajících provozních pohledů**, bez nových pravidel nebo redesignu. Skutečný iPhone/Safari se neodvozuje z desktop Chrome.
- [ ]31/45 později: skutečně odlišné účty/HTTPS/JWT/RLS/OAuth, souběh a opakování přes server, odhlášení/revokace a návrat po přerušení v potvrzeném projektu; dlouho otevřené pohledy a41/42 produktové volby. Sdílená fiktivní session ve dvou oknech není splněné G04/G06/G07.
- [ ] Společný UX průchod a review Draft55–61, cílové přístupy/TLS/export/Storage/provider/aplikovaná8. migrace, úplná vzdálená záloha/klíč/obnova a samostatná aktivace.4 temporaries54 zachované. Bez dotazů nyní, skutečný import nadále zakázaný.

## 2026-11-28 — provozní browser akceptace60 dokončená

- [x]20 syntetických OPB01–20: Moje služba na390px, úkoly/harmonogram, registrace a zóny; práva, archiv, draft/konflikt, uložení a opakování po výpadku načtení, pozdní odpovědi i501 úkolů. [60](60-PROVOZNI-MODULY-BROWSER-AKCEPTACE.md).
- [x] Opravené uchování kontaktů/draftu po bare HTTP403; všechny HTTP401/403 se vyhodnotí jako ztráta přístupu.2 nové adapter regrese/28 kombinací,295 app/DB a typecheck prošly; finální browser/build výsledky viz60/evidence. CI doplněné o provozní browser krok,8 migrací neměněno.
- [ ] **Další neblokovaná práce: browser souběhy dvou editorů a návrat po přerušené relaci** v existujícím provozu; skutečné konflikty/retry UI ověřovat odděleně od serverových PGlite pravidel. Žádná nová pravidla bez pozdějšího potvrzení.
- [ ]31/45 později: společný desktop/mobil/iPhone průchod, skutečné oddělené účty/JWT/RLS/OAuth a OPB/HUI v potvrzeném projektu. Potvrdit produktové volby41/42, mapový podklad, zveřejněné kontakty, příchod/hotovo a dlouho otevřené obrazovky. Syntetický browser není splněné G04/G07.
- [ ] Review Draft55–60, cílové přístupy/TLS/soukromé exporty/Storage/provider/aplikovaná8. migrace, úplná vzdálená záloha/klíč/obnova a samostatná aktivace.4 temporaries54 se nemažou. Bez dotazů nyní; skutečný import zůstává zakázaný.

## 2026-11-28 — inline historie44 dokončená59

- [x] Sdílená2027 aplikace: samostatná sbalená historie pouze u uloženého admin řádku; explicitní výběr podkladu, původní readonly sloupce/content a zachování NULL/0/false. Žádný prefetch/zápis/převzetí hodnot nebo demo fallback. [59](59-CREW-HISTORIE-POD-RADKEM-A-OVERENI.md).
- [x] Typovaný read adapter, plný scope/metadata binding, generace i při ignorovaném abort, vyčištění při zavření/změně kontextu/denial, bezpečný text a oddělené stavy.293 app/DB,12 nových unit/adapter/SSR a12 syntetických browser HUI01–12/typecheck/build prošly; desktop/mobil vizuálně zkontrolované. [Evidence](crew-inline-history-verification.json). Osm migrací neměněno.
- [ ] **Další neblokovaná práce: browser akceptace stávajících provozních modulů30** se syntetickými účty/podklady: Moje služba, úkoly/harmonogram, registrace a zóny/mapa, zejména přepnutí kontextu, role, archiv a rozepsané údaje. Nová provozní pravidla z41/42 zůstávají otevřená, neodvozovat souhlas.
- [ ]31/45 později: společně projít UI texty/umístění/desktop/mobil a Draft55–59, skutečné oddělené účty/JWT/RLS/HUI v potvrzeném projektu.12 syntetických scénářů není živá akceptace; politika reautorizace dlouho otevřené historie stále otevřená.
- [ ] Dále skutečné cílové přístupy/TLS/privátní exporty/OAuth/Storage/provider, aplikovaná8. migrace, úplná vzdálená záloha/klíč/obnova a výslovná aktivace.4 temporaries54 a případné soukromé zbytky se automaticky nemažou. Bez dotazů nyní a bez skutečného importu.

## 2026-11-28 — soukromý export dokončený58; další UI44

- [x] Úplný read-only export pro39: source_history_id ze skutečných link metadat, metadata balíčků bez hromadného source_text, po konkrétním request/actor i původní plán/receipt/source bytes ve stejném konzistentním snapshotu. [58](58-CREW-SOUKROMY-EXPORT-A-OVERENI.md).
- [x] Soukromý operátorský CLI s explicitním --collect, ověřením DB/uživatele/ročníku, bez impersonace/grantů/importu. Pinned config FD, omezené prostředí, .local/0700/0600, žádné přepisování, konstantní chyby a úklid vlastního procesu při timeoutu.
- [x]19 exportních scénářů i pod Python -O,313 hostitelských,281 app/DB/typecheck/build. Skutečný psql/PG18.6 export před/po + checker1/1 a snapshot30 relací beze změny; PGlite generovaný SQL prošel,8 migrací neměněno. [Evidence](crew-private-export-verification.json).
- [ ] **Další neblokovaná práce:44 inline historie a12 browser scénářů**, potom společná uživatelská kontrola. Další funkční moduly dle priorit níže.
- [ ]31/45 později: review55–58, potvrdit projekt/službu/DB/uživatele/TLS a předem ověřenou admin session/privilegovaná čtecí oprávnění, postup pro soukromé exporty. Standardní authenticated nemá SELECT request cache, nic se mu automaticky neuděluje.
- [ ] Později živé OAuth/Storage/provider/úplná vzdálená záloha/klíč/obnova/aplikovaná8. migrace/browser/aktivace. Případné soukromé neúplné exporty ručně posoudit, žádné automatické mazání;4 temporaries54 zachované. Bez dotazů nyní a bez skutečného importu.

## 2026-11-28 — checker39 dokončený57; další úplný export a UI44

- [x] Čistý verify_import podle39: reuse parser43, přesné hashe/receipt, before/after, identity/NULL0, celá sada řádků a provenance bez mutací/I/O. Shoda není autorita/aktivace. [57](57-CREW-KONTROLA-PREVODU-A-OVERENI.md).
- [x]26 původních scénářů přesunuto beze změny a prošlo,9 dalších hraničních.294 hostitelských,60 parser/checker pod Python -O,281 app/DB, typecheck/build a propojení se syntetickým importerem prošlo. [Evidence](crew-verify-import-verification.json). Žádné parser/checker pending scénáře již nezbývají.
- [ ] **Další technický krok: úplný soukromý čtecí export pro39**, v jednom konzistentním snapshotu, explicitně včetně source_history_id a bezpečného readbacku. Běžný RPC přehled tuto vazbu nevydává; nevymýšlet ji z plánu. Zkušební SQL není hotový provozní exportér, serverový otisk nesmí změnit nebo domýšlet Python.
- [ ] Potom44 inline historie a12 browser scénářů; vzhled/ovládání projít společně později. Další funkční moduly podle priorit níže.
- [ ]31/45 později: review Draft změn55–57, skutečné účty/scopes/OAuth/Storage/provider, potvrzený projekt/aplikovaná8. migrace, úplná vzdálená záloha/klíč/obnova/browser a výslovný souhlas s importem. Čtyři soukromé syntetické temporaries54 zachované, nemažou se. Bez dotazů nyní; skutečný import zakázaný.

## 2026-11-28 — parser plánu dokončený56; další checker39

- [x] Přímá implementace43 Codexem: čistý parser přesných bytes/JSON, úplné mapování, canonical ID/hash, verze a identity bez I/O. [56](56-CREW-PARSER-PLANU-A-OVERENI.md).
- [x] Původních18 pending scénářů přesunuto byte-for-byte a prošlo;7 nových hraničních kontrol.259 hostitelských/25 optimalizovaných parserových prošlo,8 SQL migrací beze změny. [Evidence](crew-verify-plan-verification.json).
- [ ] **Další:39 kontrola receipt + before/after + provenance**, s využitím parseru43;26 připravených scénářů stále pending, propojení s importerem se nesmí vydávat za hotové.
- [ ] Potom44 inline historie crew a její uživatelská kontrola. Ostatní moduly dle priorit (úkoly/harmonogram, registrace, zóny/mapa, mobilní provoz) zůstávají níže.
- [ ] Později31/45: review Draft změn včetně55/56, skutečné účty/oprávnění/OAuth/Storage/provider, úplná vzdálená záloha/klíč/obnova a ruční aktivace. Čtyři syntetické temporaries z54 zůstávají evidované, nemažou se. Bez dotazů nyní; skutečný import zakázaný, Claude přihlášení není blokátor.

## 2026-11-28 — oprava61 implementovaná a synteticky ověřená55

- [x] Přímá oprava48/issue61:8. additive migrace, původních7 SHA beze změny, recheck po všech čekáních/validaci před prvním INSERT. Signatura/owner/ACL/config a cache replay zachované.
- [x] Stejný RX01 před opravou skutečně selhal0/1, po opravě prošel1/1 s42501 a úplným30tabulkovým rollback snapshotem. Žádný expectedFailure či oslabené očekávání. [55](55-CREW-OPRAVA-EXPIRACE-A-OVERENI.md).
- [x] Nové skutečné případy platného čekání/replay po expiraci a expirace při pomalé validaci;12 standardních PG včetně dump/restore opravené funkce prošlo.281 app/DB,35 cílených,234 hostitelských/70 optimalizovaných, TypeScript/build prošly. [Evidence](crew-expiry-fix-verification.json).
- [x] Review-only inventář8 migrací a nová živá brána crew_import_expiry_after_lock_acceptance; katalog stále30 relací/27 funkcí. Presence preflight neprokazuje opravené tělo.
- [ ] Opravu61 zkontrolovat v Draft PR; žádný merge nebo nasazení v tomto bloku. Před živou aktivací doložit skutečně aplikovanou8. migraci/tělo a ostatní31/45 důkazy. Technické ověření není živý souhlas.
- [ ] **Další přímá implementace Codexem:43 parser přesného plánu →39 checker →44 inline historie.**18+26 pending scénářů stále nespouštěno. Claude přihlášení není blokátor.
- [ ] Později31/45: skutečné účty/OAuth/Storage/provider/backup klíč/plná vzdálená obnova/browser a samostatná aktivace,4 soukromé syntetické temporaries z54 pouze evidované. Bez dotazů nyní, skutečný import zakázaný.

## 2026-11-28 — přímý Codex a přerušení zápisu54

- [x] Výslovná změna uživatele „Programuj teď ty a ne Claude“ zapsaná do22/AGENTS/rozhodnutí. Implementace přímo Codex, žádné Claude auth/model/usage a žádná podmínka jeho přihlášení.
- [x]4 skutečné SIGKILL při částečném checkpoint/report zápisu a po fsync před publikací. Původní CP nezměněný, report není zveřejněný;4 soukromé syntetické temporaries zachované bez čtení obsahu/mazání. [54](54-POSTGRES-CASTECNY-ZAPIS-A-ZMENY-ADRESARU.md).
- [x] Šest reálných rename/mkdir/symlink fixture závodů inventáře: zmizení, náhrada a detach adresáře/rootu a změna položek vracejí neúplný výsledek, nevydávají cizí podstrom za původní cestu.
- [x]8 nových unit případů;234 hostitelských/70 optimalizovaných,10 skutečných PG a5 přerušení recovery prošlo. [Evidence](postgres-partial-write-verification.json). Starší4 startup/6 I/O/souběh/signály jsou baseline53, ne nové běhy.
- [ ] **Nejbližší implementace přímo Codexem: oprava48/issue61.** RX01 dál selhává0/1 a blokuje aktivaci; nová additive migrace, původních7 SHA zachovat, žádné provozní DDL/import. Přihlášení Claude není potřeba.
- [ ] Potom přímo43 parser →39 checker →44 UI;18+26 pending scénářů dosud nespouštěno. Otevřené uživatelské volby zůstávají návrhy, ne souhlas mlčením.
- [ ] Později31/45:4 evidované syntetické temporaries/nejasné zbytky bezpečně posoudit, bez automatického mazání; fyzický disk/power loss/síťové úložiště/obnova a skutečné účty/OAuth/Storage/provider/backup klíč/browser/aktivace. Bez dotazů nyní a bez skutečného importu.

## 2026-11-28 — přerušení recovery a inventář53

- [x] Pět skutečných SIGKILL přímo držitele recovery na dokončených bodech verified/removed/credentials/checkpoint/report; busy před pádem, převzetí lease novým procesem a idempotentní opakování ověřené. [53](53-POSTGRES-PRERUSENI-RECOVERY-A-INVENTAR.md).
- [x] Samostatný metadata-only inventář bez čtení obsahu/Dockeru/flock/mazání; bezpečné adresářové FD a nofollow, rozsah/limity/chyby explicitní. Podrobné relativní cesty jen soukromě, zámek není odpad ani PID důkaz.
- [x] Skutečný inventář642 položek v deklarovaném testovacím rozsahu: žádné známé credentials/.private/.checkpoint temporaries;193 adresářů mimo rozsah přeskočeno,186 reports/74 checkpointů/35 zámků/9 značek zachované.
- [x]11 nových unit případů;226 hostitelských/62 optimalizovaných,10 standardních PG,4 startup chyby,6 I/O bodů, souběžná recovery a SIGTERM/SIGKILL prošly. [Evidence](postgres-recovery-interruption-verification.json).
- [ ] **Aktivace dál blokovaná48/issue61.** RX01 selhal0/1; native oprava má přednost před43/39/44.18+26 pending neprovedeno, auth/model/usage nezkoušeno.
- [ ] Další neblokovaná práce: přerušení uvnitř atomického zápisu před zveřejněním a inventář při souběžné změně/zmizení adresáře. Případné zbytky pouze evidovat, nic automaticky nemazat.
- [ ] Později31/45: nejasné/orphan prostředky a ztracené odpovědi bezpečně posoudit; fyzický disk/power loss/síťový filesystem/úplná obnova v dohodnutém prostředí. Živé účty/OAuth/Storage/provider/backup klíč/browser/aktivace stále otevřené. Bez dotazů nyní, bez skutečného importu.

## 2026-11-28 — souběžná recovery a pozdní chyby52

- [x] Společný soukromý POSIX flock pro běžící test i explicitní recovery, CLOEXEC, stejný trvalý inode a znovunačtení checkpointu po získání lease. Busy proces žádný zásah neprovede.
- [x] Skutečná ochrana aktivního vlastníka a dva souběžné recovery procesy: jeden držitel, druhý RECOVERY_BUSY, následný úklid a dvě idempotentní recovery ověřené. [52](52-POSTGRES-SOUBEZNA-RECOVERY-A-POZDNI-CHYBY.md).
- [x]3 nové skutečné pozdní chyby po Docker rm, publikaci cleaned checkpointu a reportu; celkem6 I/O bodů s fresh/repeated recovery. Úplné soubory zachované, pozdní report má samostatné potvrzení publikace a neúspěšnou finalizaci.
- [x]12 nových unit případů; celkem215 hostitelských a51 optimalizovaných prošlo.10 standardních PG,4 startup chyby a SIGTERM/SIGKILL regresně prošly. [Evidence](postgres-recovery-lock-verification.json).
- [ ] **Aktivace stále blokovaná48/issue61.** RX01 opět selhal0/1; native oprava má přednost před43/39/44.18+26 pending nespouštěno, auth/model/usage nezkoušeno.
- [ ] Další neblokovaná práce: SIGKILL přímo držitele recovery během jednotlivých kroků, navázání novým procesem; metadata-only inventář soukromých dočasných zbytků bez čtení obsahu a bez automatického mazání.
- [ ] Na později31/45: nejasné/orphan prostředky a ztracené finální odpovědi posoudit; fyzický disk/power loss/obnova v dohodnutém prostředí. Živé účty/OAuth/Storage/provider/backup klíč/browser/aktivace stále otevřené, bez dotazů nyní a bez skutečného importu.

## 2026-11-28 — poškozená evidence a chyby zápisu51

- [x] Před každou aktualizací kontrolovat původní checkpoint a vlastní identitu; poškozený/cizí/chybějící soubor nepřepsat ani nerekonstruovat při cleanup.
- [x] Atomické soukromé soubory bez nahrazení stávající evidence; chyby reportu/constructor/recovery bezpečně hlásit, vrátit exit1 a oddělit ověřený úklid od úspěchu příkazu.
- [x]13 nových ochranných unit případů, celkem203 hostitelských a39 optimalizovaných prošlo. [51](51-POSTGRES-POSKOZENA-EVIDENCE-A-CHYBY-ZAPISU.md), [evidence](postgres-evidence-io-verification.json).
- [x]3 skutečné řízené I/O chyby (created/cleaning/report) i jejich fresh/repeated recovery.10 standardních PG,4 startup chyby, SIGTERM/SIGKILL regresně prošly.
- [ ] **Aktivace dál blokovaná48/issue61.** RX01 znovu selhal; oprava v native toku má přednost před43/39/44.18+26 pending nespouštěno, auth/model/usage nezkoušeno.
- [ ] Další neblokovaná práce: koordinace dvou recovery stejného checkpointu a cílené pozdní chyby po zveřejnění souboru či odstranění kontejneru. Současná sada není důkaz power loss/disk full/odolnosti adresářových metadat.
- [ ] Na později31/45: nejasné/orphan prostředky a ztracenou evidenci bezpečně posoudit, výpadek hostitele v dohodnutém prostředí; živé účty/OAuth/Storage/provider, úplné vzdálené zálohy/klíč/obnova/browser a aktivace. Bez dotazů nyní; skutečný import zakázaný.

## 2026-11-28 — chyby startu a neúplné checkpointy50

- [x] Checkpoint v2 prepared/creating zapisovaný před create; úplné v1 zůstávají podporované. Selhání zápisu před create zabrání Docker volání.
- [x] Ztracené ID převzít jen z přesně ověřeného vlastního živého kontejneru; creating+absence odmítnout a zachovat důkazy. Žádný retry/prune/mazání orphan volumes.
- [x]4 řízené skutečné chyby startu a4 opakované recovery v nových procesech; každý selhaný child exit1/cases0, úklid nezávisle doložený. [50](50-POSTGRES-STARTUP-A-NEUPLNE-CHECKPOINTY.md), [evidence](postgres-startup-verification.json).
- [x]8 nových bezpečnostních unit případů; celkem190 hostitelských a26 pod Python -O prošlo.10 standardních skutečných PG, SIGTERM a SIGKILL/recovery regresně prošly.
- [ ] **Aktivace dál blokovaná48/issue61.** Samostatný RX01 znovu selhal; nativní oprava má přednost před parser43/checker39/UI44.18+26 pending nespouštěno, native přihlášení nezkoušeno.
- [ ] Další neblokovaná práce: cílené chyby checkpoint/report I/O a truncated/poškozené checkpointy. Čtyři řízené výjimky nejsou důkaz power loss/disk full ani všech asynchronních poruch daemonu.
- [ ] Na později31/45: nejasné/orphan prostředky bezpečně posoudit, výpadek hostitele v dohodnutém prostředí; skutečné účty/OAuth/scopes, úplné vzdálené zálohy/klíč/obnova, browser a samostatná aktivace. Skutečný import zůstává zakázaný; zatím bez dotazů.

## 2026-11-28 — další souběhy a bezpečný úklid po SIGKILL

- [x] RP07: jiný request pod stejným approval po skutečném čekání odmítnut bez druhého zápisu.
- [x] RP08: záměrně ztracený výsledek klienta po COMMIT, dva přesné replay vrátí uložený výsledek a nezmění30tabulkový snapshot.
- [x] RP09: dvě akce se samostatnými edition2027, pozorované globální zamykání a úspěšné izolované zápisy. Celkem10 běžných skutečných PG scénářů prošlo.
- [x] RP10: SIGKILL vlastního PostgreSQL před COMMIT vrátí původní30tabulkový snapshot, přesný retry uspěje; další pád po COMMIT zachová data i uložený replay.
- [x] SIGKILL po ready checkpointu: nový proces ověřil živou identitu/image/label/mounts a uklidil pouze vlastní kontejner/volumes/přístupy. Druhá recovery idempotentní; SIGTERM zůstává úspěšný.
- [x]8 nových ochranných testů recovery bez Dockeru;182 hostitelských a18 bezpečnostních pod Python -O prošlo. CI přidává jen path filtry testů, nespouští recovery/server automaticky.
- [ ] **Aktivaci dál blokuje48/issue61.** Striktní RX01 znovu selhal; runtime není opravený. V nativním toku má oprava přednost před parser43/checker39/UI44. Přihlášení se nezkoušelo.
- [ ] Dále nezávisle: chybové stavy Docker create/neúplné checkpointy, poškození filesystemu a recovery po skutečném výpadku hostitele. Osiřelý volume bez doloženého živého kontejneru se automaticky nemaže.
- [ ] Skutečný projekt/účty/OAuth/scopes, plné vzdálené zálohy/klíč/obnova, Storage/provider secrets, browser a samostatná aktivace zůstávají na později31/45.18+26 pending scénářů nespouštěno; skutečný import zakázaný.

## 2026-11-28 — úklid přerušení a nová překážka aktivace

- [x] Atomický checkpoint bez hesel, odolnost replace/symlink a blokování signálů během create→identity→checkpoint.
- [x] Skutečný řízený SIGTERM vlastního child procesu: exit143, žádný předstíraný úspěch; nezávisle ověřené odstranění kontejneru/volumes/přístupů.
- [x] Dva nové skutečné PG scénáře odvolání/expirace při čekání na edition lock; celkem6 běžných scénářů prošlo.174 hostitelských kontrol a10 optimalizovaných bezpečnostních kontrol prošlo.
- [x] Samostatně reprodukovat RX01 s neuděleným ShareRowExclusiveLock po dřívější validaci. Výsledek: očekávané odmítnutí nenastalo, skutečně selhal1 test; nepočítat jako úspěch.
- [ ] **Přednostně opravit48 / issue61 před aktivací:** expiraci znovu ověřit po čekání/validaci před prvním novým zápisem. Nová additive migrace, předchozích7 SHA zachovat; úspěšný replay po expiraci zůstává dovolený. Runtime oprava zatím není hotová a nativní přihlášení se nezkoušelo.
- [ ] Potom pokračovat parser43 → checker39 → UI44;18+26 pending případů se nespouštělo.
- [ ] Dále nezávisle: další souběhy requestů/ročníků, ztráta odpovědi, SIGKILL/power loss a bezpečná ruční/automatická recovery z checkpointu. Aktuální checkpoint je evidence, nikoli oprávnění k mazání z JSON.
- [ ] Živé účty/OAuth/scopes, skutečné vzdálené zálohy/klíč/obnova, browser a samostatný aktivační pokyn podle31/45 zůstávají na později. Skutečný import zakázaný.

## 2026-11-27 — skutečný PostgreSQL bez provozních přístupů

- [x] Vlastní izolovaný PostgreSQL18.6 se syntetickými daty:4 případy46 skutečně prošly, kontejner/anonymní data i jednorázové přístupy uklizené.
- [x] Prokázat souběžné čekání dvou klientů na stejný request a jediný zápis; timeout/rollback/přesný retry; odebrání role během čekání.
- [x] Skutečný pg_dump/pg_restore přes existující kolektor do nové DB; všech30 tabulek/historie/původní text/NULL0/RLS/politiky a vybrané zákazy RPC zachované.
- [x]6 nových bezpečnostních unit testů bez Dockeru;170 hostitelských kontrol prošlo, bezpečnostní sada i při Python -O. CI filtry přidané bez automatického spouštění serveru.
- [ ] Dále nezávisle: nouzový checkpoint/úklid po SIGTERM hostitele a další izolované souběhy (různé requesty/ročníky, revokace/expirace approval, ztráta odpovědi). Dosavadní3 souběhové případy nejsou kompletní živá akceptace.
- [ ] Později31/45: skutečný projekt/účty/OAuth a scopes, kompletní vzdálený provider/klíč/obnova/plánovač, browser a samostatná aktivace. Tato testovací obnova neobnovuje globální role/provider secrets nebo Storage bajty.
- [ ] Implementace parser43 → checker39 → UI44 dál čeká na native přihlášení;18+26 scénářů zůstává pending. Skutečný import crew dál zakázaný, žádné dotazy uživateli.

## 2026-11-27 — doplnění kontrol obnovovacího inventáře

- [x]2 nové syntetické kontroly PG kolektoru: explicitní aktuální30tabulkový inventář a odmítnutí každé ze6 chybějících provenance/import relací. Samostatná PG sada11 scénářů prošla; fake executable není obnova cloudu.
- [x] Znovu ověřit celou app/DB sadu po doplnění:279 testů prošlo. Celkem9 nových spouštěných scénářů (7 historie +2 PG inventář), bez runtime změny.
- [ ] Při budoucím napojení skutečného hostu/provideru ověřit úplný inventář proti potvrzenému skutečně aplikovanému stavu. Obecné povinné minimum7 relací není úplný inventář SVDT. Před DDL nezaměňovat budoucí tabulky za již existující.

## 2026-11-27 — práce bez závislosti na přihlášení Claude

- [x] Nezávisle rozšířit testy historie o7 konkrétních případů;13 history DB scénářů prošlo, včetně hranice1000/1001 a ochrany před podstrčeným search_path.
- [x] Připravit návrh inline historie44: explicitní výběr zdroje, zachování sloupců a typů, oddělení starého podkladu od dnešního stavu, chybové stavy a12 browser scénářů.
- [x] Připravit provozní protokol45:10 bran se skutečně potřebnými důkazy, bez předstírání udělených oprávnění nebo obnovených záloh.
- [x] Spustit celé ověření v oddělené kopii:277 app/DB,164 Python,37 původních Node kontrol, TypeScript a build prošly.18+26 pending scénářů zůstává nespouštěných.
- [x] Ověřit všechny7 migrační hashe beze změny a katalogový rozsah26 aplikačních +4 platformních tabulek /27 funkcí.
- [ ] Dále nezávisle podle potřeby: review a rozšiřování syntetických kontrol existujícího kódu; produktové otázky a návaznosti držet v41/42/44/45 bez nových potvrzení uživatele.
- [ ] Blokovaná implementace: parser43 → celý checker39 → UI historie44.18+26 parser/checker scénářů je stále pending a nepočítá se do prošlých testů.
- [ ] Později podle31/45: native přihlášení, živý projekt/účty/rozsahy/mapování, skutečný PostgreSQL souběh a browser, úplná vzdálená obnova a samostatný aktivační pokyn. Zatím bez dotazů a bez skutečného importu.

## 2026-11-27 — další samostatná práce a přesné pořadí

- [x] Připravit malou samostatnou specifikaci43 a native issue57 pouze pro parser přesného plánu; dry-run6273 bytes, jeden povolený soubor.
- [x] Ověřit příčinu zastavení bez opakování modelového běhu: chybí místní nativní přihlášení Claude Code. Přístupy/účet/kvóta beze změny.
- [x] Přidat2 regresní hostitelské kontroly selhání přihlášení a zákazu jiné auth metody;164 Python testů prošlo.
- [x] Připravit18 syntetických akceptačních scénářů parseru; zatím pouze syntaxe, NEspuštěno, uloženo v tests/pending.
- [ ] **Nejbližší implementace — blokováno přihlášením:** parser43; po implementaci přesunout18 scénářů do běžné sady a skutečně spustit. Samotný parser ještě nedokončuje checker39.
- [ ] Potom checker39: receipt + ověření before/after/provenance, přesné schválené identity,26 původních pending scénářů a propojení s čistě syntetickým importerem.
- [ ] Potom soukromý inline detail historie40, explicitní výběr původu a bezpečný text bez hromadných dat/localStorage.
- [ ] Později s uživatelem31: obnovení místního Claude přihlášení; projekt/role a mapování, vzdálený cíl/klíč/plánovač, úplná obnova, živá víceúčtová/browser akceptace a výslovná aktivace. Zatím bez dotazů a bez skutečného importu.
- [ ] Další produktová práce: potvrdit priority a akceptaci modulů podle41/42, následně dopracovat leadership „Moje práce“, Partnery a skutečné Finance. Připravená otázka není potvrzené rozhodnutí.

## 2026-11-16 — hlasové zadání a podklady

- [x] Připravená osnova41 a16 karet modulů42: skutečný stav, potvrzený směr, běžný průchod, jedna otázka a návrh akceptace.
- [x] Zkontrolovaný aktuální stav7 návazných Draft PR; zdroje z hlavní pracovní kopie a dostupného Staff Roles/Miro jsou rozlišené od nových uživatelských potvrzení.
- [x] Soukromý index podkladů včetně dostupnosti originálů; osobní/finanční obsah a interní odkazy nejsou v Gitu.
- [ ] Během hlasového rozhovoru postupně projít moduly a uložit skutečně odsouhlasené změny do jejich zadání a rozhodovacího logu. Otázky41/42 nejsou nynější souhlas.
- [ ] Dále implementačně: menší ohraničené části checkeru39 a spuštění26 pending scénářů; potom soukromý inline detail historie. Dosavadní zákaz skutečného importu a provozní brány31 trvají.


## 2026-11-12 — původ a historie, časově omezený pracovní blok

- [x] Backend40: metadata zdrojů jednoho rosteru a explicitní původní pracovní/historický řádek; pouze správce správného ročníku, archiv readonly.
- [x]6 syntetických DB scénářů oprávnění, scope, NULL/0, absence historie, původního textu, READ ONLY a odebrání role. Celkem270 app/162 Python/37 legacy, TypeScript/build prošly.
- [x]7. additive migrace a katalogový preflight30 tabulek/27 funkcí, bez živé aktivace.
- [x] Specifikace39 a26 nezávislých draft testů kontrolního protokolu uložené; NEIMPLEMENTOVÁNO/nespouštěno. Native issue54 timeout420s, bez retry/fallbacku.
- [ ] Další: menší ohraničená implementace checkeru39 a spuštění připravených testů/propojení se syntetickým importerem. comparisonMatches nesmí znamenat autoritu nebo povolení provozu.
- [ ] Další: soukromý inline detail historie v UI; explicitní výběr zdroje, escapovaný text, žádné hromadné payloady/cache v localStorage.
- [ ] Později podle31: skutečný projekt/přístupy, role, mapování, úplná záloha/obnova, víceklientová/browser akceptace a samostatný aktivační pokyn. Skutečný import dál zakázaný.


## 2026-11-05 — transakční importer crew

- [x] Nová schema-only migrace37: create/keep, úplnost zdroje, oddělené odměny, atomické provenance/vazby/audit a idempotence.
- [x] Operátorské schválení vázané na správce/plán/zdroj/cíl, expirace, odvolání a jedno úspěšné použití; klient si jej nemůže sám vystavit.
- [x] Čistý builder38 bez zápisu nebo generování cílových identit, applyReady:false i s připraveným plánem.
- [x]264 app /162 Python /37 legacy kontrol, TypeScript a build;16 importních DB scénářů včetně460 syntetických řádků a rollbacku druhého řádku. Evidence crew-import-verification.json.
- [ ] Dále samostatně: soukromé čtení původní historie v aplikaci a kontrolní protokol před převodem, bez živé aktivace.
- [ ] Dále samostatně podle dostupnosti izolovaného PostgreSQL: skutečné víceklientové testy blokací, ztráty role a opakování. PGlite není důkaz souběhu.
- [ ] Později s uživatelem podle31: projekt/přístupy, schválené mapování, operátor, úplná záloha/obnova, domluvené okno a výslovný aktivační pokyn. Skutečný import je nyní výslovně zakázaný.
- [ ] Aktualizační synchronizace/overwrite mimo V1: případně navrhnout zvlášť, nic nepřepisovat automaticky.


## 2026-11-05 — neveřejný zdrojový model a porovnání převodu crew

- [x] Neveřejné zdrojové balíčky/vazby a chráněný čtecí export cíle v kódu, bez produkční aktivace.
- [x] Readonly porovnání,17 nových Python scénářů a syntetické propojení SQL exportu s porovnáním.
- [ ] Transakční idempotentní importer, kontrola schváleného source/mapping/target fingerprintu a aktuálních verzí; žádný automatický zápis.
- [ ] Skutečný projekt/role, cílový export, schválené mapování a ověřená obnova před aktivací.


IMPLEMENTED / synteticky ověřeno: nová additive migrace35 zachovává přesný původní source_text a SHA256, historii/sloupce/audit/requests i zdrojové vazby. Balíčky a vazby čte pouze správce správného ročníku; koordinátor/finance/člen k nim nemá přístup. Jsou chráněné proti UPDATE/DELETE/TRUNCATE, přímé klientské zápisy nejsou povolené a žádné nové write RPC nevzniklo. Trigger ověřuje aktivní ročník/skutečného autora a vazby pracovního řádku2027 na původní historii2026. Tato vrstva je archiv původu, nikoli dokončený transakční importer.

Porovnání36 pracuje pouze s explicitními mapováními a úplným oprávněným cílovým exportem. Nedostupný cíl nezamění za prázdnou DB, zohlední NULL/0, chybějící kategorie/odměny a dřívější sourcehash nesmí skrýt změny cíle. Administrátorské čtecí RPC získá úplný cílový přehled v jednom statement snapshotu, bez source_text; odmítne jiné role, ročník nebo překročené limity. Report neobsahuje kopie jmen/kontaktů/částek a zůstává reconciliation_only/applyReady:false. Mapování se nevytváří podle podobných jmen nebo kontaktů.

Preflight nyní zahrnuje26 tabulek a12 funkcí, včetně kontroly, že interní transfer funkce nejsou veřejně spustitelné. Inventář obsahuje5 přesně zahashovaných migrací, bez autoApply. Na skutečném serveru nebylo spuštěné DDL/RPC, vytvořené granty nebo provedený import. Pracovní SQLite/historie zůstávají původní zdroj.

Ověření:248 aplikačních testů (19 nových DB scénářů), úplný TypeScript a produkční build, 148 hostitelských Python a37 původních Node kontrol prošlo. Soukromý report nad ověřeným snapshotem zachoval všechny zdrojové řádky; cíl/mapování nebyly dodané, proto je výslovně označený jako nedostupný/nenamapovaný. Zdrojové bytes se nezměnily a target_written:false. [Evidence](crew-transfer-verification.json).

Na později zůstávají skutečné přístupy/projekt, schválené mapování lidí/skupin a účtů, ověřená záloha/obnova, živá víceúčtová a browser akceptace a výslovný aktivační krok. Další nezávislá implementace: transakční idempotentní importer s kontrolou schváleného plánu a verzí cíle, obnova provenance/vazeb a soukromé čtecí rozhraní historie. Není to souhlas tyto kroky aktivovat. Podrobnosti [35](35-CREW-ZDROJE-A-HISTORIE.md), [36](36-CREW-POROVNANI-CILE.md), ruční brány [31](31-AKTIVACE-A-RUCNI-KONTROLY.md).


## 2026-11-05 — dokončený kolektor příloh a příprava převodu crew

IMPLEMENTED / ověřeno synteticky: Storage kolektor29e/g/h porovnává oddělenou úplnou autoritu se stránkovaným inventářem, stahuje a kontroluje všechny bajty/SHA a opakuje inventář po stažení. Zachovává aktuální verzi objektu, původní klíče a nastavení bucketů; nepodporované verzované/archivované historie odmítá. Nalezené chyby metadat/limitů/vlastnictví bajtů opravené hostem. Všech11 původně připravených Storage scénářů bylo přesunuto do běžných testů a rozšířeno; integrovaný průchod nyní používá skutečný Storage kolektor. SDK, pg_dump executable a vzdálený cíl jsou stále syntetické adaptéry, ne důkaz cloudové obnovy.

Pro sdílenou crew je implementovaný a synteticky ověřený soukromý náhled převodu podle [33](33-CREW-PREVOD-A-NAHLED.md): zachování všech tabulek, původních sloupců, historie/auditu, NULL/0 a oddělených odměn. Nejasné osoby/skupiny a účty se automaticky neslučují. Současné sdílené schéma ještě nemá neveřejný provenance/historický model pro všechny zdrojové údaje; jeho doplnění a akceptace zůstávají podmínkou ostrého importu. Náhled není import nebo grant.

Ověření: 229 aplikačních testů, TypeScript a produkční build, 131 hostitelských Python a37 původních Node kontrol prošlo. Soukromý náhled byl uložený nad dnešním ověřeným SQLite snímkem; source bytes beze změny a žádný cílový zápis. Přesné hashe a hranice v [evidenci](backup-collectors-verification.json).

Úplné automatické vzdálené zálohy a živý sdílený provoz stále nejsou aktivované. Chybí potvrzený dostupný projekt a serverové přístupy, skutečný provider/executor a oddělený klíč, scheduler/monitoring/retence a ověřená obnova DB/Auth/Storage; rovněž cílové UUID/role, mapování a browser průchod. Uživatel chce pokračovat bez otázek; vše potřebné k pozdějšímu projití je v [31](31-AKTIVACE-A-RUCNI-KONTROLY.md), postup aktivace v [32](32-PREDPROVOZNI-KONTROLA.md).


## 2026-11-05 — kolektory záloh a příprava sdíleného provozu

Implementováno: explicitní sběr obecných zdrojů/vstupů, konzistentní SQLite snímek a úplné JSON/CSV exporty, PostgreSQL custom dump s kontrolou obsahu, koordinátor šesti zdrojů s exkluzivním zámkem, šifrováním a povinným zpětným čtením vzdálené kopie. Konkrétní připojení vzdáleného cíle a plánovač nejsou aktivované. Kolektor Storage a propojené ověření mají stav v [evidenci](backup-collectors-verification.json); nepočítat připravené, nespouštěné testy jako úspěšné.

Ověření 2026-11-05: 194 aplikačních testů, TypeScript a produkční build, 110 Python a 37 původních Node kontrol prošlo. Integrační průchod skutečně obnovuje syntetickou SQLite a bajty přes šifrovaný balíček; PostgreSQL executable, Storage kolektor a vzdálený cíl jsou fixture. Storage modul stále není implementovaný a jeho 11 připravených testů nebylo spuštěno.

Skutečná místní SQLite byla soukromě nasnímkovaná a obnova ověřená; pracovní DB/WAL zůstaly beze změny. Zdroje a dostupné soukromé vstupy mají místní kopii s inventářem. Původní personální sešit na dříve uvedené cestě nebyl dostupný; celkový inventář podkladů proto není potvrzený jako úplný. Tyto kopie nejsou důkazem vzdálené nebo automatické úplné zálohy.

Pro sdílený provoz je připravený katalogový READ ONLY preflight a inventář čtyř migrací se SHA-256. Tři syntetické databázové scénáře ověřily, že diagnostika nečte provozní řádky ani nemění data. Na skutečném projektu nebylo spuštěné DDL, přidělené členství, import ani nasazení. Podrobný aktivační postup je v [32](32-PREDPROVOZNI-KONTROLA.md).

Dále samostatně: propojené testy kolektorů a obnovy, příprava náhledu převodu místní crew bez slučování identit, provozní integrace podle potvrzeného cíle. Později společně: správný dostupný projekt, serverové přístupy k DB/Storage, vzdálený vykonavatel/cíl a úschova klíče, retence/plán a skutečná obnova, konkrétní účty/oprávnění a mapování importu. Vše zůstává otevřené v [31](31-AKTIVACE-A-RUCNI-KONTROLY.md); nyní bez dotazů a bez automatického udělení přístupů.


## 2026-11-02 — první provozní moduly v aplikaci

IMPLEMENTED / synteticky ověřeno: úkoly a denní harmonogram v místním čase akce, zóny s explicitním pracovním kontaktem a orientačním plánem, ruční registrace závodníků se samostatným oprávněním a mobilní Moje služba. Editory otevíráme přímo pod řádkem. Auth a ročník sdílejí stávající crew; člen vidí vlastní přiřazení/úkoly, správce řídí přístup Registrace. Rozepsané údaje chrání navigace a ukládání používá plný fingerprint se stabilní identitou požadavku při opakování po chybě. Historický ročník je provozně readonly, přístup lze odebrat i v archivu.

Ověření:147/147 testů aplikace, úplný TypeScript, čistá instalace z lockfilu a produkční build prošly. [Evidence](operations-ui-verification.json). Nový browser/E2E průchod neproběhl, místní browser je vypnutý.

Toto je první funkční rozsah, nikoli dokončený Race Control nebo celé financování závodu. Registrace nemají automatickou banku, kapacity, přidělování čísel nebo neodsouhlasený import. Plán nemá skutečný uliční podklad/polohy. Samoobslužné potvrzení příchodu a dokončení členem crew zůstává otevřené; průběžná/offline synchronizace není implementovaná. Rozsah [30](30-PROVOZNI-MODULY.md), aktivace a ruční kontroly [31](31-AKTIVACE-A-RUCNI-KONTROLY.md).

Sdílený provoz ani úplné automatické zálohy nejsou aktivované. Migrace, konkrétní účty/granty, převod skutečné místní evidence, reálné OAuth, hosting a vzdálené zálohovací přístupy musí projít pozdější aktivací; uživatel požádal nyní práci nepřerušovat otázkami. Pracovní SQLite/historie zůstávají zachované.


Další otevřené pořadí: ověřit skutečný sdílený projekt a migrace/účty → řízený převod místní crew bez ztráty polí/historie → kolektory úplné zálohy, vzdálený vykonavatel a ověřená obnova → skutečná pravidla registrací, harmonogram a mapový podklad → společný desktop/mobil průchod. Konkrétní závislosti jsou v31; nic z toho není potvrzené mlčením. Následuje užší role vedoucího zóny, společné Moje práce a případná realtime/offline podpora.


## 2026-11-02 — šifrovaný zálohovací balíček a bezpečná obnova

IMPLEMENTED / synteticky ověřeno: knihovna `backup-bundle.js`, šest povinných inventářů, AES-256-GCM, kontrola SHA-256 a obnova pouze do nové soukromé složky. Patnáct testů ověřuje skutečné šifrování, poškození, úplnost, cesty, zákaz přepsání a úklid při I/O chybě bez odstranění cizích souborů. Testy jsou součástí běžného `npm test` a CI.

**Úplné automatické zálohy mimo tento počítač nejsou aktivované.** Chybí kolektory, přístup k úplnému databázovému dumpu a Storage, úschova klíče, vzdálený vykonavatel, důkaz vzdálené kopie, plán a ověření obnovy databáze. Rozsah [29](29-ZALOHY-IMPLEMENTACE.md), odložené aktivace [31](31-AKTIVACE-A-RUCNI-KONTROLY.md). Další nezávislá práce: provozní moduly; zálohovací integrace pokračuje podle dostupných přístupů.


## Sdílená crew — ověřený kód, aktivace odložená

- [x] Crew tabulky, soukromé odměny/audit, RLS a verzované idempotentní zápisy.
- [x] Auth, přehled/inline editace, cíle obsazenosti, oddělené formy a správa existujících členství; TypeScript/build a66 aplikačních testů.
- [ ] Dostupný správný projekt, skutečné migrace, účty/granty, víceuživatelský průchod a hosting.
- [ ] Řízený import místní crew se všemi zdrojovými poli a zachováním historie; žádné automatické slučování.
- [ ] Desktop/mobil a přístupnost v prohlížeči; nyní ověřeno SSR, nikoli skutečný browser.
- [x] Šifrovaný formát a bezpečná souborová obnova;15 testů.
- [x] Místní a PostgreSQL kolektory, šifrovaný koordinátor a syntetické ověření zpětného čtení.
- [x] Storage inventář/kolektor a propojené syntetické ověření;32 vlastních scénářů.
- [ ] Skutečný vzdálený adapter, plánovač/monitoring/retence a izolovaná obnova DB/Auth/příloh.
- [x] První provozní rozhraní, adaptéry a modely integrované do /crew;147 testů celé aplikace, TypeScript/build. Skutečný provoz není tím nasazený.

Vše potřebné k pozdějšímu ručnímu potvrzení v [31](31-AKTIVACE-A-RUCNI-KONTROLY.md).


## Potvrzené pokračování — 2026-11-02

CONFIRMED: uživatel zadal dokončit souhrny kategorií a navazující personální přehled, potom sdílení crew s účty a oprávněními, automatické úplné zálohy mimo počítač a následně úkoly/harmonogram, registrace závodníků, zóny/mapu a provozní mobilní pohled. Jde o skutečnou implementaci po ověřitelných celcích, ne pouhý návrh. Konkrétní totožnost účtů, rozsahy přístupů, cílové obsazení, pravidla registrací a provozní volby bez podkladů zůstávají k pozdějšímu potvrzení; nevyžadovat je jako podmínku nezávislé práce. Stávající skutečná evidence a historie se zachovávají. Podrobný sled a podmínky dokončení v [27](27-NAVAZUJICI-IMPLEMENTACE.md).

## Aktuální priorita uživatele — 2026-10-29

- [x] Přidat editovatelné a trvale ukládané sloupce PÁ (od–do), SO (od–do). [Zadání 26](26-CREW-PATEK-SOBOTA.md).
- [ ] Později uživatelsky projít rozložení časových sloupců; skutečné časy, směny a konkrétní data zůstávají k doplnění.

## Samostatná práce — 2026-10-29

- [x] Souhrny stavů zobrazených uložených záznamů v záhlaví kategorií 2027, i při sbalení. Implementováno 2026-11-02, 9 nových testů / 37 Node kontrol. [Zadání 25](25-CREW-STAVY-KATEGORII.md).
- [ ] Později vizuálně ověřit souhrny na desktopu a mobilu; místní browser byl při tomto kroku vypnutý.
- [ ] Později s uživatelem potvrdit čitelnost přehledu a potřebné počty/role/termíny pro skutečnou obsazenost. Počty záznamů nejsou počty unikátních lidí ani potvrzení personální připravenosti.

## Ruční potvrzení odložená uživatelem — 2026-10-28

**CONFIRMED:** uživatel výslovně odkládá vlastní kontrolu a společný průchod na později. Tyto body nejsou podmínkou další samostatné technické práce a nejsou schválené mlčením.

- [ ] Později společně projít nejasné identity/skupiny, opakovaná jména a zařazení. Soukromý návrh řádků je připravený místně.
- [ ] Později potvrdit skutečné termíny, účast, částky a barter/merch pro aktuální ročník.
- [ ] Později vyzkoušet CSV v používaném Excelu/tabulkovém editoru; desktopový Excel se při technických testech nespouštěl.
- [ ] Později potvrdit vzhled a pracovní průchody, konkrétní sdílení/oprávnění a další otevřené produktové volby. Do té doby je neuzavírat za uživatele.

## Dokončený samostatný celek — 2026-10-29

- [x] Dodat čitelný CSV export aktuálně filtrovaného uloženého přehledu, po jednotlivých ročnících, se všemi zdrojovými sloupci a ochranou textových hodnot pro čtení v Excelu. Bez zápisu do evidence nebo přenosu dat mimo zařízení.

## Pracovní přehled a snímky — 2026-10-28

- [x] Verzovat zkontrolované obecné zdroje místního pracovního přehledu se syntetickými ukázkami a izolovanými testy; bez provozních dat.
- [x] Ověřit a opravit atomické SQLite snímky po nezávislém review: 73 testů, souběh, I/O poruchy a obnova; [23](23-PRACOVNI-EVIDENCE-A-SNIMKY.md), Draft PR #19 navazující na #17.
- [x] Připravit místní návrh řádků k ručnímu posouzení bez změny záznamů; obsah nepatří do Git/modelového kontextu.
- [ ] Ručně projít identity, zařazení a skutečné domluvy; navazující sdílení a konkrétní oprávnění zůstávají samostatně otevřené.

## Nastavení vývojové spolupráce — samostatně zadaný krok 2026-10-28

- [x] Ověřit oba repozitáře a identitu, zachovat původní rozpracovanou kopii, připravit izolovanou větev.
- [x] Vytvořit/nainstalovat SVDT skill a vlastní runner, ověřit společný kapacitní guard, 15 hostitelských testů a dry-run.
- [x] Skutečný návrh → nezávislé review → připnutá oprava → nové review, 40 testů + 41 negativních kontrol; důkazy v [22](22-CODEX-CLAUDE-SPOLUPRACE.md), Draft PR #17.

## Organizace
- [ ] Potvrdit Mirka (?) jako Race Coordinatora + najít zálohu.
- [ ] Jindra (?) jako Vlasta +1; obsadit Vojta +1.
- [ ] Zástupy IZS Coordinator, Track Manager, Marshals Manager.
- [ ] Waste/Cleaning Manager.
- [ ] Production/Logistics Lead.
- [ ] Owner předání postaveného areálu.
- [ ] Owner kontroly naložení skladu/dodávek.
- [ ] Finální zařazení Crew Base.

## Race / safety
- [ ] Timekeeping Emergency Protocol s dodavatelem.
- [ ] Rerun/timing pravidla se svazem/rozhodčím.
- [ ] Záložní kamery start+cíl.
- [ ] Radio Protocol + radio-check.
- [ ] Aktualizace evakuačního plánu + feedback IZS.
- [ ] Weather/Crisis Protocol + thresholdy.
- [ ] Lost Child Protocol.
- [ ] Missing crew/rider postup.
- [ ] Go/No-Go checklist.
- [ ] Restart protocol.
- [ ] Incident reporting standard.
- [ ] Power/internet fallback.
- [ ] Rider uplift 2027.
- [ ] Jídlo/střídání/únava komisařů.
- [ ] Rozmístění komisařů i podle broadcast záběrů.

## Race Control
- [ ] Potvrdit Točírnu; ověřit power/internet/radio coverage.
- [ ] Equipment list + access rules.
- [ ] Race Control Assistant ano/ne.
- [ ] Check-in rytmus Vojta ↔ Race Coordinator.

## App architektura
- [ ] Finální ER diagram.
- [ ] Permissions matrix.
- [ ] Offline, audit log, notifications, file storage, import/export strategy.
- [ ] Prověřit Synology API.
- [ ] Map proof-of-concept.
- [ ] Multi-event scope do budoucna.

## Map
- [ ] Srovnat technologie + prototyp desítek vrstev.
- [ ] Mobile/desktop performance + offline cache.
- [ ] PDF print/export.
- [ ] Scan papírové mapy → AI návrh změn.
- [ ] Live Crew Tracking pravidla/souhlasy/retence.

## AI
- [ ] AI gateway + limity.
- [ ] Voice input, incident assistance, map proposals, weather, readiness briefing.
- [ ] Test před závodem + post-event evaluation.

## První implementace
### Partneři
- [ ] detailní schema, interní V1, Partner Portal, questionnaire, fulfillment, VIP QR, post-event report.
- [x] Detail interního modelu a UI/flow — `10-PARTNERI-MODEL-A-FLOW.md`.
- [x] Interní V1 + SQL migrace + oddělené demo + testy — `../event-app/`.
- [x] Filtrace dodaného Excelu a kontrola podkladů — `10-PARTNERI-IMPORT.md`.
- [x] Připojit Supabase a připravit admin přístup — uživatel potvrdil migraci, bootstrap a přihlášení.
- [ ] Dokončit live ověření Auth/PostgREST pro více rolí, hosting a automatické zálohy.
- [ ] Navazující externí portal/questionnaire/VIP QR/uploady/report. Souhrnná položka výše zůstává otevřená.
### Finance
- [x] Propojené lokální demo Partneři/Finance a model zkušebního flow — `11-FINANCE-MODEL-A-FLOW.md`. Sdílený backend zůstává otevřený.
- [ ] načíst Excel, schema plan/actual, faktury/přílohy/payment status, později Fio API.
- [x] Načíst všech šest listů dodaného rozpočtu, mapovat zdroje a převodní pravidla — `11-FINANCE-PODKLAD.md`.
- [x] Detailní implementační plán backendu, modelu a UI/flow — `11-FINANCE-IMPLEMENTACNI-PLAN.md` (2026-10-03). Návrh samostatných rolí a self-approval čeká na potvrzení; implementace zůstává otevřená.
- [ ] B0: potvrdit konkrétní finanční role, self-approval a význam částek podkladu.
- [ ] B1: finanční grant + položka/schválení + částečná úhrada + idempotence/audit v izolovaném prostředí.
- [ ] B2–B6: osobní platby/barter, opravy, soukromé doklady, import/export/obnova a akceptace podle plánu.
- [ ] Implementace, finanční oprávnění a ověřený import. Souhrnná položka zůstává otevřená.

## Další moduly

- [ ] **Odloženo na výslovný pokyn uživatele:** WhatsApp přihlášení / Twilio Verify. Klientský kód je připravený a vypnutý. Teď nekonfigurovat, neaktivovat ani nekupovat služby; vrátit se až na další pokyn. Podklady: `PRIHLASOVANI.md`.

- [ ] Denní obnovitelné zálohy aplikace, DB a příloh + CSV/XLSX, nezávislé úložiště, monitoring a ověřená obnova — `SPOLUPRACE-A-ZALOHY.md`.
- [x] Připravit předání Claude Code, společné instrukce a projektové skills — `HANDOFF-CLAUDE.md`.
- [x] Připravit ucelený Git commit aplikace, dokumentace a Claude handoffu; porovnat výchozí stav s GitHub `main` (2026-09-28).
- [ ] Další implementace předávat po malých změnách přes PR a review.

Personnel/Crew Portal; Riders/Registration; Suppliers; Zones; Tasks; Schedule; Brigády; Build Plan; Media Plan/Portal; Branding; Spectator app; Weather; Accreditation; Accommodation; Parking; Knowledge Base; Feedback; Post-event closeout.

Podrobně dodaný vs. zbývající rozsah: `IMPLEMENTATION-STATUS.md`.
