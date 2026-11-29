# Sdílená crew, účty a obsazenost — interní V1

## 2026-11-29 — členství crew a ochrany správců65

Dokončeno21 syntetických browser scénářů CMB01–21 pro nové/existující členství, role a finanční grant, posledního/zděděného správce, archiv, konflikt, nejasný výsledek/retry, dirty guard, soukromý adresář501 členství, dvojí submit a ztrátu přístupu. Tři nové databázové regrese provádějí původní SQL v PGlite: vypnutý/cizoročníkový správce není nástupce; zděděný správce s/bez explicitního řádku je chráněný bez audit/receipt vedlejšího účinku; povolené sebeodvolání a zákaz správy pro finančního koordinátora. [65](65-CREW-CLENSTVI-A-OCHRANY-SPRAVCU.md), [evidence](crew-membership-verification.json).

Nová runtime chyba se v tomto bloku nepotvrdila; runtime, payloady, práva a8 migrací zůstávají beze změny. První browser běh16/19 prošel; tři chybné exact-text aserce nezohlednily tlačítko obnovy uvnitř alertu a byly opravené v testu. Rozšířená sada21/21 prošla. Úplné výsledky ověření viz65/evidence; CI přidává samostatný CMB krok. Browser používá fiktivní HTTP autoritu, PGlite původní SQL; živé JWT/OAuth, skutečné oddělené účty a serverový souběh nejsou tímto prokázané.

31/45 na později: cílové HTTPS prostředí/účty, skutečné role a finanční rozsahy včetně Vlasty, živé G04/G06/G07, iPhone/Safari/VoiceOver a společný UX průchod. Zděděný správce bez explicitního crew řádku není automaticky přidáván do adresáře ani odhadován na klientu; zákaz změny rozhoduje server. Případné zobrazení původu role a souhrnu účinných práv zůstává návrhem k pozdější kontrole. Žádný skutečný účet/grant/import/DDL/merge/deploy nebo Claude, soukromé podklady ani4 temporaries54 nečtené. Další neblokovaná práce: klávesnice/fokus a mobilní přehlednost stávající správy crew a formulářů členství/kategorií, bez změny provozních pravidel.

Autorizované pokračování 2026-11-02, navazuje na 27. Datový model a bezpečnostní hranice připravuje host, aplikační implementaci místní Claude. Migrace v repozitáři je schema-only; zatím neaplikovaná na skutečný projekt.

## Data a přístup

Existující ročníky a Supabase Auth zůstávají základem. Nová crew členství jsou oddělená od členství Partnerů, aby crew účet nezískal jejich data. Stávající správce ročníku je také správce crew; nové členství nabízí role správce, koordinátor a člen. Konkrétní lidé/role zatím nejsou udělené. Správce může navázat již existující účet podle přesného e-mailu, účet nevytváří ani mu neposílá zprávu.

Koordinátor upravuje provozní evidenci. Běžný člen čte jen přiřazené vlastní záznamy; kategorie jsou dostupné jako provozní kontext. Odměny, barter/merch a jejich audit jsou v oddělených tabulkách, přístupné správcům, případně výslovně finančně oprávněnému koordinátorovi. Crew audit je správce-only, nepoužívá stávající partnerský audit čitelný širšímu okruhu.

Kategorie mají volitelný požadovaný počet a přesný termín. Roster zachovává jméno/skupinu, kontakty, stav, poznámky, PÁ/SO a ročník. Typ je osoba/skupina/nevyjasněný; výchozí je nevyjasněný. Potvrzená účast vyžaduje termín. U explicitně zvolené osoby vznikne globální Person nebo se vědomě použije již přiřazený Person stejného ročníku; nic se neslučuje podle jména či e-mailu. Provozní texty na ročníkovém řádku jsou samostatný snímek a neaktualizují dřívější ročníky. Skutečný historický import a mapování z místní evidence jsou samostatný kontrolovatelný krok, nyní bez přenosu dat.

## Zápisy a audit

Pouze RPC crew_write(e,kind,p,request_id), kind category/roster/compensation/member. Prohlížeč nemá přímý INSERT/UPDATE/DELETE. Každý zápis ověří aktuálního uživatele, roli, nearchivovaný ročník pro provozní/finanční změny, verzi a přesné povolené klíče. Ročníkové vazby kontrolují složené FK. Opakovaný request stejného aktéra/ročníku vrací týž výsledek, jiné tělo téhož requestu je konflikt. Oprávnění se znovu ověřuje před vrácením cache. Requesty a audit nemohou odhalit odměny běžnému členovi. Změny mají databází ověřeného autora. Členství se vypíná místo smazání vazeb, posledního správce nelze odebrat; zděděný správce se neodnímá přes crew formulář.

## Obsazenost

Cíl bez požadovaného počtu/termínu je Neurčeno. Počítat jedinečná Person ID potvrzená pro přesný požadovaný termín, ne řádky nebo volný text pozice. Skupiny/nevyjasněné řádky se samy nepovažují za jednu osobu. Pokud chybějící počet mohou ovlivnit nevyjasněné záznamy, označit nejistotu místo tvrzení přesné mezery. Nevyhodnocuje se překryv směn nebo odpracované hodiny z ručních PÁ/SO rozsahů.

## Podmínky dokončení

Databázové negativní scénáře: cizí ročník, nepřihlášený, partner-viewer bez crew role, člen cizího záznamu, koordinátor bez finančního grantu, přímý zápis, podvržený autor/role, archiv, souběžná verze, opakované požadavky, odebraný přístup a soukromý audit. Testy používají fiktivní uživatele v PGlite; to není živé ověření poskytovatele Auth.

Aplikační část: samostatná /crew, přihlášení přes existující Supabase klient, výběr dostupného ročníku, sbalené kategorie, detail pod řádkem, ochrana rozepsaných změn, cíle obsazenosti, zvlášť odměny jen oprávněným a správa členství jen správci. Chyba nebo chybějící migrace nesmí otevřít demo ani vymazat data. Místní SQLite a historie se dál používají samostatně až do schváleného řízeného převodu.

Stav: IMPLEMENTED / synteticky ověřeno, bez aktivace skutečné služby. Konkrétní účty, hosting, skutečná migrace/import a živý víceuživatelský průchod nejsou zatím provedené. Vizuální kontrola čeká na dostupný browser.

Správa přístupů je výjimkou ze zamčení archivu: správce může i po archivaci odebrat/znovu upravit členství, aniž změní historickou crew nebo odměny. Ověřeno samostatným databázovým scénářem.

UI předání #27 (dva soubory) a #30 (celá stránka) překročila limit900s bez aplikovaného návrhu. Formuláře #28 byly zúžením úspěšně dodané a hostem opravené/testované. Další krok proto dělí auth obal od pracovního workspace; žádný slepý stejný retry nebo alternativní účet/model.

E-mail pro nové členství musí odpovídat právě jednomu Auth účtu; více shod je explicitní chyba bez udělení práv. Samotné odebrání finančního grantu zachovává koordinaci, ale znepřístupní i dřívější cached finanční odpovědi (testováno).

Samostatný workspace #32 také překročil900s bez výstupu; přihlašovací obal #31 dodaný. Další skutečná změna rozsahu: čistý tabulkový pohled oddělený od asynchronního controlleru (28g). Nejde o opakování stejného promptu.

Čistý tabulkový krok #33 vrátil INCONSISTENT_RESPONSE; žádné soubory se neaplikovaly. Před dalším konkrétním běhen opravený kontrakt a soukromé uchování návrhu v hostitelském runneru, nikoli oslabená validace.

Tabulka #33 po zpřesnění kontraktu dodaná, host opravil importy, izolaci readonly člena, nový UUID draft, archiv ročníku, soukromé odměny a sloupce.17 scénářů renderu a cílený TypeScript prošly. Auth integrace zachovává již připravené sociální metody s návratem /crew (jen serverem zapnuté), bez WhatsApp. Celá stránka/build ještě čeká na controller28h.

Controller #34 dodaný, host opravil fingerprint celého těla, guarded refresh/navigaci, synchronní dirty ochranu a skrytí dat po access-denied. Celá /crew sestavená, TypeScript a66 aplikačních testů prošlo. Browser/live ověření a řízený import zůstávají otevřené.
