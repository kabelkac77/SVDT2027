# Partnerský odhad a potvrzená částka

## Stav k 29. 11. 2026

Místní vývojová větev umožňuje přímo v partnerské tabulce zvolit **Kč odhad** nebo **Kč potvrzené**, zadat částku a uložit ji. Obě hodnoty patří k oslovení v jednom ročníku. Lze je zadat už při jednání. Prázdné pole označuje neznámou částku a lze k němu přejít i z dříve zadané hodnoty. Nula je známá hodnota. Oba sloupce řadí číselně, prázdné a nepřístupné hodnoty zůstávají na konci.

V demu tytéž buňky zobrazují příjmy ze stávajících ukázkových Financí a otevírají jejich přehled pro danou organizaci. Pokud je u více ukázkových příjmů některá potvrzená částka neznámá, zůstává neznámý i její součet.

## Zdroj a oprávnění

Jediným zdrojem sdílených částek je příjmová položka `svdt_finance.items` v CZK, napojená na konkrétní `partner_prospects.id` a ročník. Odhad a dohoda se ukládají jako celé haléře. Při pozdějším doplnění faktury a úhrad se použije ID této položky. Stav partnera, plnění, historické celé Kč z roku 2025 a pohyby peněz mají vlastní význam.

Přístupová tabulka `svdt_finance.partner_grants` rozlišuje čtení a zápis. Rozsah se vztahuje na partnery přidělené uživateli nebo na všechny partnery vybraného ročníku. Platí pouze pro člena tohoto ročníku. Osobní rozsah se odvozuje od aktuálního ownera. Odebráním členství zanikne i navázaný grant. Archiv umožňuje čtení podle grantu. Migrace zakládá prázdnou tabulku oprávnění. Přidělení skutečným účtům a způsob správy grantů jsou samostatné kroky.

Čtecí RPC vrací pouze povolené řádky vybraného ročníku. Při chybě finanční služby se v seznamu zobrazí vysvětlení s možností opakovat načtení. Zápisové RPC kontroluje účet, ročník, rozsah a verzi položky. Každé uložení zachová původní i novou hodnotu, autora a identifikátor požadavku v `svdt_finance.partner_amount_changes`. Tento finanční audit zároveň slouží k rozpoznání opakovaného požadavku. Do obecné partnerské historie se finanční hodnoty nekopírují.

U již existujícího partnera potvrzuje změnu odpovědnosti správce ročníku, pokud dosavadní nebo nová odpovědná osoba má v daném ročníku finanční rozsah vázaný na své partnery. Pravidlo vynucuje databáze. Běžné úpravy včetně poznámek zůstávají dostupné podle stávajících rolí. Založení nového oslovení dál respektuje pravidla výběru odpovědné osoby.

Pro další vydání je připravena samostatná migrace `202612091410_partner_owner_policy.sql`. Její aktivaci lze ověřit čtecí kontrolou katalogu `event-app/supabase/partners-preflight-readonly.sql` a následnou provozní přejímkou schválených rolí.

## Přejímka

| Průchod v odděleném místním prostředí | Výsledek |
| --- | --- |
| Editor zadal 1 500,50 Kč. Server změnu uložil, doručení odpovědi do prohlížeče bylo přerušeno. | Po opětovném uložení ze stejného formuláře zůstala jedna změna odhadu. Databáze uchovala 150 050 haléřů. |
| Editor zadal potvrzenou nulu, poté ji vyprázdnil a znovu zadal nulu. | Po obnovení stránky se zachovala poslední známá hodnota. Odhad zůstal stejný. |
| Dva formuláře otevřely stejnou verzi a pokusily se změnit dohodu. | Druhý zobrazil konflikt a ponechal koncept. Po vyžádaném načtení zobrazil uloženou hodnotu. |
| Přihlášený finanční čtenář otevřel partnera a přešel do ročníku bez finančního grantu. | V prvním viděl částku pouze ke čtení. Ve druhém částku nedostal. Databázové testy navíc ověřily odmítnutí zápisu čtenáře, odebrání rozsahu po změně ownera i uzamčení archivu. |
| Kontrola databáze po uživatelském průchodu | Jedna příjmová položka, čtyři přijaté změny s autorem. Nevznikla úhrada ani potvrzené partnerství. |
| Obnova logického snímku místního PostgreSQL do prázdné databáze stejného testovacího clusteru | Porovnání všech položek, grantů a finančních auditních záznamů prošlo. Přímé čtení tabulky položek klientskou rolí zůstalo zakázané. |

Prošlo 314 aplikačních a databázových testů, 18 partnerských a finančních prohlížečových scénářů, kontrola TypeScriptu a statický export. Přihlášený průchod použil samostatné Supabase Auth, PostgREST a PostgreSQL s fiktivními účty a daty.

## Před vydáním

Na schváleném cíli ověřit katalog, plán migrací, příslušnost ročníku a obnovu zálohy. Pro tuto dodávku musí katalog obsahovat tři tabulky schématu `svdt_finance` s RLS, bez přímého klientského přístupu, a funkce `public.partner_amounts(uuid)` a `public.save_partner_amount(uuid,uuid,text,bigint,integer,uuid)` s EXECUTE pro authenticated. Pro kontrolu zálohy zahrnout všechny tři finanční tabulky do seznamu povinných relací. Před spojováním změn z původní pracovní kopie sladit také nezávislé migrace registrací a jejich rozpracovanou kontrolu katalogu.

Aktivace na sdíleném webu, vzdálená záloha skutečné aplikace a přiřazení finančních oprávnění zůstávají k samostatnému schválení. Fakturace, platby a význam sloupce „Kč real“ zůstávají otevřené.
