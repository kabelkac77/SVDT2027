# Stav implementace

## 24. prosince 2026 · Úplné načítání Partnerů

Klient načítá firmy, ročníkové záznamy, částky, faktury a pohyby po stránkách podle skutečného počtu vrácených řádků. Bez celkového počtu pokračuje do prázdné stránky. Při rozporu, opakování řádku nebo nedokončeném čtení po 1 000 stránkách nabídne opakování místo částečného výsledku.

Po obnově relace se faktury načtou po dokončení čtení základních údajů. Dočasná nedostupnost zachová rozepsaný doklad. Potvrzené zamítnutí přístupu na kterékoli stránce návrh zavře a při návratu oprávnění ho neobnoví.

Lokálně na fiktivních datech prošly typová kontrola, 12 cílených testů a šest scénářů v prohlížeči. Při limitu 250 se načetlo všech 501 záznamů. Změna čeká na samostatnou přejímku a nasazení.

## 9. prosince 2026 · Ochrana finančního rozsahu Partnerů

Na [kontrolu #110](https://github.com/kabelkac77/SVDT2027/issues/110) navazuje samostatná ochrana změn odpovědnosti. Předání, které se dotýká finančního rozsahu vázaného na svěřené partnery, potvrzuje správce stejného ročníku. Databáze vyžaduje oprávnění při uložení a klient předá srozumitelné vysvětlení. [Pravidla v Partnerech](70-PARTNERSKE-CASTKY.md).

Oprava prošla místními zkouškami se syntetickými účty. Po zamítnutí lze editor zavřít nebo pokračovat úpravou jiného pole. Provozní aktivace a případná změna práv účtů se schvalují samostatně.

Mobilní adresář prošel místními scénáři při šířkách 320 a 390 px, včetně vyhledání firmy, historie, filtru ročníku a návratu po přerušeném zápisu. Dne 9. prosince v době kontroly vracela [testovací adresa](https://svdtpribram.cz/aplikace-test/) HTTP 404. Průchod po skutečném přihlášení čeká na dostupnou instanci.

## 6. prosince 2026 · Adresář Partnerů v provozu na testovacím webu

Sdílená databáze má migraci adresáře. Na [testovacím webu](https://svdtpribram.cz/aplikace-test/) běží samostatní Partneři z commitu `ebb2950`. Úpravy evidence jsou opět povolené. Prošly obě obnovy databáze, kontrola stažených záloh, kontrola souborů webu a šest scénářů prohlížeče. Rozsah ověření a zbývající přejímku popisuje [záznam vydání](86-ADRESAR-A-HISTORIE.md#vydání-6-prosince-2026).

## 5. prosince 2026 · Adresář Partnerů ve vývoji

Na samostatné vydání Partnerů [107](https://github.com/kabelkac77/SVDT2027/pull/107) navazuje [adresář a historie spolupráce](86-ADRESAR-A-HISTORIE.md). Stav starší přípravy vydání níže je historický. Pracovní seznam 2027 není ověřeným výsledkem roku 2026. Přihlášení do dosavadní aplikace uživatel potvrdil.

Nová karta přidává výběr napříč roky, Neoslovený jako výchozí stav, kategorii, přehled skutečných plateb po vratkách a oddělený barter. Obsahuje samostatný postup pro soukromou kontrolu podkladů. Vývojová změna nebyla nasazena. Žádné přístupy, provozní záznamy ani historické částky se touto prací nezměnily. Crew má připravené navazující zadání. Místní zkoušky a podmínky vydání jsou v dokumentu 86.

## 5. prosince 2026 · Příprava samostatného vydání Partnerů

[Zkouška vydání a návratu](85-PARTNERI-VYDANI.md) prošla místně. Testovací web při kontrole odpovídal #99. Čtyři čtecí rozhraní partnerských financí nebyla přes Data API dostupná s očekávanými podpisy. Čeká se na kontrolu katalogu. Návrat k #99 po použití nových stavů omezuje zápisy. K nasazení ani změnám provozní databáze nedošlo.

## Partneři v9 po místní přejímce

[Přehled změn, výsledky přejímky a podmínky vydání](84-PARTNERI-V9.md). [Draft PR #105](https://github.com/kabelkac77/SVDT2027/pull/105) obsahuje změny Partnerů a jejich Plnění. Místní kontrola zahrnuje i statický export s fiktivními účty a údaji. Na testovací web se tato verze zatím nevydávala. Oproti vydání #99 je třeba ověřit databázovou kompatibilitu a připravit oddělené vydání s možností návratu.

## 4. prosince 2026 · Moje služba

[Popis a přejímka](83-MOJE-SLUZBA-NA-TELEFONU.md) pokrývají mobilní směnu, obnovu všech částí a návrat po výpadku v samostatné vývojové větvi #98. Provozní aktivace Crew zůstává otevřená. [Samostatné vydání vzhledu #99](https://github.com/kabelkac77/SVDT2027/pull/99) má základ z 29. listopadu. Stav zveřejnění je u tohoto PR.

## 2026-12-04 · Vývoj navazuje na kontrolu obnovy

Nezávislá kontrola [#90](https://github.com/kabelkac77/SVDT2027/pull/90) na `80e16c0` uzavřela tři opravy Crew. Na [#91](https://github.com/kabelkac77/SVDT2027/pull/91) na `46ec7b8` prošla opakovaná zkouška obnovy fiktivních dat v PostgreSQL 18.6. Inventář se v této verzi shodoval se všemi 45 aplikačními tabulkami po 18 migracích.

Pro [kartu #92](https://github.com/kabelkac77/SVDT2027/issues/92) přidává [Draft PR #94](https://github.com/kabelkac77/SVDT2027/pull/94) průběžné porovnání seznamu pro zkoušku obnovy s katalogem izolované databáze po plánovaných migracích. Test kontroluje běžné i oddílové tabulky ve schématech `public`, `svdt_partners` a `svdt_finance`. Při přidání dalšího aplikačního schématu je potřeba rozsah rozšířit. Auth a Storage se posuzují zvlášť.

Po opravě prošel TypeScript a 17 cílených testů. Při čtyřech nezávislých zkouškách na kopii dotazu kontrola vždy označila dotčenou tabulku. Postupně jsme položku vynechali, zdvojili, přidali neexistující tabulku a zařadili aplikační tabulku mezi platformní. Skutečný katalog, stažení a obnova provozní zálohy, práva a vydání zůstávají otevřené. [Aktuální rozdělení práce](HANDOFF-CLAUDE.md)

## 2026-12-03 · Příprava Crew k použití

Veřejný vstup Crew je dostupný. Neosobní kontrola téhož API vrátila HTTP 404 / PGRST202 pro role, směny i brigády. Kód rozlišuje opakování čtení, které zachová otevřený návrh, od vědomého zahození změn. Rozšířený katalogový dotaz běží v transakci jen pro čtení. Izolovaná zkouška PostgreSQL obnovila syntetický stav, oprávnění a vazby příloh. V obnovené databázi se ověřila slučitelnost s dalšími 18 místními SQL migracemi registrací. Skutečný katalog, obnova cíle, účty, práva a vydání zůstávají k potvrzení. [Postup, matice oprávnění a důkazy](82-PREJIMKA-A-AKTIVACE-CREW.md).

Po review PR #90 má načtení po uložení přednost před opožděným pokusem o čtení a úspěšné načtení odstraní staré hlášení nedostupnosti. Při přesunu osoby mezi kategoriemi zůstává otevřený detail s původní verzí pro kontrolu souběhu. Regrese zahrnují mobil 390 px, opožděnou odpověď i aktuální odebrání přístupu. [Průchody po review](82-PREJIMKA-A-AKTIVACE-CREW.md#opravy-po-nezávislé-kontrole).

Hostitelská zkouška PostgreSQL RP04 pokrývá aktuální katalog včetně směn, brigád a finanční historie. Do nové izolované databáze obnoví dump ze šifrovaného souboru, porovná řádky a oprávnění a znovu potvrdí uložený syntetický požadavek bez vedlejšího zápisu. V balíčku ověří i vazbu fiktivní přílohy. [Opakovatelná přejímka obnovy](46-IZOLOVANY-POSTGRES-SOUBEH-A-OBNOVA.md#opakovatelná-obnova-současného-crew-a-rozpočtu).

## Obnova přihlášení při dočasné chybě nebo vypršení

Společný klient znovu čte po chybě času vydání tokenu a při skutečném vypršení obnovuje přihlášení. Po odmítnuté obnově zůstává návrh v otevřené záložce a je znovu dostupný po přihlášení stejným účtem. Druhý účet předchozí návrh nepřevezme. Syntetická přejímka pokrývá čtení Partnerů a Crew, souběh obnovy i rozepsaný zápis. Ověření příčiny na používané instanci a provozní vydání jsou samostatné kroky. [Příčina, pracovní průchod a přejímka](81-OBNOVA-PRIHLASENI.md).

Oprava po review #89 zachovává rozepsanou nebo nejistě uloženou fakturu během obnovy přihlášení a opětovného ověření zápisu. Nový doklad po časové chybě a úprava po vypršení relace prošly na fiktivních datech. U každého vznikl jediný záznam historie. Po odebrání práva zápisu aplikace rozepsaný návrh zahodila. [Regrese faktur](81-OBNOVA-PRIHLASENI.md#faktura-po-obnově-přihlášení).

## 2026-12-03 · Přehledy a rychlé úpravy Partnerů

Oprava po review PR #88 ověřuje původní zápis ještě před uložením novějšího návrhu, použije aktuální verzi pro jiné otevřené pole a zachová jeho návrh i při přepnutí do Historie. Regrese používají izolovanou databázi na mobilu 390 px a na desktopu. [Průchody po review](80-PREHLEDY-A-RYCHLE-UPRAVY.md#opravy-po-review-pr-88).

**Zrušit** a **Escape** po ztraceném potvrzení pouze načítají aktuální záznam. Při výpadku nebo nepotvrzené verzi zůstává formulář otevřený. Opětovné otevření po úspěšném zrušení začne na skutečně uložené hodnotě. [Regrese rušení](80-PREHLEDY-A-RYCHLE-UPRAVY.md#zrušení-po-ztraceném-potvrzení).

Vývojová větev přidává barevný režim, třířádkové poznámky, podbarvení stavů, sloupec **Další krok** a úpravy v detailu bez překlopení do velkého formuláře. Rozlišuje výpadek rozhraní Crew a účet bez dostupného ročníku. Veřejný testovací vstup Crew vrací HTTP 200. Předaná kontrola sdíleného `crew_role` skončila HTTP 404 / PGRST202 a překážka zůstává provozní. [Přejímka a pořadí zprovoznění](80-PREHLEDY-A-RYCHLE-UPRAVY.md).

## 2026-12-03 · Brigády během roku

Oprava přesunu v PR #87 vyžaduje novou odpověď a odmítá staré formuláře. Datum a čas jsou po evidenci skutečné účasti nebo hodin uzamčené, poznámku lze upravit. Při přejímce v prohlížeči prošly současně otevřené formuláře organizátora a člena na 390 px, ztracené potvrzení přesunu a nové potvrzení termínu. V dočasném PostgreSQL 18.6 prošly oba směry souběhu přesunu se zápisem účasti. [Pravidla a přejímka přesunu](79-BRIGADY-BEHEM-ROKU.md#oprava-přesunu-v-pr-87).

Brigády mají samostatnou ročníkovou tabulku termínů a účastníků i vlastní mobilní přehled nad společnými osobami Crew. Oprava na 4,25 h po ztrátě potvrzení se započítala jednou. Druhá brigáda, závodní směna a finance se nezměnily. Prošly TypeScript, 328 aplikačních a databázových testů, 58 scénářů Playwright a souběh úprav v dočasném PostgreSQL 18.6. Sdílené vydání čeká na schválení databáze, migrace a práv a ověření úplné obnovy. [Průchod a výsledky](79-BRIGADY-BEHEM-ROKU.md).

## 2026-12-02 · Personál, směny a obsazení

V novém přehledu **Směny a obsazení** lze definovat páteční a sobotní směnu a samostatně potvrdit přidělení. Omezený vedoucí obsadí vlastní skupinu, člen uvidí vlastní směnu v mobilní službě. Prošly TypeScript, 324 aplikačních a databázových testů, 53 scénářů Playwright a souběžný zápis v dočasném PostgreSQL 18.6. Sdílené vydání čeká na schválení databáze, migrace a práv a ověření úplné obnovy. [Postup a výsledky](78-PERSONAL-SMENY-A-OBSAZENI.md).

Po review PR #86 je ověřené znovupotvrzení po změně času směny, načtení po prvním výpadku přímo z **Moje služba** a odstranění odebraného kolegy ze seznamu po návratu do aplikace. Oprava samotných pokynů potvrzení zachová. Prošly TypeScript, 325 aplikačních a databázových testů, 56 scénářů Playwright a střet přesunu se starým potvrzením v dočasném PostgreSQL 18.6. [Regrese a migrace](78-PERSONAL-SMENY-A-OBSAZENI.md#opravy-po-review-pr-86).

## 2026-12-02 · ruční rozpočtové položky

Rozpočet má první editovatelnou tabulku samostatných příjmů a výdajů. Je založená na stejných ročníkových položkách jako partnerské příjmy. Přístup k samostatným položkám používá výslovný finanční grant. Prošly TypeScript, 322 aplikačních a databázových testů, 35 scénářů Playwright a souběžný zápis v dočasném PostgreSQL 18.6. Provozní vydání čeká na schválení databáze, migrace a práv a ověření obnovy. [Postup a výsledky](77-RUCNI-ROZPOCTOVE-POLOZKY.md).

Po review PR #85 je při prvním výpadku ručního Rozpočtu dostupná akce **Načíst znovu**. Izolované prohlížečové testy ověřily obnovení existující položky u účtu s partnerskými příjmy i bez nich. Po odebrání grantu samostatné finanční údaje zmizely. [Průchod po výpadku](77-RUCNI-ROZPOCTOVE-POLOZKY.md#první-výpadek-načtení-po-review-pr-85).

## 2026-12-01 · partnerské platby, barter a Rozpočet

Partneři i Rozpočet zapisují do pohybů stávající ročníkové položky. Izolovaný průchod ověřil 12 000 Kč přijatých, 5 000 Kč v barteru a doplatek 18 000 Kč i po přiřazení k faktuře. Ověřené jsou také vratka, neoceněný barter, výpadek po zápisu, omezené účty, dva ročníky stejné firmy a mobil 390 × 844. Souběžné zápisy prošly také v samostatném PostgreSQL 18.6. Sdílené vydání čeká na schválení cíle, grantů a obnovy. [Přejímka a migrace](76-PARTNERSKE-PLATBY-A-BARTR.md).

Po review PR #84 je ověřené opakování jediné platby 12 000 Kč po výpadku finančního detailu, automatické zobrazení nové firmy i příjmu z druhé relace v otevřeném Rozpočtu a načtení aktuálních 3 000 Kč po konfliktu přiřazení před vědomým uložením 4 000 Kč. Kontroly pokryly odebrání finančního grantu, jediný audit při opakování a zachování celkového příjmu po změně přiřazení. Prošly TypeScript, 320 aplikačních a databázových testů a 31 scénářů Playwright. [Opravy po review](76-PARTNERSKE-PLATBY-A-BARTR.md#opravy-po-review-pr-84).

Doplněná regrese v PR #84 ověřila opakování původního zápisu 12 000 Kč po současném výpadku přehledu i detailu Rozpočtu. Po úplné obnově čtení se potvrdila jedna platba a jeden audit. Samostatný shodný převod se uložil jako další platba a odebrání grantu skrylo finance. Prošly TypeScript, 320 aplikačních a databázových testů a 32 scénářů Playwright.

Stejnou ochranu pokrývá regrese pro **Partneři → Kč** při návratu do záložky během výpadku. Ověřila jedinou platbu 12 000 Kč s jediným záznamem v historii, možnost zadat druhý shodný převod a skrytí financí po odebrání grantu.

## 2026-12-01 · stavy a mobilní seznam Partnerů

Implementováno a ověřeno na fiktivních datech. Partneři mají šest stavů, výchozí filtr skrývá odmítnuté a telefon zobrazuje kompaktní seznam s přístupem k rozšířené tabulce. Ročníkový zápis má kontrolu verze a bezpečné opakování. Uzavřená spolupráce uchová domluvená plnění, doklady a částky. [Průchod, migrace a návrat webu](75-PREDANI-SOL-6-2.md#ověření-první-karty).

Po review Draft PR #83 je opravené obnovení zakládání firmy po ztrátě odpovědi. Playwright s izolovaným PGlite po změně poznámky ověřil jednu firmu, jeden záznam v ročníku a poslední verzi poznámky. Mobilní sady ověřily výběr ve všech třech filtrech při 390, 480, 500 a 600 px a na 390 × 844 oba souhrny Financí i první firmu před posunem. Místní výsledek opravy je TypeScript, 9 databázových testů a 26 scénářů Playwright. [Opravy po review](75-PREDANI-SOL-6-2.md#opravy-po-review-pr-83).

Doplněno opakování po ztraceném odmítnutí duplicitního IČO. Po potvrzeném odmítnutí při opakování klient uloží opravené IČO ze stejného formuláře. Izolované testy ověřily jedinou novou firmu s opraveným IČO a původní poznámkou i zachování jediného původního partnera při ztracené odpovědi o úspěchu. Prošly TypeScript, 9 databázových testů a 27 partnerských scénářů Playwright.

Sdílený web a provozní databáze čekají na samostatnou přejímku a schválené vydání.

## 2026-12-01 · výchozí stav pro vývoj v Sol 6.2

Větev `codex/partneri-rocnik` obsahuje místní dodávky ročníkových změn, částek a faktur. Doklady o ověření patří k příslušným verzím níže. U předchozího [Draft PR82](https://github.com/kabelkac77/SVDT2027/pull/82) byla 1. 12. na `798a88d` ověřena dokončená kontrola `app` s výsledkem SUCCESS. Dřívější běhy na tomto základu zaznamenaly nativní pád V8. Příčina zůstává otevřená. Novou kontrolu eviduj vždy u odpovídajícího SHA.

Nová dodávka má připravenou [kartu stavů a mobilního seznamu Partnerů](75-PREDANI-SOL-6-2.md). Toto předání mění dokumentaci. Sdílená aktivace částek, faktur a Crew, ruční Brigády, úplný Rozpočet a ověření vzdálené obnovy zůstávají otevřené.

## 2026-11-30 — fakturace Partnerů

Místní verze eviduje faktury přímo v tabulce Partnerů. Dva přihlášené testovací účty ověřily vytvoření, storno, konflikt, bezpečné opakování po ztrátě odpovědi a čtení podle ročníku. Proběhla místní obnova včetně obou dokladů a jejich auditu. Aktivace na sdíleném cíli čeká. [Evidence a přejímka](71-PARTNERSKE-FAKTURY.md).

## 2026-11-29 — finanční částky Partnerů

Lokálně lze zadat, změnit a vyprázdnit odhad i potvrzenou částku. Přihlášený průchod statickým exportem ověřil uložení, konflikt a bezpečné opakování po ztrátě odpovědi. Izolovaná obnova zachovala finanční hodnoty, granty a audit. Nasazení na sdílený cíl čeká. [Přejímka a hranice dodávky](70-PARTNERSKE-CASTKY.md).

## 2026-11-29 — přihlášené účty a souběh v Partnerech

Dva fiktivní účty prošly místním statickým webem přes Supabase Auth a PostgREST. Databáze potvrdila souběžné úpravy, odmítnutí zápisu čtenáře a autorství všech pěti uložených změn. Opravené ukončení partnerského pracovního pohledu při změně účtu zahodí rozepsané údaje. Prošlo 33 prohlížečových scénářů pro Partnery, přihlášení a obnovu hesla. Provozní nasazení čeká na samostatný krok. [Výsledky přejímky](69-ARCHITEKTURA-A-AKCEPTACE.md).

## 2026-11-29 — Partneři a ročníkové zápisy

Lokálně implementováno oddělené ukládání ročníku a společného profilu v tabulce, detailním formuláři, demu a databázové funkci. Prošlo 312 aplikačních a databázových testů, 15 partnerských scénářů v prohlížeči, kontrola TypeScriptu a statický export včetně průchodu na šířce 390 px. Ve dvou souběžných transakcích v izolovaném PostgreSQL prošly zápisy stejné firmy v různých ročnících. Migrační stav skutečného cíle zůstává neověřený. [Architektura a akceptace](69-ARCHITEKTURA-A-AKCEPTACE.md).

## 2026-11-29 — testovací web68

Na výslovný pokyn uživatele nasazeno rozhraní na **https://svdtpribram.cz/aplikace-test/**, odděleně od veřejného WordPressu. Statický export, označení testu, HTTPS a zákaz indexace ověřené; lokální i vzdálený anonymní browser průchod prošel. **Backend a účty jsou společné s místní aplikací, zápisy mění stejná data**, upozornění je viditelné na všech stránkách. Žádný skutečný import, DDL/grant, změna DNS/tarifu, automatická záloha ani merge. [68](68-TESTOVACI-WEB.md). Později: vlastní přihlášení/role, návrat z obnovovacího e-mailu na novou cestu, crew aktivace31/45 a případná izolovaná testovací DB; Finance jsou stále demo. Střídavé pozadí tabulek a crew osob doplněné bez změny dat.

## 2026-11-29 — Partneři: řazení a vícečetné filtry67

Podle aktuálního požadavku dokončené šipky ↑/↓ u všech14 sloupců a kompaktní zaškrtávací filtry Stav/Owner/Další kontakt s Vše/Nic, více hodnotami a resetem. První sloupec při posunu zůstává viditelný. Prázdné sloupce se nedoplňují smyšlenými financemi. Současně ošetřená chyba body atributů rozšíření prohlížeče; vnořené chyby se dál hlásí. [67](67-PARTNERI-RAZENI-A-FILTRY.md). Prošlo14 browser,310 app/DB, typecheck/build; živá společná kontrola a účty dále31. Bez skutečných zápisů/importu/DDL/grant/merge/deploy.

## 2026-11-29 — obnova hesla66

Doplněné Zapomenuté heslo v Partnerech i crew, žádost e-mailem, bezpečný kořenový recovery callback a formulář nového hesla s ověřenou relací, potvrzením a ochranou souběhů. Žádné vytváření účtu/grantu nebo rozšiřování návratových adres; stávající Site URL zůstává. [66](66-OBNOVA-HESLA.md). Přesné místní výsledky a hranice v66; živé odeslání/doručení/změna hesla odděleně v neveřejném záznamu. Přístupový krok se dokončuje před společnou kontrolou Partnerů. Nové priority Partneři → Crew → Rozpočet/finance platí.

## 2026-11-29 — aktuální priority a společná ruční kontrola

Výslovný aktuální pokyn uživatele určuje tři hlavní moduly: **1. Partneři, 2. Personál / Crew, 3. Rozpočet / finance**. Toto pořadí nahrazuje starší prioritu Crew → sdílení → ostatní provozní moduly jako výchozí plán další práce a společné kontroly. Úkoly/harmonogram, závodníci, zóny/mapa a další provozní rozšiřování jsou nyní vedlejší backlog; hotová práce se zachovává. Sdílené přihlášení, oprávnění, ochrana dat a zálohy jsou společné nutné závislosti tří modulů.

Kontrola probíhá s uživatelem po jednom bodu. Lokální vstup aplikace /crew se zobrazuje, skutečné přihlášení dosud neověřené. Uživatel se přihlásil do Supabase dashboardu a zahájil obnovení pozastaveného projektu. Po přechodných stavech Coming up / Restoration in progress je nyní dokončení obnovy přímo v dashboardu ověřeno stavem Healthy; Auth settings vrací HTTP200 (e-mail zapnutý, Google/Apple/Facebook vypnuté). Partneři jsou otevření na místní kořenové adrese aplikace s přihlašovacím formulářem, bez chyby dostupnosti. Další krok: uživatel zadá vlastní přihlašovací údaje přímo v aplikaci, pak ověřit účet, dostupné ročníky a základní seznam Partnerů. Úspěšné uživatelské přihlášení, role, nasazené migrace a dostupnost samotných modulových dat dosud tímto krokem neověřené. Žádný grant, migrace, import nebo nasazení tímto záznamem neprovedené. Finance ve sdílené evidenci zůstávají návrhem k implementaci, zatím fungují pouze v demu; crew odměny nejsou celý rozpočtový modul.

## 2026-11-29 — členství crew a ochrany správců65

Dokončeno21 syntetických browser scénářů CMB01–21 pro nové/existující členství, role a finanční grant, posledního/zděděného správce, archiv, konflikt, nejasný výsledek/retry, dirty guard, soukromý adresář501 členství, dvojí submit a ztrátu přístupu. Tři nové databázové regrese provádějí původní SQL v PGlite: vypnutý/cizoročníkový správce není nástupce; zděděný správce s/bez explicitního řádku je chráněný bez audit/receipt vedlejšího účinku; povolené sebeodvolání a zákaz správy pro finančního koordinátora. [65](65-CREW-CLENSTVI-A-OCHRANY-SPRAVCU.md), [evidence](crew-membership-verification.json).

Nová runtime chyba se v tomto bloku nepotvrdila; runtime, payloady, práva a8 migrací zůstávají beze změny. První browser běh16/19 prošel; tři chybné exact-text aserce nezohlednily tlačítko obnovy uvnitř alertu a byly opravené v testu. Rozšířená sada21/21 prošla. Úplné výsledky ověření viz65/evidence; CI přidává samostatný CMB krok. Browser používá fiktivní HTTP autoritu, PGlite původní SQL; živé JWT/OAuth, skutečné oddělené účty a serverový souběh nejsou tímto prokázané.

31/45 na později: cílové HTTPS prostředí/účty, skutečné role a finanční rozsahy včetně Vlasty, živé G04/G06/G07, iPhone/Safari/VoiceOver a společný UX průchod. Zděděný správce bez explicitního crew řádku není automaticky přidáván do adresáře ani odhadován na klientu; zákaz změny rozhoduje server. Případné zobrazení původu role a souhrnu účinných práv zůstává návrhem k pozdější kontrole. Žádný skutečný účet/grant/import/DDL/merge/deploy nebo Claude, soukromé podklady ani4 temporaries54 nečtené. Další neblokovaná práce: klávesnice/fokus a mobilní přehlednost stávající správy crew a formulářů členství/kategorií, bez změny provozních pravidel.

## 2026-11-28 — souběhy crew formulářů a relace64

Dokončených15 CFS01–15 pro vzájemné zámky rosteru/odměn/kategorií, dvojí odeslání ve stejném browser kroku, nejasný finanční výsledek/retry/konflikt, odvolání čtení/financí a změnu účtu/logout během zápisu. Pozdní odpověď starého účtu neodemkne nový zápis ani nevymaže nový draft; syntetický callback stejné identity pending práci nezruší. [64](64-CREW-SOUBEHY-FORMULARU-A-RELACE.md), [evidence](crew-session-verification.json).

Reprodukovaná chyba ve3 async formulářích (odměna, kategorie, přístup člena): rodič druhý zápis bezpečně odmítl, ale druhý handler předčasně vyvolal falešné selhání a lokálně ukončil saving, zatímco první požadavek běžel. Přidaný synchronní useRef zámek před onSave a kontrola disabled; validace je před převzetím zámku, uvolní jej až vlastní finally.12 řádků runtime změny, data/payload/práva/parent guardy/SQL neměněné. Prošlo90 browser scénářů (15 CFS+75 předchozích),299 app/DB, typecheck a build; viz64/evidence.

31/45 později: skutečné oddělené účty/JWT/RLS/OAuth/HTTPS, reálná expirace/token refresh/revokace během transakce, Safari/iPhone/VoiceOver a společná kontrola finančních/oprávňovacích scope. Syntetická session, HTTP cache/verze a modelovaný receipt člena nejsou skutečný grant nebo autorita.8 migrací zachované, Python313/realPG/export/RX01 baseline58/55. Bez dotazů, skutečných podkladů/importu/DDL/grant/deploy/merge nebo Claude;4 temporaries54 zachované. Další neblokovaná práce: browser správa členství/oprávnění a bezpečné odmítnutí změny posledního/zděděného správce.

## 2026-11-28 — hlavní evidence crew browser63

Dokončených18 CRB01–18: kategorie/sbalování a barevné pruhy, statusy a cíle bez záměny řádků za osoby, PÁ/SO doslova včetně explicitního smazání, kontakty pouze v detailu pod řádkem, přesun kategorie až po uložení, nový řádek, dirty guardy, filtry, oddělené odměny/barter/merch, readonly2026/člen, konflikty/retry, mobil390px, správa kategorií a501 řádků. [63](63-CREW-HLAVNI-EVIDENCE-BROWSER.md), [evidence](crew-roster-browser-verification.json).

Reprodukovaná chyba CRB15: bare HTTP403 při crew_write ponechal detail s kontaktem a draft. Crew adapter nyní normalizuje401/403 a42501 jako ztrátu přístupu na všech čtecích/zápisových hranicích; workspace existující clearProtected použije správně. Přesně pojmenované ochrany archivu/posledního/zděděného správce zůstávají zachované jen při zápisu, čtecí403 a401 vždy znamenají ztrátu přístupu.4 nové HTTP regrese pokrývají40 kombinací plus doménové/ostatní chyby. Prošlo75 browser scénářů (18 CRB+57 předchozích),299 app/DB, typecheck/formát/build; viz63/evidence. Model/práva/SQL a8 migrací neměněné.

Browser běží výhradně nad fiktivní Auth/HTTP službou s modelovanými verzemi/cache, nikoli skutečným personálem nebo živým serverem.31/45 později: skutečně oddělené účty/HTTPS/JWT/RLS/OAuth, společný průchod kategoriemi/PÁ/SO/odměnami, iPhone/Safari/VoiceOver a provozní obnova/aktivace. Produktové41/42 a Vlastův finanční rozsah zůstávají otevřené. Python313/realPG/export/RX01 baseline58/55, žádný skutečný import/DDL/grant/deploy/merge nebo Claude,4 temporaries54 zachované. Další neblokovaná práce: browser hraniční souběhy crew formulářů/odměn a změny relace během ukládání. Bez dotazů nyní.

## 2026-11-28 — klávesnice a mobilní čitelnost62

Opravená správa fokusu stávajících provozních modulů30: po otevření do prvního pole (readonly do pojmenované skupiny), po zavření zpět na původní řádek/tlačítko/bod v SVG. Po uložení a změně verze se vrátí do naposledy upravovaného pole, vědomé přepnutí pohledu ponechá fokus na nové navigaci. Seznamové spouštěče oznamují rozbalení a vazbu na detail. Konflikt/denial zaměří bezpečnou chybu; chybná částka zaměří konkrétní pole s aria-invalid/describedby. [62](62-PROVOZ-KLAVESNICE-FOKUS-A-MOBIL.md), [evidence](operations-accessibility-verification.json).

První skutečný browser běh:9 ze12 počátečních scénářů selhalo na fokusu/semantice; úzké obrazovky a základní viditelný fokus již procházely. Po opravě14 OPK01–14 prošlo včetně doplněného bezpečného retry a přepnutí pohledu. Mobilní CSS drží formulář uvnitř detailu, používá16px vstupy a44px nativní tlačítka, na320px se Harmonogram neláme uprostřed slova. Stávající SVDT/Exo, data, práva a ukládání zůstávají. Prošlo57 browser scénářů (14 OPK+20 OPB+11 OPC+12 HUI),295 app/DB, typecheck a build; viz62/evidence.

Na později31/45: skutečný iPhone/Safari/VoiceOver, externí klávesnice, zvětšení textu/zoom a čitelnost ve skutečných podmínkách, společná UX kontrola a živé účty/HTTPS/JWT/RLS/OAuth. Chrome s viewportem320/390px není mobilní nebo čtečková certifikace. Produktové volby41/42 a dlouho otevřené pohledy zůstávají otevřené;8 migrací beze změny, Python313/realPG baseline58/55. Bez dotazů, skutečných podkladů/importu/DDL/grant/deploy/merge nebo Claude. Další neblokovaná práce: browser akceptace hlavní sdílené evidence crew (kategorie, PÁ/SO, inline úpravy a oprávnění).

## 2026-11-28 — souběhy a návrat po přerušení61

Dokončená další syntetická browser sada:11 OPC01–11 pro dva otevřené editory úkolů/zón/registrací, konflikt a vědomé obnovení, skutečně přerušený browser transport před/po modelovaném commit, přesné opakování a změnu draftu po nejasném výsledku. Hard reload vyvolá beforeunload; externí odhlášení odstraní soukromý draft a nový login začne čistě. Pozdní potvrzení i denial starého účtu neovlivní novou práci. [61](61-PROVOZ-SOUBEHY-A-NAVRAT-PO-PRERUSENI.md), [evidence](operations-recovery-verification.json).

V tomto bloku nebyla zjištěna další runtime chyba; změny jsou pouze testy/fixture/CI/dokumentace. Fixture má explicitně volitelnou kontrolu verzí a sdílený stav dvou oken stejné syntetické session; cached replay předchází version check, nový stale požadavek dostane409. Není to PostgreSQL, skutečná JWT autorita ani dvě samostatně přihlášené osoby. Prošlo43 browser scénářů (11 OPC+20 OPB+12 HUI),295 app/DB, typecheck a build. CI nově spouští OPC samostatným krokem po OPB.

Na později31/45: skuteční odlišní uživatelé/HTTPS/JWT/RLS/OAuth/iPhone, serverový souběh/revokace, ztracené spojení a obnovení v potvrzeném projektu, politika dlouho otevřené obrazovky a produktové volby41/42. Draft se po výslovně potvrzeném reloadu neobnovuje a neukládá do browser storage; offline workflow se neslibuje.8 migrací i celý runtime beze změny, Python313/realPG/RX01 jsou baseline58/55. Bez dotazů, skutečných podkladů/importu/DDL/grant/deploy/merge nebo Claude. Další neblokovaná práce: klávesnice/fokus a úzké obrazovky stávajících provozních pohledů.

## 2026-11-28 — browser akceptace provozu60

Dokončený syntetický průchod stávajícími moduly30: Moje služba, úkoly, harmonogram, registrace a zóny/plán.20 scénářů OPB01–20 ověřuje mobil, oddělená práva, archiv, rozepsané údaje, verze, uložení/obnovu, pozdní odpovědi po změně ročníku/účtu i stránkování501 úkolů. [60](60-PROVOZNI-MODULY-BROWSER-AKCEPTACE.md), [evidence](operations-browser-verification.json).

Browser skutečně odhalil chybu: nestrukturovaný HTTP403 při zápisu ponechal načtené kontakty a draft. Opravený adapter převádí HTTP401/403 na ztrátu přístupu ve všech čtecích/zápisových bodech, takže existující workspace data i draft vyčistí. Ostatní chyby zachovávají možnost opakování; raw detail se nezobrazuje. Dvě nové adapter regresní zkoušky zahrnují28 kombinací hranice/status/tělo.295 app/DB,20 provozních+12 history browser scénářů, typecheck a build prošly. CI má samostatný provozní krok vedle12 history scénářů.

Živé OPB/HUI/JWT/RLS/OAuth v potvrzeném projektu nadále **NEPROVEDENO**. Fiktivní HTTP smlouva není databázová autorita, skutečný iPhone nebo souhlas s produktovými pravidly. Společný mobil/desktop průchod, pravidla registrací41, mapa/kontakty a příchod/hotovo42, dlouho otevřené obrazovky a Vlastův finanční rozsah zůstávají31/45 na později bez dotazů.8 migrací beze změny; Python313/skutečný PG/RX01/obnova jsou baseline58/55. Žádný skutečný import, DDL, grant, deploy, merge nebo Claude. Další neblokovaná práce: browser souběhy dvou editorů a návrat po přerušené relaci na existujících modulech, bez nových provozních pravidel.

## 2026-11-28 — historie crew pod řádkem implementovaná59

Dokončená44: správce uloženého člověka/skupiny v2027 rozbalí „Původ a historie“ přímo v detailu pod stejným řádkem. Nejprve jen metadata, původní obsah až po explicitním zdroji; žádný prefetch, zápis nebo převzetí údajů. Zachované původní sloupce, přesný content text, NULL/0/false/prázdný řetězec a rozdíl mezi původním2027/navázaným2026. Jiný ročník/demo/nesprávce/neuložený řádek historii neodemkne.

Typovaný adapter váže odpověď na přesný ročník/roster/package i zdrojová metadata. Abort i nezávislá generace chrání před pozdní odpovědí; zavření/změna účtu či kontextu/unmount vyčistí obsah. Denial včetně nestrukturovaného HTTP403 vymaže metadata i detail; error není prázdná historie a nic nepřepíná do dema. Žádné ukládání historických podkladů do storage/URL/logů, žádné vykonávání HTML nebo instrukcí.

**Prošlo293 app/DB včetně12 nových unit/adapter/SSR kontrol,12 syntetických browser scénářů HUI01–12, typecheck/build a vizuální desktop/mobil kontrola.** Browser ověřil i nezrušitelnou starou odpověď, změnu účtu mezi okny, úzký mobil a rozepsaný formulář bez jediného write. CI nově zahrnuje12 history browser scénářů na fiktivních datech s WhatsApp vypnutým. [59](59-CREW-HISTORIE-POD-RADKEM-A-OVERENI.md), [evidence](crew-inline-history-verification.json).8 migračních SHA nezměněno. Python313 a skutečný PG export/RX01/obnova jsou baseline58/55, ne nové běhy tohoto UI bloku.

Živé HUI účty/JWT/RLS v potvrzeném projektu stále **NEPROVEDENO**, zůstávají31/45; syntetický browser není živé přihlášení nebo aktivace. Texty/umístění a společný desktop/mobil průchod na později bez dotazů, stejně dlouho otevřená obrazovka/reautorizace, skutečné OAuth/Storage/backup/obnova/aplikovaná8. migrace a výslovný importní krok. Další neblokovaná práce: syntetická browser akceptace existujících provozních modulů30 (Moje služba/úkoly/harmonogram/registrace/zóny), bez vymýšlení nových pravidel. Žádné skutečné podklady/import/DDL/grant/deploy/merge nebo Claude.

## 2026-11-28 — úplný soukromý export připravený58

Přímo Codexem dokončený operátorský exportér `crew_import_export.py`: předchozí stav nebo stav po explicitním requestId+actorId. V jedné READ ONLY / REPEATABLE READ transakci čte úplné link/package metadata včetně source_history_id a po převodu také skutečný uložený plán, receipt a přesný source_text. Původní serverový fingerprint nepřepočítává. Žádné SET ROLE/JWT/granty/importní RPC; připojení musí mít předem samostatně potvrzenou identitu a čtecí oprávnění.

Soukromé výstupy pouze pod ignorovanou .local, adresáře0700 a soubory0600, atomic publication bez přepsání; hesla/config obsah se nevypisují. Artefakt i návratový stav mají authorityVerified/applyReady/cutoverReady:false. [58](58-CREW-SOUKROMY-EXPORT-A-OVERENI.md), [evidence](crew-private-export-verification.json).19 nových scénářů,313 hostitelských,19 exportních i při Python -O,281 app/DB/typecheck/build prošly. Skutečný psql/PostgreSQL18.6 export před/po i navazující checker prošly1/1, snapshot30 relací při obou čteních beze změny, vlastní kontejner/volumes/jednorázové přístupy uklizené. PGlite používá skutečný generovaný exportní SQL. Osm migrací beze změny.

**Další neblokovaná implementace:44 inline historie crew a12 browser scénářů.** Na později31/45: review55–58, potvrdit skutečný projekt/DB/uživatele, předem dostupnou admin session a privilegovanou čtecí službu, TLS/konfiguraci a práci se soukromými exporty. Běžný authenticated účet cache requestů číst nesmí; tento nástroj mu nedává grant ani jiný přístup. Skutečná vzdálená záloha/klíč/obnova/OAuth/Storage/browser a výslovná aktivace zůstávají otevřené. Bez dotazů, skutečných podkladů/importu/DDL/grant/deploy/merge nebo Claude.

## 2026-11-28 — kontrola převodu crew implementovaná57

Přímo Codexem dokončený čistý `verify_import` podle39 s parserem43. Porovnává přesný zdroj a plan hash, potvrzení importu, předchozí/následný stav lidí/odměn a původních vazeb, včetně nezměněnosti ostatních řádků a metadat. Výsledek obsahuje jen ID/názvy odlišných polí a trvalé ruční brány; **comparisonMatches nikdy neznamená authorityVerified/applyReady/cutoverReady**.

Původních26 pending scénářů přesunuto beze změny a skutečně prošlo, dalších9 hraničních také. Celkem294 hostitelských testů,60 kontrol parseru/checkeru i při Python -O,281 app/DB, typecheck a build prošly. Propojený test používá skutečný syntetický PGlite import, serverový receipt/otisk a byte-for-byte readback uloženého zdroje; zachytí rozdíly NULL/0/historie i změnu bytes. [57](57-CREW-KONTROLA-PREVODU-A-OVERENI.md), [evidence](crew-verify-import-verification.json). Všech8 migrací beze změny, samostatný skutečný PG/RX01 je baseline55, ne nový běh.

**Nově doložená mez exportu:** běžný crew_import_target_preview neobsahuje source_history_id a checker jej správně odmítne. Zkušební úplný export čte skutečné link metadata v jednom SQL snapshotu; nedoplňuje je z plánu a serverový otisk nepřepočítává. Samostatný provozní exportér je další technický backlog, nikoli hotová živá integrace. Potom44 inline historie a společná uživatelská kontrola. Přístupy/OAuth/Storage/úplná vzdálená obnova a aktivace nadále později31/45, bez dotazů. Žádný skutečný import/DDL/grant/deploy/merge, Claude nepoužitý.

## 2026-11-28 — parser přesného plánu dokončený56

Přímo Codexem dokončený [parser43](43-CREW-KONTROLA-VALIDACE-PLANU.md): čistá funkce parse_import_plan načte přesný plán, zkontroluje vazbu na zdroj, úplnost mapování, verze a identity. Žádné I/O, nové účty, odvozování ID nebo změny dat. Odmítá duplicity, neplatné Unicode/JSON/typy a neplatné rozsahy s jedinou konstantní chybou bez hodnot zdroje.

Původních18 připravených scénářů přesunuto beze změny a skutečně prošlo; dalších7 hraničních kontrol včetně10000 operací a16MiB. **259 hostitelských testů a25 parserových při Python -O prošlo.** [Podrobnosti56](56-CREW-PARSER-PLANU-A-OVERENI.md), [evidence](crew-verify-plan-verification.json). Všech8 migrací beze změny; aktuální aplikační/PG výsledky z55 jsou baseline, nikoli znovu provedené v tomto bloku. CI rozšířené o cesty parseru a testů.

**Další přímá implementace:39 celý checker receipt/before/after/provenance →44 inline historie.**26 scénářů checkeru zůstává pending. targetFingerprint se ověřuje pouze formátem; parser není serverová autorita ani souhlas s převodem. Přístupy a potvrzení později31/45, bez Claude a bez skutečného importu/DDL/grant/nasazení/merge/aktivace. Oprava61 je technicky ověřená v55, nadále k review a bez doloženého nasazení.

## 2026-11-28 — oprava61 implementovaná a synteticky ověřená55

Přímo Codexem implementovaná oprava [55](55-CREW-OPRAVA-EXPIRACE-A-OVERENI.md) přidává8. additive migraci; původních7 SHA zachované. crew_import_apply znovu ověří clock_timestamp() po čekání i validaci těsně před prvním novým zápisem. Identický úspěšný replay po expiraci zůstává beze změny; role/revokace/konflikty i ACL/owner/SECURITY DEFINER/search_path zachované.

**Stejný striktní RX01 nyní prošel1/1:** doložený ShareRowExclusiveLock a expirace,42501/CREW_IMPORT_APPROVAL_EXPIRED, nula nových řádků a nezměněný30tabulkový snapshot.12 skutečných PG včetně platného krátkého čekání/replay po expiraci, pomalé validace a dump/restore přesné funkce prošlo.281 app/DB,35 cílených,234 hostitelských/70 optimalizovaných, typecheck/build prošly. [Evidence](crew-expiry-fix-verification.json). Technická oprava je k review, **není sloučená/nasazená ani ověřená na živém cíli**; autoApply:false/targetAppliedState:unknown, ostatní31/45 brány stále otevřené. Další přímá implementace:43 →39 →44,18+26 pending neprovedeno. Claude nepoužitý, skutečný import/DDL/grant/deploy/merge/aktivace neprovedené.

## 2026-11-28 — přímý Codex a přerušení zápisu54

Uživatel výslovně změnil postup: „Programuj teď ty a ne Claude.“ Implementuje přímo Codex, bez předání/auth/model/usage Claude; jeho přihlášení už není blokátor. Aktuální22/AGENTS nahrazují historickou povinnost native handoffu. Zachovaná ochrana dat, cílené testy/vlastní větev/Draft PR a zákaz skutečného importu/živé aktivace.

[54](54-POSTGRES-CASTECNY-ZAPIS-A-ZMENY-ADRESARU.md):4 skutečné SIGKILL během rozpracovaného/předpublikačního zápisu checkpointu/reportu bez Dockeru. Původní checkpoint zachovaný, finální report chybí,4 soukromé syntetické temporaries ponechané bez čtení obsahu/mazání. Inventář navíc odmítá zmizení/náhradu/detach adresáře i rootu a změnu položek; zavádějící nálezy vyřadí jen ze zprávy.234 hostitelských/70 optimalizovaných,10 skutečných PG a5 přerušení recovery prošlo. [Evidence](postgres-partial-write-verification.json). **RX01 stále selhává0/1; nejbližší přímá implementace Codexem je48/issue61, potom43/39/44.** Runtime/kolektor/7 migrací/CI beze změny,18+26 pending neprovedeno. Přístupy a živé brány31/45 na později bez dotazů.

## 2026-11-28 — přerušení recovery a inventář53

[53](53-POSTGRES-PRERUSENI-RECOVERY-A-INVENTAR.md): skutečný SIGKILL pouze vlastního recovery procesu v5 bodech (verified/removed/credentials/checkpoint/report), převzetí lease novým procesem, dokončení a opakovaná recovery prošly. Inventář používá pouze metadata známého testovacího rozsahu: žádný obsah souborů, Docker, flock nebo mazání. Vyhrazený root:642 položek, bez známých credentials/.private/.checkpoint temporaries; persistentní evidence zachovaná. Podrobný JSON je soukromý, veřejný jen souhrn.

226 hostitelských a62 bezpečnostních pod Python -O prošlo,11 nových unit případů. Regrese10 standardních PG,4 startup chyby,6 I/O bodů, souběžná recovery a SIGTERM/SIGKILL prošly. [Evidence](postgres-recovery-interruption-verification.json). **RX01 opět selhal0/1 a48/issue61 dál blokuje aktivaci.** Runtime/kolektor/7 migrací/CI beze změny;18+26 pending neprovedeno, native auth/model/usage nezkoušeno. Další neblokované kroky: přerušení uvnitř atomického zápisu a změna adresáře během inventáře. Živé přístupy/obnova/aktivace na později31/45, skutečný import zakázaný.

## 2026-11-28 — souběžná recovery a pozdní chyby52

[52](52-POSTGRES-SOUBEZNA-RECOVERY-A-POZDNI-CHYBY.md): běžící test i recovery drží tentýž soukromý neblokující flock. Druhý proces vrátí RECOVERY_BUSY/exit1 bez Docker zásahu nebo změny checkpointu; soubor zámku se nemaže. Checkpoint se po získání lease čte znovu. Pozdní chyba zachová už zveřejněný soubor či provedené odstranění a nové ověření tyto kroky neopakuje naslepo.

Skutečně prošla ochrana aktivního testu i souběh dvou recovery procesů,6 řízených I/O bodů (3 nové po odstranění/publikaci),10 standardních PG,4 startup chyby a SIGTERM/SIGKILL.215 hostitelských a51 bezpečnostních pod Python -O prošlo;12 nových unit případů. [Evidence](postgres-recovery-lock-verification.json). **RX01 znovu selhal a48/issue61 dál blokuje aktivaci.** Runtime/kolektor/7 migrací/CI beze změny,18+26 pending neprovedeno, native auth/model/usage nezkoušeno. Přístupy a živé brány31/45 zůstávají na později; skutečný import zakázaný.

## 2026-11-28 — poškozená evidence a chyby zápisu51

[51](51-POSTGRES-POSKOZENA-EVIDENCE-A-CHYBY-ZAPISU.md): poškozený/cizí nebo ztracený checkpoint se během cleanup nepřepíše; zásah se zastaví před Docker příkazem. Jednorázové soubory se zveřejní celé až po fsync, bez nahrazení existující evidence. Chyba reportu vrací neúspěch i při ověřeném úklidu; reportPersisted a fakta úklidu jsou oddělená. Constructor/recovery CLI má bezpečnou chybovou odpověď bez raw výjimky.

Prošlo13 nových unit případů, celkem203 hostitelských a39 bezpečnostních pod Python -O. Tři skutečné řízené I/O chyby, každá s novou a opakovanou recovery,10 standardních PG případů,4 startup chyby i SIGTERM/SIGKILL prošly. [Evidence](postgres-evidence-io-verification.json). **RX01 znovu selhal;48/issue61 dál blokuje aktivaci.** Runtime/kolektor/7 migrací beze změny;18+26 pending nespouštěno, native auth/model/usage nezkoušeno. Další neblokovaná práce: dvě současné recovery a chyby po zveřejnění/odstranění. Živé přístupy/power loss/obnova/aktivace zůstávají na později31/45, skutečný import zakázaný.

## 2026-11-28 — chyby startu a neúplné checkpointy50

[50](50-POSTGRES-STARTUP-A-NEUPLNE-CHECKPOINTY.md): checkpoint v2 odlišuje prepared od creating před Docker create. Chybějící ID lze doplnit jen z nezávisle ověřeného vlastního živého kontejneru. Creating bez nalezeného kontejneru zastaví úklid a zachová checkpoint/přístupy; neplatné nebo napůl vyplněné stavy se odmítají. Úplné v1 zůstávají čitelné. Chyba startu vrací exit1 a není úspěšnou sadou ani při dokončeném úklidu.

Skutečně prošly4 řízené chyby spuštění (prepared, ztracené ID po create, před startem, před readiness), každá i s opakovanou recovery v novém procesu. Regrese:10 skutečných PG, SIGTERM, SIGKILL/recovery,190 hostitelských a26 bezpečnostních pod Python -O prošlo. [Evidence](postgres-startup-verification.json). **RX01 znovu selhal a48/issue61 dál blokuje aktivaci.** Runtime/kolektor/7 migrací beze změny;18+26 pending neprovedeno. Native auth/model/usage ani provozní import/DDL/grant/deploy/aktivace neproběhly. Další neblokovaná práce: cílené chyby zápisu/reportu a poškozené checkpointy; fyzický výpadek hostitele a živé přístupy/obnova zůstávají v31/45 na později.

## 2026-11-28 — další souběhy a recovery po SIGKILL

[49](49-POSTGRES-SOUBEH-A-RECOVERY.md): prošly4 nové skutečné PG scénáře (jiný request/stejné approval; ztracený klientský výsledek po COMMIT; dvě oddělené akce/edition2027 s globálním zámkem bez smíchání dat; pád serveru před/po COMMIT s rollbackem a zachováním potvrzených dat). Celkem10 běžných skutečných PG případů prošlo. Ověřené také SIGTERM a SIGKILL vlastního child procesu: nový recovery proces nezávisle ověří ID/název/image/label/mounts a teprve potom uklidí; druhá recovery je bezpečně idempotentní.182 hostitelských kontrol prošlo,18 bezpečnostních i pod Python -O. [Oddělená evidence](postgres-hardkill-verification.json).

Checkpoint sám mazání neautorizuje. Cizí metadata, symlinky/oprávnění, změněný checkpoint, dodatečné bindy, chybějící daemon nebo existující osiřelý volume úklid zastaví. Jména volumes z JSON se nikdy neposílají do volume rm. Testovaný SIGKILL následuje až po ready checkpointu; výpadek napájení/poškození souborů/neúplná inicializace se za hotové nevydávají.

**Chyba61/48 stále neopravena:** samostatný striktní RX01 znovu selhal (0 prošlých/1 selhání), po expiraci se vytvořil nový syntetický zápis. Zelené běžné kontroly aktivaci nepovolují. Aplikační runtime a7 migrací beze změny; žádný native auth/model/usage, skutečná crew/SQLite, provozní import/DDL/grant/deploy nebo vzdálená aktivace.18+26 parser/checker scénářů zůstává pending. Živé přístupy a potvrzení jsou odložené v31/45 bez dotazů.

## 2026-11-28 — SIGTERM/checkpoint hotové, chyba expirace blokuje aktivaci

[47](47-POSTGRES-PRERUSENI-A-SCHVALENI.md): atomický soukromý checkpoint a řízený SIGTERM skutečně ověřené; přerušený child vrací143/successful:false, vlastní kontejner/volumes/přístupy odstraněné a nezávisle potvrzené. Šest běžných skutečných PG scénářů prošlo (včetně odvolání/expirace při čekání na edition lock).174 hostitelských kontrol prošlo,10 bezpečnostních i při Python -O.

**Nová neopravená chyba48 / issue61:** při pozdějším čekání přímo na ShareRowExclusiveLock může schválení mezitím vypršet a RPC přesto zapíše. Samostatný striktní RX01 reproducer selhal (0 prošlých/1 selhání), SQL exit0 a1 balíček/roster/odměna/request; serverově doložená expirace. Není expectedFailure a nepočítá se do zelených kontrol. Připravené [zadání opravy48](48-CREW-EXPIRACE-PO-ZAMKU.md); aktivace je blokovaná i při zeleném běžném CI. [Oddělená evidence](postgres-interruption-verification.json).

Aplikační runtime a všech7 migrací beze změny; žádný native auth/model/usage, skutečná crew/SQLite, provozní import/DDL/grant/deploy nebo aktivace záloh. Oprava má přednost před pokračováním parser43/checker39/UI44 v nativním toku;18+26 scénářů zůstává pending. SIGKILL/power loss a automatická obnova z checkpointu jsou další neprovedené případy, nikoli hotový recovery proces. Přístupy a potvrzení zůstávají na později podle31/45 bez dotazů uživateli.

## 2026-11-27 — skutečný izolovaný PostgreSQL: souběh a obnova

Bez Claude dokončené [4 skutečné PostgreSQL zkoušky46](46-IZOLOVANY-POSTGRES-SOUBEH-A-OBNOVA.md): souběžný stejný request s pozorovaným zámkem a jediným zápisem; timeout55P03 s úplným rollbackem a přesným retry; odebrání role během čekání s odmítnutím42501; skutečný PostgreSQL kolektor/dump/obnova do nové DB. Obnova zachovala30 tabulek, původní zdroj/historii/NULL0, RLS/politiky a vybrané zákazy RPC. [Sanitizovaná evidence](isolated-postgres-verification.json).

PostgreSQL18.6 běžel v novém vlastním kontejneru na localhost s náhodným heslem a syntetickými daty. Po běhu ověřené odstranění tohoto kontejneru i jeho anonymních dat a smazání jednorázových přístupů. Žádný provozní projekt, skutečná SQLite/lidé ani existující DB se nekontaktovaly. Součástí je6 bezpečnostních unit scénářů; všech170 hostitelských testů prošlo, bezpečnostní sada i pod Python -O. Normální CI nespouští Docker; změněné jen testovací path filtry.279 app/37 legacy/typecheck/build mají místní baseline z předchozího bloku, nikoli nové lokální spuštění.

Jde o dílčí skutečný technický důkaz G03/G06, ne živou akceptaci služby: Auth je syntetická session identita, Storage jen minimální metadata, globální role nejsou obnovené z dumpu a cílová DB je na témže testovacím serveru. Skutečná vzdálená záloha/klíč/provider/obnova, OAuth/user JWT, browser a další provozní souběhy zůstávají otevřené v31/45. Parser/checker18+26 pending scénářů nejsou spuštěné. Žádný provozní import/DDL/grant, deploy, merge nebo aktivace. Nativní auth/model/usage se nezkoušely.

## 2026-11-27 — návaznost záloh na aktuální crew tabulky

Doplněné2 syntetické kontroly PostgreSQL kolektoru: přijme explicitní úplný inventář30 katalogových tabulek a odmítne dump, v němž schází TABLE DATA kterékoli ze6 provenance/import tabulek. Samostatně prošlo všech11 backup-postgres scénářů. Po doplnění prošla celá sada279 app/DB testů;164 Python,37 původních Node, TypeScript a build mají úspěšné výsledky tohoto bloku. Jde o fake pg_dump/pg_restore executable, nikoli skutečný dump/obnovu nebo připojený vzdálený cíl.

Kolektor neodvozuje aktuální nasazený stav a jeho obecné minimum7 relací není dostatečný inventář této aplikace. Důvěryhodný host/operátor musí po zjištění stavu dodávat úplný schválený seznam aktuálně existujících tabulek; před DDL nesmí vynucovat budoucí nepřítomné tabulky, po aktivaci nesmí vynechat nové. Napojení skutečného hostu/provideru/plánovače zůstává otevřené v31/45. Runtime kolektoru se nemění.

## 2026-11-27 — nezávislá akceptace historie a předprovozní podklady

Bez nového volání Claude/auth/usage doplněné7 syntetických DB scénářů historie; samostatná sada má13 úspěšných testů. Ověřuje více podkladů stejného rosteru a jejich pořadí, původní neznámé sloupce/NULL/0/false/blob/text, ztrátu Auth identity, cizí ročník, nepodvržitelnost přes search_path a přesnou hranici1000/1001 bez tichého zkrácení. Snapshot při čtení i odmítnutí zůstal stejný pro všech26 aplikačních tabulek a syntetickou auth.users; platformní Auth identities/Storage tato fixture neimplementuje.

Připravené [44 — inline historie a12 browser scénářů](44-CREW-HISTORIE-UI-AKCEPTACE.md) a [45 — předprovozní protokol důkazů](45-PREDPROVOZNI-PROTOKOL.md). Jde o návrh implementační akceptace a prázdný soukromý provozní protokol, nikoli hotové UI nebo schválení nových produktových voleb. Přesný aktuální inventář:7 nezměněných migrací,26 aplikačních +4 platformní tabulky v katalogu,27 kontrolovaných funkcí.

Parser43 a celý checker39 zůstávají neimplementované;18+26 scénářů pending se nespouštělo. Přihlášení Claude zůstává na později, tento krok ho znovu nekontroloval ani neobcházel. Žádná migrace nebo aplikační runtime kód se nemění, skutečné zdroje/SQLite se neotvíraly a neproběhl import, grant, deploy nebo aktivace záloh. Ověření v oddělené kopii:277 app/DB,164 Python a37 původních Node kontrol, TypeScript a build prošly. Podrobné výsledky tohoto bloku jsou v crew-history-acceptance-verification.json.

## 2026-11-27 — pokračování kontroly převodu, chybí nativní přihlášení

Připravená menší samostatná část [43 — striktní validace plánu](43-CREW-KONTROLA-VALIDACE-PLANU.md), issue57. Dry-run ověřil připnutý HEAD, jediný povolený výstup a6273 bytes veřejného kontextu. Běh se zastavil před modelovým voláním: runner HOST_IO_OR_RESPONSE_FAILED; následná bezpečná kontrola pouze přihlášení potvrdila native auth exit1, loggedIn:false, authMethod:none. Přihlášení ani účet/model/kvóta se neměnily; bez retry a bez API fallbacku. Žádný parser nevznikl.

Nezávisle doplněné2 spouštěné regresní testy brání volání modelu, odečtu usage a aplikaci návrhu při selhání přihlášení nebo nevhodné metodě/předplatném. Prošlo164 hostitelských Python testů.18 scénářů parseru je pouze připravených v tests/pending/crew_import_verify_plan_test.py.pending (syntaxe zkontrolovaná, NEspuštěno); původních26 pending scénářů celého checkeru39 zůstává také nespouštěných. Dnes žádný aplikační kód/SQL změněný není; starší270 app/37 legacy výsledky z12.11. nejsou novým během.

Další pořadí: obnovit místní nativní přihlášení na pozdější ruční kontrolu31; potom implementovat parser43 a spustit jeho scénáře, následně receipt/before/after/provenance checker39 a syntetické propojení s importerem. Potom soukromý inline detail historie40. Živé účty, přístupy, sdílený provoz a vzdálené zálohy stále vyžadují samostatné provozní brány31. Skutečný import je dál zakázaný. Soukromá SQLite/historie se neotevírala ani neměnila.

## 2026-11-16 — příprava hlasového projití

Na dnešní pokyn uživatele je připravená [osnova a aktuální mapa hotovosti](41-HLASOVE-PROJITI-STAV-A-OSNOVA.md) a [16 karet modulů](42-HLASOVE-PROJITI-KARTY-MODULU.md) s příklady, otevřenými volbami a návrhem akceptace. Jde o přípravu diskuse, nikoli nová potvrzení nebo implementaci. Relevantní podklady z hlavní pracovní kopie, dostupné části „SVDT Staff Roles“ a organizačního Miro mají soukromý index; konkrétní personální/finanční data ani interní odkazy nejsou zveřejněné.

Dnes ověřeno, že PR35/37/42/47/51/53/55 zůstávají otevřené Draft a nesloučené. Poslední celé ověření kódu z12.11.2026 se nemění; dnes nebyly znovu spuštěné aplikační testy. Finance jsou demo/plán, checker39 a historie UI nejsou implementované, sdílený živý provoz a úplné automatické vzdálené zálohy nejsou aktivované. Skutečný import dál zakázaný.

Při hovoru postupovat po jednom modulu a otázce, potvrzení ukládat do příslušných MD/DECISIONS/backlogu. Vývoj checkeru po menších ohraničených částech zůstává otevřený; příprava hovoru ho neprohlašuje za hotový. Společně vyjasnit také vztah organizačního Notion/Miro a aplikační evidence, Vlastův finanční rozsah, partnerské stavy a samoobsluhu crew.


## 2026-11-12 — čtecí rozhraní původu a historie crew

Implementovaný backend40 nabízí správci konkrétního ročníku2027 metadata zdrojů vybraného rosteru a explicitní čtení jedné původní pracovní řádky2027 s její navázanou historií2026. Zachová původní obsah, NULL/0 a případně chybějící historii. Koordinátor včetně finančního grantu, člen, viewer, cizí správce a anon nemají přístup. Archiv2027 je pro správce čitelný; role se kontroluje při každém volání. Funkce jsou STABLE a fungují v READ ONLY transakci, bez změn dat/auditu/účtů. UI zatím není zapojené.

Ověřeno270 aplikačních testů včetně6 nových DB scénářů,162 Python a37 původních Node kontrol, TypeScript a čistý produkční build. Katalogový preflight nyní30 tabulek/27 funkcí, inventář7 migrací má autoApply:false; předchozích6 souborů beze změny. [Evidence](crew-history-verification.json).

Kontrolní protokol39 zůstává rozpracovaný: nativní issue54 skončilo CLAUDE_TIMEOUT_NO_RETRY bez návrhu; žádné opakování nebo modelový fallback.26 nezávislých připravených scénářů je v tests/pending/crew_import_verify_test.py.pending a NEPOČÍTÁ se mezi spuštěné testy. Modul checkeru není implementovaný. Dále: jeho menší ohraničená implementace, potom soukromé inline UI historie a propojené ověření podle přesných schválených identit.

Žádný skutečný import, DDL, schválení, grant, deploy nebo merge neproběhl. Pracovní SQLite/historie se neotevírala ani neměnila. Živá autorita projektu/exportů, účty/RLS, víceklientový PostgreSQL, browser, úplná vzdálená záloha/obnova a aktivace zůstávají otevřené v31. Pracovní blok byl omezený uživatelem na23 minut, nedokončené body jsou uložené pro další pokračování.


## 2026-11-05 — transakční počáteční importer crew (kód, bez aktivace)

Implementováno a synteticky ověřeno podle [37](37-CREW-TRANSAKCNI-IMPORT.md): úplný počáteční převod kategorií, rosteru a oddělených odměn v jediné transakci s přesným zdrojovým balíčkem a vazbami. V1 umí pouze create nebo přesné keep, žádné přepisování, automatické slučování lidí/účtů nebo nové granty. Operátorské schválení váže skutečného správce, ročník, přesný plán/zdroj/cílový otisk a referenci zálohy; platnost, odvolání a jednorázové použití se ověřují na serveru. Stejný úspěšný požadavek se bezpečně opakuje, změněný obsah nebo cíl se odmítne. Při chybě se vrátí všechny změny včetně provenance/auditu.

Čistý builder38 připraví plán jen z úplného explicitního mapování a serverového cílového přehledu; zůstává applyReady:false a nevolá schválení ani import. Přidaná šestá migrace starší soubory nemění; nový preflight kontroluje30 tabulek a25 funkcí, všechny migrace mají autoApply:false. Interní validátory, schvalování/odvolání a cache nemají klientská zápisová oprávnění.

Ověření:264 aplikačních testů včetně16 nových importních scénářů,162 Python kontrol,37 původních Node kontrol, TypeScript a produkční build prošly. Zkouška460 smyšlených řádků/9 kategorií ověřila úplné vazby a zdroj; PGlite nepokrývá živý víceklientový PostgreSQL. [Evidence](crew-import-verification.json). Browser/E2E akceptace nyní neproběhla.

Skutečný import, živé DDL, schválení, granty, deploy ani merge nebyly spuštěné. Pracovní SQLite a historie2026/2025 se nemění. Přístupy, mapování, provozní operátor, úplná záloha/obnova a výslovná aktivace zůstávají na později v [31](31-AKTIVACE-A-RUCNI-KONTROLY.md); nyní bez otázek. Další samostatná práce: soukromé čtecí rozhraní historie, předimportní kontrolní protokol a negativní víceklientové testy v odděleném PostgreSQL. Aktualizační importer je případný další rozsah, nikoli automaticky povolený overwrite.


## 2026-11-05 — neveřejný zdrojový model a porovnání převodu crew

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


## 2026-11-02 — šifrovaný zálohovací balíček a bezpečná obnova

IMPLEMENTED / synteticky ověřeno: knihovna `backup-bundle.js`, šest povinných inventářů, AES-256-GCM, kontrola SHA-256 a obnova pouze do nové soukromé složky. Patnáct testů ověřuje skutečné šifrování, poškození, úplnost, cesty, zákaz přepsání a úklid při I/O chybě bez odstranění cizích souborů. Testy jsou součástí běžného `npm test` a CI.

**Úplné automatické zálohy mimo tento počítač nejsou aktivované.** Chybí kolektory, přístup k úplnému databázovému dumpu a Storage, úschova klíče, vzdálený vykonavatel, důkaz vzdálené kopie, plán a ověření obnovy databáze. Rozsah [29](29-ZALOHY-IMPLEMENTACE.md), odložené aktivace [31](31-AKTIVACE-A-RUCNI-KONTROLY.md). Další nezávislá práce: provozní moduly; zálohovací integrace pokračuje podle dostupných přístupů.


## 2026-11-02 — sdílená crew V1 v kódu

IMPLEMENTED / synteticky ověřeno: samostatná `/crew`, existující Auth včetně povolených sociálních metod a návratu do crew, ročníky, sbalené kategorie, osm sloupců včetně PÁ/SO, detail pod řádkem, cíle obsazenosti, oddělené odměny a admin správa existujících účtů. Oprávnění, verze, idempotentní RPC a neveřejný audit v nové schema-only migraci. Role člena vidí vlastní přiřazení, odměny jen oprávněné role. Archiv zamyká provozní data, správce může odebrat přístup i v archivu.

Ověření: 66 testů současné aplikace (včetně 17 SSR scénářů tabulky), TypeScript a produkční build prošly; samostatně 17 testů připraveného provozního modelu. Hostitelské nástroje:104 Python a37 Node kontrol. Nový browser/E2E průchod neproběhl, protože místní prohlížeč je vypnutý. Code review opravil ochranu draftů, plný fingerprint těla požadavku, rozdělené ukládání odměn a znepřístupnění dat po odebrání role.

**Není aktivovaný sdílený provoz:** migrace na skutečný projekt, individuální granty, převod místní evidence a nasazení neproběhly. Uložená adresa projektu při diagnostice nešla přeložit v DNS; dostupný klíč je veřejný klientský, nikoli přístup k úplnému dumpu. Skutečná SQLite 2027 a historie2026/2025 zůstávají zachované. Úplné automatické zálohy mimo počítač nejsou aktivní. [Model a stav](28-SDILENA-CREW-A-OPRAVNENI.md), [aktivace a ruční kontroly](31-AKTIVACE-A-RUCNI-KONTROLY.md).

Další pořadí: šifrovaný úplný zálohovací balíček/obnova, kolektory a vzdálené ověření podle dostupných přístupů; potom adaptéry/rozhraní úkolů, registrací, zón a provozního mobilního pohledu nad již připraveným datovým základem. Konkrétní finanční rozsah jednotlivých lidí zůstává otevřený, nic se neuděluje podle jmen.


## 2026-11-02 — souhrny kategorií

IMPLEMENTED / místně aktivované: souhrny uložených stavů u sbalených kategorií, podle aktuálních filtrů, neuložené zvlášť. 9 nových testů a 37 Node kontrol prošlo. PÁ/SO, CSV, historie a ochrana draftu zachované; DB obsah nezměněný. Nové vizuální/browser ověření neproběhlo kvůli vypnutému místnímu prohlížeči. [25](25-CREW-STAVY-KATEGORII.md).

## 2026-10-29 — PÁ a SO v hlavním personálním řádku

**IMPLEMENTED / ověřeno místně:** sloupce PÁ (od–do) a SO (od–do), editace v detailu pod řádkem a trvalé ukládání v 2027. Starší otevřené okno, které nová pole neposílá, zachová uložené časy; explicitní prázdná hodnota je smaže. Bez automatického potvrzení účasti nebo přebírání minulých časů. Claude dodal omezený serverový krok, host integraci a nezávislé testy: 96 Python + 28 Node testů prošlo. Prohlížeč ověřil uložení přes restart serveru, reload, CSV i mobil 390 px bez vodorovného přetékání. Místní aplikace aktualizovaná se snímkem a soukromě doloženým zachováním celé DB. [26](26-CREW-PATEK-SOBOTA.md), [evidence](crew-days-verification.json). Ruční vzhled/časové domluvy zůstávají na později; zadání souhrnu kategorií 25 čeká v backlogu.

## 2026-10-29 — filtrovaný CSV přehled lidí

**IMPLEMENTED / ověřeno místně:** tlačítko Export CSV stáhne uložené řádky podle právě vybraného ročníku a filtrů, včetně členů sbalených kategorií a všech zdrojových sloupců. Rozepsané změny chrání nedestruktivní blokace. Historie zůstává pouze pro čtení. Claude dodal serializátor a opravu podle připnutého review; Codex integraci, nezávislé review a testy. 80 Python + 19 Node testů prošlo; prohlížeč ověřen na oddělených fiktivních datech. [24](24-CSV-PREHLED-A-ODLOZENE-KONTROLY.md) a [evidence](crew-csv-verification.json). Desktopový Excel nebyl spuštěn; CSV není bezeztrátová záloha. Ruční potvrzení uživatele jsou výslovně odložená v backlogu. Bez aktivace plánovače, cloudového importu nebo merge.

## 2026-10-28 — verzovaný pracovní přehled a atomické snímky

Dodaný obecný místní pracovní přehled a oprava SQLite snímků v navazujícím Draft PR #19. Claude návrh/opravný krok, Codex nezávislé review, hostitelské revizní opravy a skutečné testy: 73/73 prošlo, včetně poruch, souběhu a obnovy do nové složky. Čtyři syntaktické JS kontroly a úplnost HTML odkazů prošly; nový browser běh se při nezměněném rozhraní netvrdí. Skutečné podklady nejsou ve veřejném zdroji. [23](23-PRACOVNI-EVIDENCE-A-SNIMKY.md) rozlišuje dodávku, důkazy a ruční otevřené kroky. Bez merge, produkční migrace nebo aktivace plánovaných kompletních záloh.

## 2026-10-28 — místní spolupráce Codex a Claude Code

Dodaný a nainstalovaný projektový skill/runner, oddělené strojové vazby mimo Git, ověřené přístupy, samostatná větev a Draft PR #17 pro issue #16. Skutečný nativní návrh, nezávislé připnuté review tří reprodukovaných chyb a oprava ve stejné větvi dokončené. Codex ověřil 40 syntetických testů + 41 dalších negativních případů; kontrola formátu skillu prošla. Zdroj pravdy a důkazy v [22](22-CODEX-CLAUDE-SPOLUPRACE.md). Nové CI testuje jen veřejné syntetické nástroje bez modelového/produkčního přístupu; finální check v PR. Personální pracovní verze, historické údaje, původní index/HEAD, frontend, SQL a produkce se tímto nemění. Denní úplné zálohy nebyly aktivované.

Aktuálně: WhatsApp/Twilio jsou na pokyn uživatele odložené do backlogu. Připravený kód není aktivovaná služba; veřejný flag zůstává standardně vypnutý.

## 2026-09-28 — interní Partneři V1

Zdroj v `event-app/`. Postup a spuštění v `event-app/README.md`.

### Implementováno

- WhatsApp OTP klient: telefon s předvolbou → odeslání → ověření kódu, chybové stavy a odstup dalších žádostí; zobrazení jen při Phone provideru a explicitním veřejném flagu. Twilio/odesílatel a serverové limity ještě nejsou nakonfigurované, žádné skutečné doručení nebylo ověřené. Postup v `PRIHLASOVANI.md`.
- Google, Apple a Facebook OAuth v klientu; zobrazení jen providerů zapnutých v Supabase, návrat na `/`, bezpečná zpráva při zrušení a vyčištění chyb z URL, retry načtení dostupných metod. Provider credentials zatím nejsou nastavené; reálné sociální přihlášení nebylo ověřeno. Konfigurace: `PRIHLASOVANI.md`.
- Základ Next.js/TypeScript aplikace, sdílené SVDT tokeny a lokální font Exo.
- Supabase klient, přihlášení e-mail/heslo, výběr dostupného ročníku. Bez konfigurace bezpečná informační obrazovka; žádný fallback do dema.
- PostgreSQL migrace: Event/Edition, členství, Organization/Person, ročníkové oslovení, potvrzené partnerství, plnění a audit.
- RLS pro čtení, zápisy přes transakční RPC, ověření ownera a ročníkových vazeb, optimistické verze, ochrana archivu, autentizovaný autor v auditu.
- Seznam Partnerů s hledáním a filtry; formulář profilu/oslovení; detail, plnění s termínem a URL důkazem; interní historie.
- Samostatné demo s fiktivními daty a lokální persistence. Demo neslouží ke sdílené práci týmu.
- Read-only filtr dodaného Excelu; soukromá lokální fronta podkladů, zachování všech zdrojových řádků a kontaktů. Uložení jednotlivého zkontrolovaného podkladu až přihlášeným editorem se zvoleným stavem a ownerem.
- Pravidlo souběžného zápisu důležitých rozhodnutí do dokumentace.

### Ověřeno

- Po doplnění WhatsApp prošel TypeScript, produkční build a všech 12 browser scénářů. Tři nové testy ověřují telefon/kód a nepřidělení členství, chybu doručení s omezením opakování a skrytí při vypnutém Phone. OTP požadavky jsou mockované, placené doručení neproběhlo.
- 4 nové browser scénáře OAuth s mockovaným Auth: správný provider a pevný redirect, zrušení/skryté neaktivní metody, návrat a persistence session bez členství, výpadek settings a retry. V této fázi šlo o 9 browser scénářů; po WhatsApp scénářích celkem 12. Skutečné provider účty musí projít akceptací po konfiguraci.
- TypeScript bez chyb a produkční Next.js build.
- 4 databázové scénáře na PGlite (PostgreSQL): idempotentní potvrzení, rollback konfliktů, RLS a zákaz zápisu cizího účtu/čtenáře, přímé zápisy a audit, izolace ročníků, archiv, kontrola ownera/plnění/důkazů.
- 4 Playwright scénáře v Chrome: celé CRUD/confirmation/fulfillment flow, audit a archiv; mobil a prázdné filtry; lokální intake bez automatického importu či POST; desktopový náhled.
- Vizuálně prohlédnutý desktop a mobil. Zdrojový i stažený partnerský Excel mají shodný SHA-256.

Kvůli velmi pomalému čtení závislostí v pracovním adresáři proběhl finální build a browser testy v dočasné kopii `/private/tmp/svdt-verification`. Zdroj zůstává v repozitáři; dočasná kopie není nový zdroj pravdy. Lokální náhled běží jen po dobu dané relace.

### Ještě nehotovo

- Supabase je připojené; uživatel potvrdil Success po migraci/členství a funkční přihlášení. Zbývá kompletní ověření rolí a operací end-to-end proti skutečné službě. SQL testy simulují Auth identitu, ne kompletní službu. Hosting a automatické zálohování nejsou nasazené; existuje pouze jednorázový archiv zdrojů v iCloud složce.
- Žádní skuteční partneři nebyli automaticky vloženi do databáze a nikomu se neposlala zpráva/pozvánka.
- Partner Portal, questionnaire, více kontaktů, uploady/Document, VIP QR, post-event report.
- Finance: Excel načten, nyní implementované propojené lokální demo s fiktivními daty (položky, plán/potvrzená částka, částečné úhrady, barter, osobní proplacení, historie, vazba na partnera). Model a hranice: `11-FINANCE-MODEL-A-FLOW.md`. Zbývá finanční backend, oprávnění, pokročilé doklady/schvalování/storna a ostrý import.
- PWA/offline synchronizace a realtime nejsou zatím implementované; ostatní moduly zůstávají v backlogu.

## Ověření propojeného náhledu 2026-09-28

Historický běh před doplněním OAuth: prošel produkční build, 7 databázových/doménových testů a 5 browser scénářů. Ověřené částečné úhrady, osobní výdaje, reload a přechod Finance → Partner. Ověřováno ve stejné dočasné kopii jako výše. Později uživatel potvrdil přihlášení do skutečného Supabase; to nenahrazuje úplný live test oprávnění. Aktuální počet browser scénářů je 12.

## Předání Claude Code

Připravené `event-app/CLAUDE.md`, místní `event-app/AGENTS.md`, čtyři projektové skills v `event-app/.claude/skills/` a `HANDOFF-CLAUDE.md`. Instrukce se týkají pouze aplikace, nikoli ostatních složek repozitáře. Samotné předání nepřidává implementaci modulu, migraci ani produkční změnu. Následný pokyn uživatele z 2026-09-28 zahrnuje publikování aplikace, dokumentace a skills do stávajícího GitHub repozitáře. Jejich načtení skutečnou Claude relací zatím nebylo ověřeno.

## 2026-10-03 — uzavření lokálních změn Partnerů

Implementováno: pracovní tabulka s úpravami stavu/ownera/termínu/poznámky/kontaktu, `neosloven`, pouze čitelná historie organizace a kompatibilita již uloženého dema. Chybový draft zůstává zachovaný; souběžný zápis řádku se blokuje. Historické NULL a překryvy se nezobrazují jako nula nebo automatický součet. Rozhodnutí: `10-PARTNERI-MODEL-A-FLOW.md`, `DECISIONS.md`.

Ověřeno na shodné dočasné kopii `/private/tmp/svdt2027-verify/event-app` bez konfigurace a skutečných dat:

- `npm run typecheck` a `npm run build` prošly.
- `node --import tsx --test tests/*.test.ts`: **10/10** (5 DB scénářů v PGlite, 3 Finance, 2 Partner model/kompatibilita). Tento ekvivalent `npm test` obchází sandboxem blokovaný IPC socket spouštěče tsx.
- `npm run test:e2e`: **15/15** v Chrome, včetně 3 nových scénářů řádků, pomalého RPC/konfliktu a čtenáře/historie. Backend, OAuth a OTP jsou mockované; neodeslaly se skutečné platby, OTP ani partnerské mutace.
- Vizuální kontrola desktopu a mobilu; SHA-256 shoda aplikačních zdrojů ověřovací kopie. `next dev/build` v kopii generuje `next-env.d.ts` a vlastní blok v `AGENTS.md`; tyto generované úpravy se do zdroje nepřenášejí.

Migrace `202609290001_partner_history.sql` je součástí kódu, testuje se po původní migraci. Nebyla zde aplikována do produkce; stav jejího dřívějšího použití není ověřen. Skutečný Auth/PostgREST a více souběžných účtů dál vyžadují izolovanou live akceptaci. Finance zůstávají demo; tento krok nepřidává jejich backend ani ostrý import.

## 2026-10-03 — Finance: detailní implementační plán

Připraven `11-FINANCE-IMPLEMENTACNI-PLAN.md`: konkrétní tabulky/vazby, samostatná oprávnění a audit, schvalování, peněžní veličiny a NULL, osobní plátci/proplacení, RPC/souběh/idempotence, opravy, soukromé doklady, importní provenance, export/obnova, UI a etapy B0–B6 s akceptací. Modelové závěry jsou současně v `11-FINANCE-MODEL-A-FLOW.md` a `DECISIONS.md`; odkazy/backlog byly sjednocené.

Jde pouze o dokumentovaný návrh. Nebyla vytvořena finanční migrace, aktivována služba, změněn produkční grant ani importován skutečný finanční řádek. Konkrétní role osob, self-approval, význam daňových částek a provozní volby zůstávají otevřené podle plánu. První doporučená implementace je B1 po uzavření B0 v izolovaném prostředí.
