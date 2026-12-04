# Předání vývoje organizační aplikace SVDT 2027

_1. 12. 2026 · pracovní zadání pro Codex Sol 6.2 · první dodávka Partnerů_

> Od 4. 12. platí [nové rozdělení práce](HANDOFF-CLAUDE.md). Původní výchozí větev a pokyny pro Sola níže patří k této starší kartě. Výsledky přejímky zůstávají v platnosti pro uvedené verze.

## Kde začít

Výchozí větev v [repozitáři SVDT2027](https://github.com/kabelkac77/SVDT2027) je `codex/partneri-rocnik`. Navazuje na [PR82](https://github.com/kabelkac77/SVDT2027/pull/82) a obsahuje také místně vyzkoušené částky a faktury Partnerů. Poslední změna aplikačního kódu před tímto předáním je `8176c39`, poslední předchozí produktové rozhodnutí je `23669e9`. Při startu porovnej výchozí SHA z předávací zprávy se vzdálenou větví a ověř návaznost případných novějších commitů. Vývojovou větev založ z dohodnutého základu.

| Co potřebuješ zjistit | Kde je platná odpověď |
| --- | --- |
| Co má tým v první verzi opravdu dělat, co zůstává ruční a jak se to převezme | [Produktové rozhodnutí 74](74-PRODUKTOVE-ROZHODNUTI.md) |
| Kdo vidí které údaje, co patří osobě, firmě, ročníku a rozpočtu | [Architektura a matice přístupů 69](69-ARCHITEKTURA-A-AKCEPTACE.md) |
| Jaké příklady musí projít mezi moduly a při přechodu ročníku | [Principy a implementační karta 72](72-PRINCIPY-A-PREDANI-VYVOJE.md) |
| Jak se pracuje na mobilu a jak rychle potřebujeme obnovit službu | [Kancelář a terén 73](73-KANCELAR-A-PROVOZ-V-TERENU.md) |
| Co je v kódu, co prošlo místně a co bylo zkoušeno na sdíleném webu | [Stav implementace](IMPLEMENTATION-STATUS.md), [částky 70](70-PARTNERSKE-CASTKY.md), [faktury 71](71-PARTNERSKE-FAKTURY.md), [testovací web 68](68-TESTOVACI-WEB.md) |
| Jak se evidují další požadavky a změny rozhodnutí | [Backlog](BACKLOG.md), [rozhodnutí](DECISIONS.md), [pravidla vývoje](../event-app/AGENTS.md) |

## Odpovědnost a pořadí

Sol programuje přímo v Codexu, spouští testy, udržuje dokumentaci, připravuje Draft PR a opravuje nálezy. Řídicí chat odpovídá za produktový směr, nezávislé review konkrétního commitu a audit důkazů. Rozhodnutí, které mění rozsah nebo skutečný provoz, zůstává Vojtovi. Pro první kartu doporučujeme Sol 6.2 s úrovní uvažování **High**.

V první verzi jsou čtyři přehledy. **Partneři** jsou první. Na jejich finanční položku naváže první ručně editovatelný **Rozpočet**, včetně samostatných příjmů a výdajů. **Personál** pokryje obsazení prací a směn. **Brigády** pokryjí termíny, odpovědi a skutečně odpracované hodiny nad stejným adresářem lidí. Rozpočet uzavře první vydání částečnými úhradami, zůstatky, barterem a osobním proplacením. Pořadí a akceptace dalších dodávek jsou v dokumentu 74. Přístupy a obnova patří ke každé změně sdílených dat.

Vojta i Vlasta mají v návrhu stejnou plnou správu napříč moduly a ročníky. Ostatní dostávají jen určený rozsah. Sdílené prostředí dnes má základní Partnery. Částky a faktury z této větve mají doloženou místní přejímku. Sdílená Crew čeká na aktivaci, Brigády na vlastní dodávku a celý Rozpočet na dokončení. Veřejné registrace se vyvíjejí souběžně. Pro jejich napojení platí společný ročník a identifikátory podle dokumentu 69. WhatsApp a sdílení polohy zůstávají pozdějšími možnostmi podle dokumentů 73 a 74.

## První vývojová karta · stavy a mobilní seznam Partnerů

**Výsledek pro Vlastu.** V aktivním ročníku otevře partnery, najde firmu, ručně upraví její stav a na telefonu ji po návratu znovu najde. Odmítnutou firmu dohledá filtrem. Karta může mít dva snadno kontrolovatelné commity pro stavy a pro mobilní seznam.

- [x] Převést dosavadní významy `neosloven → Kandidát`, `osloven → Oslovený`, `potvrzen → Potvrzeno`, `zamítnut → Odmítnutý`. Stavy **Řeší se** a **Uzavřeno** se zadávají ručně. Zachovat historii. Další krok a datum jsou volitelné.
- [x] Seznam, řazení, filtr, detail i historie vykládají stav shodně. Výchozí seznam skryje odmítnuté, filtr je zpřístupní. Po obnovení stránky je uložená změna vidět ve správném ročníku.
- [x] Ruční uzavření zachová otevřená plnění, fakturu a finanční zůstatek. V aktivním ročníku smí oprávněný člověk dokončit dříve sjednané plnění. Nový závazek může přidat po znovuotevření. Změna stavu sama nevytvoří platbu.
- [x] Na počítači zachovat plnou tabulku, klávesnici, řazení a vícečetné filtry. Na telefonu při 390 × 844 se při základní velikosti textu ukáže první partner před posunem. Hledání, otevření záznamu a jeho běžná úprava fungují bez vodorovného posouvání stránky. Prověřit i s běžnými hláškami přihlášeného rozhraní.
- [x] Ověřit dva ročníky jedné firmy, editora, čtenáře a uzamčený archiv na izolovaných fiktivních datech. Uložit, znovu načíst a zkusit konflikt verzí i opakování požadavku. Z původního otevřeného klienta musí při nekompatibilním zápisu zůstat novější stav i audit zachován. Popsat kompatibilitu při návratu staršího webového artefaktu.

Začni v [partnerské obrazovce](../event-app/src/components/partners-app.tsx), [modelu](../event-app/src/lib/model.ts), [seznamu](../event-app/src/lib/partner-list.ts), [přístupu k backendu](../event-app/src/lib/backend.ts) a [migracích](../event-app/supabase/migrations). Změny databázového modelu připrav jako novou migraci pro izolované ověření. Stávající migrace zachovej. Samostatnou rozpočtovou tabulku, úhrady, aktivaci Crew a registrace nechej na jejich vlastní karty.

## Ověření první karty

Pro rychlou kontrolu otevři místní `/demo` a ročník 2027. Vyhledej „Horský servis“, otevři záznam a přes **Upravit partnera** nastav **Řeší se**. Ulož, obnov stránku a firmu znovu vyhledej. Přepni na rok 2026, kde má stejná firma vlastní stav. **Stav → Odmítnutý** zpřístupní ve výchozím seznamu skrytou „Sportovní dílnu“. Na telefonu se běžná úprava otevírá ze seznamu, plná tabulka je pod **Rozšířená tabulka**.

**Migrace a slučitelnost.** `202612011520_partner_statuses.sql` využívá původní databázové klíče pro čtyři nové popisky, povoluje dva další stavy a přidává volitelný text dalšího kroku. Původní auditní řádky zůstávají uložené v původní podobě. Nový klient posílá ID požadavku. Databáze ukládá otisk požadavku a výsledek ve stejné transakci jako data a audit. Konflikt verze uchová novější změnu a neúspěšný pokus nepřidá audit. Pravidla plnění se kontrolují pod stejným zámkem spolupráce. Po uzavření lze u existujícího plnění změnit stav, termín a důkaz. Nové plnění a změna názvu vyžadují návrat do stavu **Potvrzeno**.

**Návrat webu.** Při schváleném vydání nejprve aplikovat ověřenou migraci na cíli a poté nový web. Při návratu ke staršímu artefaktu ponechat rozšířené schéma. Starší web umí pracovat s původními stavy a společným profilem firmy. Stavové volby v něm neobsahují **Řeší se** ani **Uzavřeno**. Databáze odmítne ročníkový zápis klienta bez ID požadavku nad těmito stavy, i když získal aktuální verzi. Při plném obnovení dat musí provozní postup vypořádat změny vzniklé po záloze.

**Místní ověření.** Prošly `npm run typecheck`, `npm test` (317 testů), `npx playwright test -c playwright.partner-list.config.ts` (20 scénářů) a statický export `npm run build:test-web`. Na Node 26.5.0 a v místním Chrome prošly exporty nové i původní verze s PostgreSQL 18.6, Supabase Auth 2.199.0 a PostgREST 13.0.7. Dva fiktivní účty ověřily přihlášení heslem, mobil 390 × 844, další ročník, čtenáře, archiv, konflikt a opakování po ztrátě odpovědi. Otevřený starý klient dostal konflikt verze. Po načtení aktuální verze záznamu starý artefakt narazil na databázovou ochranu nového stavu. Dva souběžné požadavky na založení vrátily stejné ID. Kontrola databáze potvrdila audit, autora a zachování faktury, částky a plnění. Dočasné služby byly ukončeny.

**Provozní přejímka.** Ověřit cílový katalog, schválenou posloupnost migrací a obnovu odpovídající vzdálené zálohy. Po schváleném vydání ověřit skutečné účty a jejich rozsah, mobilní průchod na cílovém HTTPS včetně telefonu a návrat artefaktu. Zůstatky z plateb a barteru čekají na kartu Rozpočtu.

### Opravy po review PR #83

- **Založení při výpadku.** Při dalším uložení ve stejném otevřeném formuláři klient nejdřív zopakuje původní požadavek s jeho ID. Ze stávajícího databázového potvrzení získá ID založeného partnera a případné další úpravy zapíše pod tímto ID s kontrolou verzí. Regrese v Playwrightu počká na dokončený zápis v izolované databázi PGlite a zahodí jeho odpověď. Po změně poznámky a druhém uložení databáze obsahuje jedinou firmu bez IČO, jediného partnera v ročníku a upravenou poznámku. Samostatně otevřený nový formulář může založit další firmu stejného názvu.
- **Mobilní nabídky.** Filtry **Stav**, **Owner** a **Další kontakt** se při šířkách 390, 480, 500 a 600 px vejdou na obrazovku. Playwright v každé nabídce vybral hodnotu a ověřil změnu výsledků i šířku stránky.
- **Mobilní Finance.** Na 390 × 844 se v demu zobrazují souhrny **Příjmy** a **Výdaje**. Po návratu do Partnerů je první firma vidět před posunem stránky.

Lokálně prošly TypeScript, 9 testů v `tests/database.test.ts` a 26 partnerských scénářů Playwright v Chromu. Pro obnovu zápisu se používá stávající migrace stavů. Provozní přejímka této opravy čeká na schválené vydání.

**Oprava IČO po ztraceném odmítnutí.** Klient zopakuje původní požadavek s jeho ID. Pokud databáze při opakování potvrdí porušení unikátnosti IČO při zakládání nové organizace, může stejný formulář rovnou uložit opravené IČO a rozepsanou poznámku. Při dalším nejistém výsledku klient původní požadavek dál uchová. V izolovaném PGlite prošly obě regrese. Po ztraceném odmítnutí vznikla jediná nová firma s opraveným IČO, jedním ročníkovým záznamem a původní poznámkou. Po ztraceném potvrzení úspěchu se změnila poznámka u původního záznamu. Prošel TypeScript, 9 databázových testů a všech 27 scénářů partnerské sady Playwright.

## Jak bezpečně začít a předat výsledek

1. Ověř v Gitu větev, HEAD, vzdálený repozitář a pracovní změny. Na původním Macu zkontroluj dotčené cesty v původní pracovní složce, pracovní kopii PR82 a partnerské kopii. Původní složka obsahuje souběžné registrace a další místní práci. Při překryvu nejprve porovnej konkrétní soubory. Název `origin` může v samostatné místní kopii označovat místní repozitář. Pro zveřejnění ověř skutečný cíl na GitHubu.
2. Pracuj v samostatné pracovní kopii a vlastní větvi, například `codex/partneri-stavy-v1`. Změny omez na `event-app/` a `event-app-zadani/`. Soukromé soubory, provozní dokumenty, účty a přihlašovací údaje zůstanou mimo Git, výstupy testů i review. Do nové veřejné dokumentace patří pouze zobecněná pravidla a fiktivní příklady.
3. Z `event-app/` spusť na izolovaném cíli `npm run typecheck`, `npm test` a pro tuto kartu `npx playwright test -c playwright.partner-list.config.ts`. Ověř také statický export `npm run build:test-web` s fiktivním klientským nastavením podle [README aplikace](../event-app/README.md). Zapiš prostředí a skutečný výsledek. Při chybě CI uveď první selhání, dotčený krok, opravu nebo výsledek opakování.
4. S každou dodávkou aktualizuj stav implementace a dotčenou kartu backlogu. Změnu schváleného produktového rozhodnutí zapiš po potvrzení do rozhodovacího logu. Vytvoř běžný commit a Draft PR z vlastní větve proti `codex/partneri-rocnik`. Před otevřením zkontroluj rozsah diffu a skutečnou základní větev. Integraci větví domlouvá řídicí chat.
5. K nezávislé kontrole předej odkaz na PR, base a HEAD SHA, cestu uživatele k výsledku, splněné body karty, provedené testy, stav CI a zbývající provozní ověření. Popiš dopad migrace, souběh a možnost návratu. Řídicí chat vrátí konkrétní nálezy nebo přijetí pro daný SHA. Změní-li se kód, Sol dodá nový SHA a zopakuje dotčené kontroly.

**Hranice provozu.** Web `/aplikace-test/` sdílí databázi a účty se skutečnou evidencí. Pro automatické scénáře používej izolované prostředí a fiktivní účty, v demu výhradně fiktivní data. Pro provozní DDL je potřeba výslovný souhlas ke konkrétnímu rozsahu, ověřený cíl a katalog, odpovídající vzdálená záloha a vyzkoušená obnova. Import skutečných lidí, změna živých práv, nasazení nebo placená služba vyžadují zvláštní pokyn. Do `main` se automaticky neslučuje ani neposílá.

## Startovací prompt pro nový chat

```text
Přebíráš vývoj organizační aplikace SVDT 2027. Pracuj česky jako Codex Sol 6.2. Ty programuješ, testuješ, opravuješ nálezy a udržuješ Markdown. Produktový směr a nezávislé review drží řídicí chat. Rutinní vratnou práci dokonči samostatně.

Repozitář je https://github.com/kabelkac77/SVDT2027. Výchozí větev je `codex/partneri-rocnik`. Ověř její vzdálený HEAD a návaznost na předané SHA. Před zápisem porovnej dotčené soubory v dostupných pracovních kopiích a zachovej souběžnou práci na webu a registracích. Z ověřeného základu založ vlastní vývojovou větev. Načti `event-app/AGENTS.md` a `event-app-zadani/75-PREDANI-SOL-6-2.md`. Dokument 74 určuje produkt, 69 oprávnění a 72 pracovní průchody. Skutečný stav má vlastní evidenci v IMPLEMENTATION-STATUS.md.

Rovnou realizuj první kartu v dokumentu 75, od převodu partnerských stavů a výchozího filtru až po použitelný mobilní seznam. Ověř uložení po obnovení stránky, druhý ročník stejné firmy, omezený účet, zamčený archiv, konflikt, otevřeného staršího klienta a mobil 390 × 844. Zachovej plnou desktopovou tabulku. Použij izolovaná fiktivní data. Sdílený testovací web používá živou evidenci. Provozní migrace, práva, importy, nasazení a placené služby vyžadují zvláštní pokyn. Veřejný web a registrace mají vlastní rozpracovanou větev práce.

Dodej kód, testy, aktualizované MD a Draft PR proti `codex/partneri-rocnik`. Ke kontrole předej odkaz, base a HEAD SHA, co může uživatel vyzkoušet na počítači i telefonu, výsledky testů a CI a co ještě čeká na provozní ověření. Ponech PR otevřené pro nezávislé review.
```
