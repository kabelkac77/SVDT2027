# SVDT 2027 — cílová architektura a přejímka

## Potvrzené zadání

První vydání zahrnuje Partnery, Personál, Brigády a samostatný Rozpočet. Personál a Brigády sdílejí osobu. Rozpočet vlastní ročníkové příjmy, výdaje a úhrady a poskytuje partnerské částky v rozsahu oprávnění. Přijatou částku zadá pořadatel jednou u partnera nebo v rozpočtu. [Závazný rozsah a přejímka první verze](74-PRODUKTOVE-ROZHODNUTI.md).

Partneři, Crew a Rozpočet jsou v tomto pořadí hlavními moduly. Vývoj provádí přímo Codex. Aplikace používá společný ročník, české pracovní tabulky, Exo a stávající barvy SVDT. Provozní moduly a rozpracované veřejné registrace mají vlastní návaznosti. Před zápisem zkontrolovat obě pracovní kopie a u překryvů koordinovat konkrétní soubory.

## Doporučená architektura

| Část | Vlastník údajů a odpovědnost |
| --- | --- |
| Jádro | Událost, ročník, archiv, identita účtu, osoby a organizace. Osoba může být evidovaná bez účtu. Rozsah čtení, zápisu i auditu kontroluje databáze. |
| Partneři | Globální profil firmy a kontakt. Každý ročník má vlastní oslovení, poznámku, ownera, stav a termín. Potvrzené partnerství nese plnění a důkazy. |
| Crew | Kategorie, potřeba práce pro termín, přidělení a samostatné dohody o odměně. Konkrétní potvrzená osoba obsadí místo. Jedna osoba může mít více prací. |
| Finance | Ročníková položka, plán, dohoda, doklad, skutečný peněžní pohyb, osobní výdaj a jeho proplacení. CZK v celých haléřích. Neznámá částka zůstává prázdná. Partnerský seznam má zobrazit výsledek finanční evidence v rozsahu oprávnění. |
| Registrace | Společným bodem je přihláška jezdce a ročník. Objednávka může zahrnovat více jezdců a položek merche. Registrační služba vlastní rezervace a rozdělení platby. Budoucí napojení na rozpočet musí rozpoznat jeden příjem i při opakovaném doručení. |

Statický web může zůstat na Active24/Websupportu. Návrh pro správu účtů používá jednu Supabase Edge Function pro ověření správce a odeslání pozvánky. Ostatní zápisy provádějí databázové RPC v kontextu uživatele. Členství v Crew nebo právo zadat výdaj se nesmí získávat plošným přidáním do partnerských členství. Správa uživatelů má zobrazit účinná i zděděná oprávnění a chránit posledního správce. Projektová metadata, klíče a konfigurace pro nasazení patří do neveřejného provozního prostředí.

Web pod /aplikace-test/ dnes používá stejné účty a databázi jako místní aplikace. Pro změny schématu použít nejprve izolované prostředí. Před živým DDL ověřit projekt, katalog, rozsah aktivace a obnovitelnou zálohu. Denní vzdálený balíček má zahrnout PostgreSQL/Auth, bajty a vazby Storage, konfiguraci, sestavení a místní zdroje včetně aktuální SQLite, dokud v ní probíhají zápisy. Převzetí vyžaduje nezávislé stažení, izolovanou obnovu a kontrolu přístupů. Podrobnosti jsou v dokumentech 29, 31, 34 a 45.

### Oprávnění v ročníku

Vojta a Vlasta mají v celé interní aplikaci stejnou roli hlavního správce SVDT. Oba mají všechna aplikační oprávnění napříč moduly a ročníky. Ostatním se přístup omezuje na výslovně přidělený ročník, oblast a činnost. Samotné přihlášení jim interní evidenci neotevře.

| Přístup | Partneři | Crew | Finance | Správa lidí |
| --- | --- | --- | --- | --- |
| Hlavní správce SVDT (Vojta i Vlasta) | Všechny firmy, kontakty, dohody a plnění | Celý Personál, Brigády, obsazení i odměny | Celý rozpočet, všechny doklady a pohyby | Všechny pozvánky, účty, aplikační přístupy a nastavení ve všech ročnících |
| Přihlášený účet bez přiděleného přístupu | Žádný | Žádný | Žádný | Žádná |
| Čtenář nebo editor Partnerů | Číst nebo také měnit spolupráci a profil v dostupném ročníku | Jen se zvláštním členstvím | Jen s finančním oprávněním, včetně částek v partnerském seznamu | Žádná |
| Člen Crew | Podle samostatného přidělení | Na úvod vlastní přidělená práce a kontakt na vedoucího. Na vyžádání jména kolegů na stejné směně. | Žádný přístup k odměnám ostatních | Žádná |
| Koordinátor Crew | Podle samostatného přidělení | Obsazení a domluvy ve svěřeném ročníku | Odměny jen s příslušným finančním oprávněním | Žádná |
| Vedoucí oblasti Crew (cílová role) | Podle samostatného přidělení | Může přidělit člověka na konkrétní směnu ve své oblasti a po domluvě potvrdit jeho účast. | Čtení odměn lidí ve svěřené oblasti pouze po výslovném přidělení. Výchozí přehled všech odměn mají jen Vojta a Vlasta. | Samostatné oprávnění |
| Finanční editor | Podle samostatného přidělení | Podle samostatného přidělení | Výdaj, úhrada a doklad v povolené oblasti | Žádná |
| Pověřený správce dílčího přístupu | Dle výslovného přidělení | Dle výslovného přidělení | Dle výslovného přidělení | Pouze delegovaný modul a ročník. Hlavní správu mu tato role neuděluje. |

Hlavní role je přidělená na úrovni akce SVDT, navázaná na ověřený účet a kontrolovaná na serveru. Platí také pro interní část registrací a provozní moduly. Oba hlavní správci mají přístup ke všem operacím, které daný modul dovoluje v aktuálním stavu záznamu. Zamčený archiv, zápisy do historie a ochrana posledního účinného hlavního správce se uplatní i pro vedení.

Pozvánka eviduje příjemce a plánované členství. Po přijetí se sváže s ověřeným ID účtu. Opakované odeslání nesmí založit druhé členství. Při odebrání přístupu kontroluje databáze účinná práva při dalším požadavku, i s dosud platnou relací. Odebrání posledního správce se odmítne i při dvou souběžných žádostech. Zděděnou roli lze měnit jen v místě, které ji uděluje. Audit přístupů je omezený stejným rozsahem jako správa.

### Registrace a rozpočet

V původní pracovní kopii jsou samostatné registrační migrace `202611290001` až `202611290004`. Pokrývají objednávku a rezervace, pohyby a rozdělení úhrady, pokusy o platbu kartou a ruční vyřešení platby. Jezdec se váže přes `registration.riders.rider_id` a ročník na `operations_registrations`. Závodník, objednavatel a interní účet mohou být různé osoby. Vazba do rozpočtu má převzít každý finanční pohyb jednou, s odkazem na zdroj a režim. Rozdělení ceny mezi jezdce a merch nemá vytvářet další příjem. Před integrací porovnat aktuální práci v obou kopiích, hlavně registrační SQL, `web/registrace/`, partnerské UI, společný plán migrací a dokumenty se souběžnými změnami.

## Pořadí funkčních dodávek

1. Ověřit vývojový základ a CI. Pád V8 na 798a88d se ve druhém pokusu stejného workflow neopakoval. Příčina zůstává otevřená.
2. Oddělit zápis ročníkové spolupráce od profilu firmy. Rozsah prvního místního kroku je níže.
3. Dokončit Partnery včetně použitelných stavů a minimálního finančního zápisu. Odhad musí jít založit už při oslovení, částečná úhrada patří k existující položce.
4. Aktivovat vymezenou Crew pro ruční práci, ověřit ji více účty. Převod skutečné místní evidence až po samostatném výslovném pokynu, náhledu rozdílů a ověřené obnově.
5. V první verzi dodat ruční ročníkový rozpočet včetně samostatných výdajů, úhrad a osobních proplacení. Finanční základ vzniká už s Partnery. Přístupy k rozpočtu ověřit od prvního použití. Širší správu účtů a automatické integrace lze vydat samostatně.

## První změna Partnerů

Seznam i úplný formulář u existujícího partnera určují, které údaje editor změnil. Ročníkový zápis kontroluje verzi oslovení. Zápis do společného profilu kontroluje verzi organizace. Při úpravě obou částí se kontrolují obě verze a změny se uloží společně. V obou případech se ověří ročník, právo editora a příslušnost partnera k organizaci. Zápis do auditu zachytí autora a změněnou část. Starší úplný formulář dál používá původní kontrakt save_partner.

| Přejímací scénář | Očekávaný výsledek |
| --- | --- |
| Dva lidé mají otevřenou stejnou firmu v různých pracovních ročnících a uloží poznámku | Obě poznámky zůstanou u správných ročníků. Verze společného profilu se nezvýší. |
| Dva lidé změní tentýž ročníkový záznam | První změna se zachová, druhý uvidí konflikt. Odmítnutý pokus nevytvoří další audit. |
| Jeden člověk mění kontakt, druhý domluvu | Úprava kontaktu zachová ročníkovou verzi. Ročníková domluva zachová aktuální kontakt firmy. |
| Editor změní ve formuláři kontakt i stav | Obě změny musí projít společně, včetně kontroly souběhu. |
| Odmítnutý partner se vrátí | Původní partnerství a plnění zůstanou dohledatelné. Opětovné potvrzení nevytvoří druhé partnerství. |
| Archiv, čtenář a cizí ročník | Provozní zápis je odmítnutý. Archiv rozlišuje ročníkovou spolupráci a aktuální kontakt firmy. |

Migrace 202611291318 mění stávající funkci novým migračním souborem a zachovává její podpis i databázová oprávnění. Pro budoucí vydání nejdříve ověřit aktualizovanou funkci na cíli, potom vydat klienta. Tato lokální změna nezavádí doklad o úspěchu po ztrátě odpovědi. Nové finanční pohyby budou vyžadovat identitu požadavku a bezpečné opakování.

### Přejímka přes dvě přihlášení na místním cíli, 29. 11. 2026

Statický export pod cestou `/aplikace-test/` komunikoval přes místní HTTP se Supabase Auth 2.199.0, PostgREST 13.0.7 a PostgreSQL 18.6. Použity byly tři partnerské migrace, dvě dočasná přihlášení heslem, tři fiktivní ročníky a jedna testovací organizace. Každý účet měl vlastní relaci v Chromu. Služby i dočasná databáze byly po běhu odstraněny.

| Průchod | Ověřený výsledek |
| --- | --- |
| Oba editoři otevřeli stejnou firmu. Každý uložil poznámku ve svém ročníku. | Obě okna dostala potvrzení. Po novém načtení zůstaly obě poznámky ve správném ročníku. |
| Jeden editor změnil telefon, druhý současně poznámku ve stejném ročníku. | Obě změny prošly. Nový telefon se zobrazil i ve druhém ročníku. |
| Oba měli otevřenou tutéž verzi ročníkové poznámky a postupně uložili odlišný text. | Druhý dostal konflikt a viděl svůj koncept. Po vyžádaném zahození konceptu viděl první uloženou změnu. |
| Editor přešel do ročníku, kde měl pouze čtení. Ke třetímu ročníku neměl členství. | Čtenář viděl partnera. Formulář nenabídl zápis a databáze odmítla i požadavek na uložení z téže relace (HTTP 403). Dotaz na třetí ročník vrátil prázdný výsledek. |
| Uživatel odešel s rozepsaným neplatným kontaktem a ve stejné kartě se přihlásil druhý účet. | Druhý účet načetl uložený kontakt. Koncept, chybové hlášení a výběr předchozího uživatele jsou vázané na jeho pracovní pohled. |
| Kontrola v databázi po dokončení | Pět úspěšných změn vytvořilo pět záznamů auditu se správným účtem i rozsahem. Konflikt ani odmítnutý zápis čtenáře další záznam nevytvořily. |

Na sdíleném webu čeká samostatné schválení cíle a rozsahu, kontrola katalogu, obnovitelná záloha a řízené vydání. Doručení obnovovacího e-mailu, OAuth a práce s provozními účty se tímto průchodem neověřovaly.

## Produktová rozhodnutí a otevřené body

- Potvrzeno 30. 11. 2026. Dnešní „Kč real“ nahradí dva samostatné sloupce **Kč** a **Bartr**. Kč ukáže přijaté peníze po vratkách. Bartr ukáže zvlášť hodnotu přijatého věcného plnění, pokud je oceněné.
- Vlasta může spolupráci ručně uzavřít i znovu otevřít. Doplatek a nedodané plnění zůstanou v přehledu odpovědných lidí i po uzavření.
- Platbu od partnera lze evidovat jednou a rozdělit ji mezi faktury hned nebo později. Peněžní příjem se započítá při zápisu platby. Pozdější přiřazení změní zůstatky dotčených dokladů.
- Rozhodnuto 30. 11. 2026. Vojta i Vlasta vidí a upravují celý rozpočet 2027 a mohou samostatně zapsat vlastní výdaj a úhradu. Vojta i Vlasta rovněž spravují pozvánky a oprávnění k interní aplikaci pro rok 2027. Přiřazení rolí skutečným účtům patří do samostatné aktivace. [Aktuální principy a předání](72-PRINCIPY-A-PREDANI-VYVOJE.md).
