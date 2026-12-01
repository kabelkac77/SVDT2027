# SVDT 2027 · Principy aplikace a předání vývoje

Pracovní vydání k 1. 12. 2026. Výchozí kód Partnerů je v místní větvi `codex/partneri-rocnik` na `8176c39`. Tento dokument slouží ke společnému rozhodování a jako vstup pro implementaci v Codexu. U každé dodávky se samostatně eviduje návrh, místní důkaz a přejímka na určeném webu.

Rozšíření pro celoroční kancelářskou práci, vlastní službu brigádníka na telefonu, další provozní moduly a přejímku mapy a obnovy určuje [plán pro kancelář a terén](73-KANCELAR-A-PROVOZ-V-TERENU.md).

## 1. Jak tým pracuje

**Potvrzeno.** Hlavní pořadí je Partneři, Crew, Rozpočet. Vojta a Vlasta pracují celý rok, ostatní hlavně při přípravě a v den závodu. Základem je aktuální ročník. Vojta a Vlasta jsou rovnocenní hlavní správci celé interní aplikace SVDT napříč moduly a ročníky. Oba mají úplný přístup k evidenci, rozpočtu, nastavení i správě přístupů. Každý může sám zapsat výdaj i jeho úhradu. Správa přístupů a práce s rozpočtem mají samostatná oprávnění. Konkrétní provozní granty vyžadují samostatný krok.

**Návrh.** Aplikace má jeden vstup **Moje práce**. Na něm každý vidí dostupné oblasti, odpovědné lidi a akce, které může provést. Vlastovi otevře další kontakt, slíbené plnění a problém produkce. Vojtovi neobsazený termín, finanční výjimku a později problém registrace. Měsíc před závodem mají přednost termíny, zpoždění, blokace a rozhodnutí vedení. Je-li ohrožený termín, ukáže se i problém delegované oblasti. Položka vzniká z údaje příslušného modulu a otevírá původní záznam. Zdroj bez dat nebo s chybou má vlastní stav. Finanční přehled používá stejný rozsah jako detail v rozpočtu.

Desktop zachová stávající pracovní tabulky, barvy a Exo. Na první mobilní obrazovce člena Crew jsou jeho vlastní práce, den, čas, místo, pokyny a kontakt na vedoucího. Jména kolegů ze stejné směny půjdou snadno dohledat až po otevření samostatného přehledu. Navržený vstup z konkrétní směny je „Kdo je se mnou na směně“. Kde termín či místo chybí, aplikace to přizná. Konkrétní potvrzování příchodu a hotové práce patří do rozhodnutí o provozním režimu.

## 2. Kdo vlastní údaj

| Oblast | O čem rozhoduje a co ukládá | Jak ji další modul použije |
| --- | --- | --- |
| Jádro | Akce, ročník, archiv, globální identita člověka a firmy, identita účtu. Osoba může mít více rolí a může existovat bez účtu. | Ročníkové záznamy nesou ID ročníku. Propojení osoby mezi rolemi je výslovné. Každý modul vrací jen povolené kontaktní údaje. |
| Partneři | Profil organizace a aktuální kontakt, oslovení v ročníku, odpovědná osoba, stav, další kontakt, dohoda a plnění. | Finance používají ID ročníkové spolupráce už od oslovení. Obchodní stav lze změnit samostatně. Úprava profilu s dopadem do archivu je v rozhraní zřetelně označena. |
| Crew | Kategorie, potřebná práce a termín, přidělení osoby, míra potvrzení a domluvená odměna. | Stejná osoba může mít dvě práce. Pokrytí se počítá po práci a termínu z konkrétních potvrzených osob. Po připojení Financí se výplata zaznamená jednou a Crew ji přečte podle oprávnění. |
| Rozpočet | Příjmy a výdaje, plán, dohoda, doklady, skutečné pohyby, jejich přiřazení, vratky, barter a osobní vyrovnání. | U partnera jsou stejné částky a doklady jako v rozpočtu. Platba může pokrýt více dokladů a doklad více plateb. Nepřiřazená část zůstane viditelná. Celkový pohyb se zahrne do peněžního přehledu jednou. |
| Registrace | Přihláška a ročník, rodinná objednávka, jezdci, kapacita, merch, úhrady a vratky objednávky. | Veřejný a interní pohled sdílejí ID přihlášky. Rozpočet převezme částku, ročník a stabilní identitu platby či vratky. Rodinné kontakty, licence a přístupové odkazy zůstávají v registracích. |

Při otevření dalšího ročníku se znovu použijí ověřené identity. V roce 2027 se nově zadávají stavy spolupráce, potvrzení lidí, směny, dohody a peníze. Historie 2026 i původ starších údajů zůstávají dohledatelné. Údaje o historických Kč 2025 mají vlastní jednotku a původ. Podobné jméno či e-mail může nabídnout kandidáta k ručnímu spojení.

**Potvrzený přechod přístupů mezi ročníky.** Oba hlavní správci získají přístup i do nového ročníku ze své role u akce. Pro ostatní lidi aplikace při založení ročníku nabídne tým předchozího ročníku s jeho tehdejšími rolemi a rozsahy. Správce vybere lidi, zkontroluje či upraví navržená práva a potvrdí celý výběr najednou. Ročníková přidělení vybraným lidem vzniknou až pro potvrzený výběr. Existující uživatel dál používá stejný účet. Tento krok se týká přístupů; o obsazení konkrétní směny pro nový ročník se rozhoduje samostatně.

### Stejná firma ve dvou ročnících

**Potvrzeno 1. 12. 2026.** Při založení nového ročníku se všechny firmy z partnerského seznamu předchozího ročníku automaticky objeví jako kandidáti. Vlasta může s připraveným seznamem rovnou pracovat. Každý nový kandidát používá stávající profil firmy a aktuální kontakt. Loňské dohody, doklady, platby a plnění zůstávají u původní spolupráce.

**Kdo firmu osloví.** Odpovědnost zůstane člověku, který firmu řešil v předchozím ročníku, pokud má v novém ročníku potvrzené právo upravovat Partnery. V ostatních případech ji převezme Vlasta. Při přípravě ročníku se proto přiřazení vyhodnotí podle potvrzených přístupů v cílovém ročníku. Stejná kontrola platí pro Vlastův účet. Přiřazení firmy samo žádná práva neuděluje.

Firma i její aktuální kontakt mají společnou identitu. Zahájení další spolupráce potřebuje jen nový ročníkový záznam s odkazem na tutéž organizaci. Současná funkce `save_partner` při zakládání vyžaduje rozsah `both`. U existující organizace aktualizuje její profil a zvyšuje jeho verzi. Pro přidání známé firmy do dalšího ročníku navrhujeme samostatnou operaci, která zapíše pouze ročníkovou část. Ověří přístup ke zdrojové firmě, právo zápisu do cílového ročníku a způsobilost odpovědné osoby v tomto ročníku.

**Přejímka.** V roce 2027 je jedna firma potvrzená, druhá odmítnutá. Po založení roku 2028 se obě objeví jako kandidáti a každá má právě jeden nový ročníkový záznam. U první zůstane původní odpovědná osoba s právem úprav. Druhou převezme Vlasta, protože její původní odpovědná osoba má pro rok 2028 pouze čtení. Totéž platí, pokud dotyčný letos přístup nedostal. Pokud Vlasta mezitím firmu přidělí někomu jinému, změní stav nebo doplní poznámku, opakování přípravy jeho úpravu zachová. Aktualizovaný telefon se u firmy zobrazí v obou ročnících. Otevřená faktura a nedodané loňské plnění jsou dohledatelné u spolupráce z roku 2027. [Současný zápis Partnerů](../event-app/supabase/migrations/202611291318_partner_write_scope.sql).

## 3. Jak díly poběží společně

- **Web a zápisy.** Zachovat statickou aplikaci Next.js na stávajícím hostingu a Supabase Auth/PostgreSQL. Seznam načítá potřebná data ročníku. Náročné nebo citlivé podrobnosti lze načíst až při otevření. Databáze u každého zápisu ověřuje účet, rozsah a stav ročníku. Zápis a audit autora proběhnou najednou. Souběžná změna stejného údaje zachová druhému editorovi koncept. U finančního pohybu opakování stejného požadavku po ztrátě odpovědi vrátí výsledek prvního zápisu. Obecné partnerské formuláře mají dnes jen část tohoto chování.
- **Přístupy.** Pro každý ročník oddělit přístup do modulu, čtení a změny údajů, peníze a správu oprávnění. Stávající `edition_members` již otevírá Partnery a partnerský audit. Koordinátor Crew dnes v připraveném SQL vidí celý ročník. Před zavedením vedoucího jedné kategorie potřebuje vlastní rozsah v databázi. Oprávnění se uplatní také na součty, export, přílohy a historii. Podkladová jména pro platbu a osobní personální poznámky mají odlišný účel.
- **Odměny Crew.** Stávající SQL přiznává přístup k odměnám správci Crew včetně zděděného správce a koordinátorovi s ročníkovým finančním oprávněním. Cílové pravidlo vyžaduje samostatný přístup k odměnám s rozsahem oblasti nebo celého ročníku. Výchozí celý ročník mají jen Vojta a Vlasta. Před aktivací zkontrolovat také finanční obsah v auditu. Přejímka ověří, že vedoucí bez grantu obsadí směnu bez zobrazení částek a po přidělení čtení pro registraci uvidí odměny registrace. Přístup pro VIP i možnost upravovat částky se posuzují samostatně.
- **Uživatelé.** V Nastavení správce zvolí člověka, ročník, modul a rozsah. Uvidí výsledná i zděděná práva. Existující ověřený účet dostane členství, nový účet pozvánku. Pro privilegované Auth operace navrhujeme jednu Supabase Edge Function, která ověří volajícího a povolený rozsah. Tajemství zůstane na serveru. Nedokončenou pozvánku lze dohledat, odvolat či opakovat. Odebrání přístupu platí při dalším požadavku i s otevřenou relací. Posledního účinného správce chrání server i při souběžných změnách. Zděděná práva se mění u jejich zdroje.
- **Peníze.** CZK se uchovávají v celých haléřích. Neznámá částka a nula jsou rozdílné stavy. Opravný pohyb má vazbu na původní zápis. Osobní platba zaznamená výdaj akce a dluh vůči člověku. Následné proplacení sníží tento dluh a promítne se do peněz pořadatele. Náklad akce se přitom započítá jednou. Věcné plnění má popis a případné ocenění. Sníží peněžní závazek pouze tehdy, pokud se tak organizátor a protistrana domluvili.
- **Registrace.** V původní kopii přibyly k objednávkám, platbám a kontrolám také migrace pro vratky, poštu a rodinnou samoobsluhu. Pro integraci použít skutečné zdrojové ID platby a ID vratky, vyhodnocovat ročník a provozní režim. Opakované doručení a rozpis startovné/merch nesmějí znásobit příjem. Nevyřešená platba má být v přehledu k přiřazení. Samoobslužný přístup rodiny nezakládá interní účet pořadatele. Před propojením porovnat aktuální SQL v obou kopiích včetně novějších změn veřejných registrací a domluvit vlastníka společného rozhraní.
- **Provoz a obnova.** Fiktivní demo, oddělené místní testování a sdílený web mají zřetelně rozlišitelné údaje. Dnešní cesta `/aplikace-test/` používá skutečný společný backend. Před živým DDL určit projekt, přečíst katalog, porovnat stav migrací, vymezit rozsah a obnovit odpovídající zálohu mimo živý cíl. Základem je úplná šifrovaná vzdálená kopie doplněná vzdáleným ukládáním změn podle [lhůt jednotlivých období](73-KANCELAR-A-PROVOZ-V-TERENU.md) včetně databáze/Auth, bajtů příloh, konfigurace a přístupů potřebných k obnově. Zahrnout aktuální SQLite po dobu místních zápisů. Obnovovací klíč mít dostupný mimo zálohovaný systém. Při přejímce stáhnout vzdálenou kopii, obnovit ji, přihlásit dvě různé role, otevřít přílohu a změřit dobu obnovy. Při návratu verze webu lze vrátit původní artefakt. Návrat dat musí vypořádat zápisy vzniklé od snímku.

### Příklady pro ověření celé aplikace

**Pozdní úhrada po archivaci · potvrzeno 1. 12. 2026.** Vojta nebo Vlasta u původní faktury použije „Zapsat pozdní úhradu“. Úhrada má skutečné datum přijetí a vazbu na fakturu a finanční položku původního ročníku. Archiv zůstane zamčený. Návrh pro vývoj je připojit samostatný finanční pohyb s autorem zápisu, nebo přiřadit převod, který už je evidovaný. Běžný zápis do archivované faktury a změna partnerovy dohody zůstanou uzamčené.

**Přejímka.** Partner doplatí 10 000 Kč dne 12. ledna 2028 na fakturu závodu 2027. Dluh k 31. prosinci 2027 činí 10 000 Kč, po přiřazení lednové úhrady činí 0 Kč. Přehled přijatých plateb za leden ukáže 10 000 Kč jednou. Již evidovaný převod i opakování požadavku po ztrátě odpovědi zachovají jediný příjem. Server ověří oprávnění k této operaci pro ročník faktury. Běžný čtenář ji nemůže provést. Jde o zadání pro vývoj skutečných úhrad.

| Fiktivní situace | Očekávaný výsledek |
| --- | --- |
| Partner potvrdí 30 000 Kč, zaplatí 12 000 Kč a věnuje věcné ceny za 5 000 Kč navíc. | Dva samostatné sloupce nahradí dnešní „Kč real“. Sloupec **Kč** ukáže 12 000 Kč a sloupec **Bartr** ukáže 5 000 Kč. Peněžní doplatek je 18 000 Kč. Po vratce 2 000 Kč ukáže Kč hodnotu 10 000 Kč, Bartr stále 5 000 Kč. Věcné plnění bez ocenění zůstane dohledatelné s neurčenou hodnotou. |
| Vlasta ručně uzavře spolupráci s doplatkem 18 000 Kč a jedním nedodaným plněním. Později ji znovu otevře. | Stav spolupráce lze změnit v obou směrech. Doplatek i plnění zůstávají odpovědným lidem viditelné až do skutečného vypořádání. Znovuotevření zachová identitu spolupráce, její historii i doklady. |
| Partner pošle 12 000 Kč za dvě faktury. Vlasta zatím ví, od kterého partnera platba přišla. Později přiřadí 7 000 Kč první faktuře a 5 000 Kč druhé. | V ročníkové spolupráci i rozpočtu je od začátku jeden příjem 12 000 Kč. Částka k přiřazení postupně klesne z 12 000 Kč na 5 000 Kč a na nulu. Přiřazení změní zůstatek každé faktury a zachová výši celkového příjmu. |
| Organizátor zaplatí soukromě materiál za 1 600 Kč. Akce mu vrátí 1 000 Kč. | Náklad akce je 1 600 Kč, z prostředků pořadatele odešlo 1 000 Kč a člověku zbývá proplatit 600 Kč. |
| Na sobotní registraci jsou potřeba dva lidé. Jeden účast potvrdil, druhý odpověděl jen na pátek. | Sobotní přehled ukáže jedno obsazené místo ze dvou. U vedoucího je vidět jedno chybějící místo i bez ruční eskalace. |
| Jedna objednávka zahrnuje dvě startovná po 800 Kč a tričko za 400 Kč. Platba přijde dvakrát jako oznámení a pak se doloží vrácení 400 Kč za tričko. | V peněžním přehledu je jeden příjem 2 000 Kč a jedna vratka 400 Kč. V rozpadu zůstane po 800 Kč na jezdce. |

**Přejímka mobilního pohledu Crew.** Člověk přidělený na sobotní registraci otevře vlastní směnu. Na první obrazovce jsou jeho instrukce a vedoucí. Jedním klepnutím získá jména spolupracovníků ze stejné směny. Odpověď pro tento přehled obsahuje pouze jména. Mimo vlastní směnu přístup zaniká při příštím načtení. Pro implementaci navrhujeme použít výslovnou vazbu přidělení na konkrétní směnu. Samotná shoda dne, volného textu nebo kategorie nestačí. Přístup prověří i druhá směna téže kategorie a odebrání původního přidělení.

## 4. Co projít v tomto chatu

### Správa přístupu v aplikaci

Návrh obrazovky **Nastavení → Uživatelé** zachová tři samostatné úkony. Zápis osoby na směnu může skončit pouhým uložením směny. Oprávněný správce může samostatně přizvat nového člověka nebo přiřadit existujícímu účtu ročník, modul a rozsah. Před uložením uvidí výsledek lidskou řečí, například „2027 · Crew · vedoucí registrace · bez odměn“. Stav pozvánky musí být odlišitelný od aktivního přístupu.

| Průchod pro přejímku | Výsledek |
| --- | --- |
| Vedoucí zapíše člověka na sobotní směnu. Správce ho později přizve jako člena Crew. | Původní přidělení zůstane zachované. Po přijetí pozvánky a ověřeném propojení účtu s přidělením člověk vidí svou směnu. Členství v Partnerech i finanční přístup vyžadují vlastní oprávnění. |
| Správce odešle pozvánku, zopakuje požadavek po ztrátě odpovědi a poté čekající pozvánku odvolá. Příjemce otevře původní odkaz. | Správce dohledá stav jedné pozvánky. Odvolaná pozvánka neaktivuje členství ani po přihlášení příjemce. Opakované přijetí platné pozvánky má jeden výsledek. |
| Jednomu uživateli je odebrán pouze přístup k odměnám registrace v roce 2027, zatímco má otevřený přehled směn. | Při dalším požadavku databáze odmítne chráněné údaje a klient dříve načtené odměny skryje. Oprávnění k obsazování směn a nezávislé přístupy do jiných ročníků zůstanou zachované. |

### Pořadí společných průchodů

| Společný průchod | Co se má rozhodnout | Co dostane následující vývojář |
| --- | --- | --- |
| Vojta a Vlasta plánují ročník | Oba otevřou nový ročník a jeho správu i bez opakovaného přidávání sebe sama. Pro ostatní členy vyberou z loňského týmu lidi a po případných úpravách hromadně potvrdí jejich práva. | Zkouška se třemi dalšími účty. První si po potvrzení zachová roli, druhý dostane upravený rozsah a třetí, nevybraný, přístup z tohoto převodu nezíská. Opakování stejného potvrzení nevytvoří duplicitní členství a práva ve zdrojovém ročníku se zachovají. |
| Vlasta projde jednoho partnera od oslovení po uzavření | Potvrzené jsou dva sloupce Kč a Bartr, ruční uzavření i s otevřenými závazky a možnost později rozdělit jednu platbu mezi faktury. Převod starších stavů je potvrzený v první implementační kartě níže. | Přechody stavů a výše uvedené příklady plnění, platby, vratky a pozdějšího přiřazení. |
| Vedoucí obsazuje pátek a sobotu | Potvrzeno: vedoucí ve své oblasti může přidat člověka na směnu a po domluvě potvrdit jeho účast. Ve výchozím nastavení mají přehled všech odměn jen Vojta a Vlasta. Vedoucí smí číst odměny své oblasti po výslovném přidělení. Člen vidí vlastní práci a na vyžádání jména kolegů na stejné směně. Potřebný počet míst směny mění jen Vojta a Vlasta. Vedoucí i vedení vidí, kolik míst čeká na potvrzenou osobu. | Přejímka se dvěma oblastmi: vedoucí registrace smí obsadit a potvrdit sobotu na registraci, zápis do VIP musí databáze bez dalšího přidělení odmítnout. |
| Vedení uzavírá rozpočet a přebírá aplikaci | Pozdní úhrada partnerské faktury má potvrzený postup. Jeden výdaj 10 000 Kč lze rozdělit např. na 7 000 Kč pro závod a 3 000 Kč pro afterparty. U platby 11 000 Kč na fakturu za 10 000 Kč zbude 1 000 Kč partnerovi k dalšímu přiřazení nebo vratce. Členění ani přiřazení nevytváří druhý pohyb. Lhůty obnovy určuje dokument 73. | Rozhraní mezi moduly, příklady součtů, pořadí vydání, postup návratu a akceptační seznam. |

Rozhodnutí o tarifu, přístupu do cílového projektu, konkrétních účtech či spuštění skutečného importu se vedou jako provozní závislosti. Lze připravit použitelné zadání pro místní vývoj i s dosud nedostupným produkčním přístupem.

## 5. Samostatné dodávky pro Sol 6.2

Pro nejbližší vývoj platí [rozsah první verze](74-PRODUKTOVE-ROZHODNUTI.md). Hlavní priority jsou Partneři, Personál a Rozpočet. Brigády mají samostatný pracovní přehled a společný adresář osob s Personálem. Finanční základ vzniká už s Partnery. Provozní integrace a širší správa přístupů mají vlastní pořadí.

| Pořadí a dodávka | Z čeho vycházet a co předat | Kdy je celek použitelný |
| --- | --- | --- |
| 1. Partneři v denní práci | Kód na `8176c39`, původní partnerské stavy a existující finanční položka a faktury. Oddělit dokončení obchodního postupu od dílčí dodávky skutečných úhrad. | Uživatel najde aktivního partnera, po odmítnutí jej dohledá filtrem, zachová plnění po znovuotevření. Zápis částečné platby jednou upraví přehled spolupráce i rozpočet. |
| 2. Ručně použitelná Crew | Ročníkové role, kategorie a pracovní řádky. V odděleném cíli nejprve vyzkoušet založení a práci bez importu. | Jedna osoba má dvě práce, potvrzení páteční směny ponechá sobotní místo volné. Vedoucí a člen uvidí jen povolené údaje. Historická odměna se do nové dohody nepřenese. |
| 3. Rozpočet a finance vedení | Rozšířit partnerskou položku na samostatné příjmy a výdaje, úhrady, barter a proplacení. | Vojta i Vlasta vidí plán, skutečné pohyby a otevřené zůstatky v celém ročníku. Částečná úhrada partnera i osobní výdaj se započtou právě jednou. |
| 4. Jednotní uživatelé a pozvánky | Navázat na existující Auth, partnerská členství, Crew a samostatné finanční granty. Práva potřebná pro předchozí celky se ověřují od začátku. | Pozvánka, její opakování, skutečné doručení a návrat po obnově hesla, odebrání přístupu v otevřené relaci, souběžný pokus odebrat posledního správce. |
| 5. Moje práce a provozní převzetí | Připojovat každou již fungující oblast po částech. Celý systém převzít po nacvičení vzdálené obnovy. | Viditelná blokace má termín, odpovědnou osobu a cestu k vyřešení. Z obnovené kopie lze otevřít finanční doklad s přílohou a ověřit rozdílná oprávnění. |

Každý celek bude mít při předání vstupní větev, dotčené soubory, pravidla a příklad, závislosti na souběžné práci, očekávaný výsledek testu a samostatný stav vydání. U skutečného převodu Crew bude další krok podmíněný výslovným souhlasem s konkrétním plánem. Příprava zálohy a ověřená obnova předcházejí prvnímu zásahu do živé DB.

**Přechod na Sol 6.2** je vhodný, když společná pravidla, která mohou změnit data, práva nebo význam částek, mají odpověď nebo vědomě odložený rozsah. První dodávka musí mít úplné zadání a výsledek ověřitelný na fiktivních datech. Nový model dostane konkrétní úkol a několik přesných odkazů na zdroje. Důkaz místního běhu a povolení změnit sdílený cíl zůstanou u každé dodávky samostatně.

## První karta pro implementaci po schválení

Při předávání první dodávky patří ke stavům také navazující mobilní seznam. Měřitelný výsledek, pravidlo dokončení otevřeného plnění a pořadí dalších celků určuje [produktové rozhodnutí](74-PRODUKTOVE-ROZHODNUTI.md).

**Partnerské stavy a výchozí filtr.** Uživatel otevře aktivní ročník, vidí kandidáty a rozjednanou práci, odmítnuté lze vrátit jedním filtrem. Text stavu, filtr, řazení, historie, tabulka i detail používají stejný význam. Potvrzený převod stávajících hodnot je `neosloven → Kandidát`, `osloven → Oslovený`, `potvrzen → Potvrzeno`, `zamítnut → Odmítnutý`. „Řeší se“ a „Uzavřeno“ vznikají rozhodnutím u dané spolupráce. Původní stav se zachová v historii. Datum dalšího kontaktu je dobrovolné.

Výchozí soubory jsou `event-app/src/lib/model.ts`, `src/lib/partner-list.ts`, `src/components/partners-app.tsx`, `src/lib/backend.ts` a partnerské migrace. Postup začíná kontrolou v obou kopiích. Návrh změny zahrnuje chování již otevřeného staršího klienta a samostatný návrat předchozího webového artefaktu. Nové SQL má vlastní soubor. Dokončení kroku se ověří na dvou ročnících stejné firmy, čtenáři a editorovi. I po odmítnutí, návratu a konfliktu zůstane původní plnění a doklad dohledatelný. Další karta pro finanční pohyby použije stejnou ročníkovou položku. V dnešní místní verzi je její směr omezený na partnerský příjem.

## Podklady

[Výchozí architektura a matice](69-ARCHITEKTURA-A-AKCEPTACE.md) · [Partnerské částky](70-PARTNERSKE-CASTKY.md) · [Fakturace](71-PARTNERSKE-FAKTURY.md) · [Stav nasazení webu](68-TESTOVACI-WEB.md) · [Ochrana správců](65-CREW-CLENSTVI-A-OCHRANY-SPRAVCU.md) · [Finanční model a etapy](11-FINANCE-IMPLEMENTACNI-PLAN.md) · [Předprovozní přejímka](45-PREDPROVOZNI-PROTOKOL.md) · [Rozhodovací log](DECISIONS.md)

Místní dokumenty 13–20, rozdílné verze zadání a novější registrační SQL se kontrolují i v původní pracovní kopii. Dřívější doporučení „Vlasta jen vlastní partneři“ je pro rozpočet 2027 nahrazené potvrzením z 30. 11. 2026.
