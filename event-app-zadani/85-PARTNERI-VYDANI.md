# Samostatné vydání Partnerů na testovací web

**Historický postup pro vydání v9.** Následující záznam popisuje přípravu před vydáním. Pro navazující [adresář](86-ADRESAR-A-HISTORIE.md) je nutná samostatná kontrola a nový souhlas. Aktuální čtecí dotaz již očekává i objekty adresáře. Při porovnání se starší verzí použij dotaz ze stejného commitu jako kontrolované vydání.

5. 12. 2026 · **Místní zkouška prošla. Vydání je pozastavené do ověření databáze.**

Navazuje na [Partnery v9](84-PARTNERI-V9.md) a [zadání odděleného vydání](https://github.com/kabelkac77/SVDT2027/issues/106). Platí pro cestu /aplikace-test/ se společnou skutečnou evidencí. Tento postup nedává souhlas k nasazení, změnám databáze, přístupů ani importu.

## Co teď běží

Při kontrole se všech šest vstupních stránek a všech 61 veřejných souborů z uloženého vydání [#99](https://github.com/kabelkac77/SVDT2027/pull/99) shodovalo s webem. Kontrola nečetla neveřejné nastavení serveru a nevylučuje další soubory. Veřejné nastavení ve skutečně načítaném souboru aplikace odpovídalo místnímu projektu.

Bez přihlášení, s nulovým limitem řádků a fiktivními identifikátory vrátilo rozhraní u partner_amounts, partner_invoices, partner_ledger a partner_ledger_details chybu 404/PGRST202. Anonymní dotaz na základní a historické záznamy dostal 401/42501. Výsledek neprokazuje fyzickou nepřítomnost funkcí. Ověřit katalog, podpisy a názvy argumentů funkcí, zpřístupněná schémata, oprávnění a případně stav mezipaměti API.

## Nejbližší krok správce projektu

1. V Supabase otevřít potvrzený projekt testovacího webu. V SQL Editoru otevřít prázdný dotaz.
2. Zkopírovat celý [čtecí dotaz](../event-app/supabase/partners-preflight-readonly.sql) a spustit jej. Vrátí jediný řádek. Do neveřejného pracovního chatu předat pouze hodnotu kontrola_partneru. Neposílat přístupy ani výpisy evidence.
3. Výsledek porovnat s očekávanými objekty. Chybějící role, vypnuté RLS, přímý zápis, anonymní přístupy či rozdíly podpisů vyžadují posouzení. Otisk těla funkce pomáhá najít rozdíl, sám negarantuje shodná pravidla ani bezpečnost. Dotaz nečte provozní řádky, obsah grantů, definice politik ani historické verze migrací.
4. Dohledat evidenci provedených migrací. Pokud existuje registr Supabase, porovnat pouze čísla dotčených verzí. Při ruční instalaci ověřit definice vůči příslušným souborům, včetně omezení, politik, funkcí a jejich závislostí. Zjištění uchovat neveřejně. Neaplikovat soubory naslepo.

## Rozsah databáze

Izolovaná zkouška začala dvěma partnerskými migracemi 202609280001 a 202609290001 a fiktivní firmou. Pro tento scénář stačilo následných pět souborů v uvedeném pořadí. Konkrétní rozdíl na provozním cíli zatím neznáme.

| Verze | Účel |
|---|---|
| 202611291318 | Oddělení společného profilu od ročníkového zápisu |
| 202611291950 | Plánované a potvrzené částky a samostatný finanční přístup |
| 202611300930 | Faktury |
| 202612011520 | Stavy, další krok, ochrana opakovaného založení |
| 202612011830 | Platby, přiřazení, vratky a barter |

Ruční rozpočet, Crew a registrace do tohoto výdeje nepatří. Ověřit návaznost souběžných registrací a již existujících objektů. Finanční přístup je samostatný i pro správce ročníku. Žádné nové oprávnění se tímto návrhem nepřiděluje.

## Samostatné sestavení a místní ověření

V adresáři aplikace, v oddělené kopii s fiktivním veřejným nastavením, lze zopakovat tyto kontroly.

```sh
npm run typecheck
npx --no-install tsx --test tests/partners-release.test.ts
npx --no-install playwright test -c playwright.partners-release.config.ts
NEXT_PUBLIC_PARTNERS_ONLY=true npm run build:test-web
```

Přepínač platí při sestavení. U přihlášených Partnerů vynechá obrazovku Rozpočet a její samostatné dotazy. Platby, barter, částky a faktury zůstávají u firmy podle přístupů. Fiktivní Finance v demu zůstávají. Výchozí plná vývojová aplikace přepínač nepoužívá. Databáze musí dál vynucovat všechna oprávnění.

- V plné vývojové verzi prošel TypeScript, 340 aplikačních a izolovaných databázových testů a 70 partnerských scénářů v prohlížeči. Dva scénáře samostatného vydání se spouštějí zvlášť příkazem výše.
- Čtecí dotaz prošel v transakci pouze pro čtení na prázdné i postupně doplňované izolované databázi. Ověřilo se zachování původní poznámky, odmítnutí staré verze řádku a bezpečné opakování stejného požadavku.
- V prohlížeči prošel příjem 12 000 Kč z telefonu přes detail firmy, obnovení stránky, Plnění, kontrola jediného pohybu a absence požadavků na ruční rozpočet. Samostatně prošlo otevření fiktivních Financí. Oba průchody se zopakovaly nad místním statickým sestavením pod správnou cestou, bez migrace ručního rozpočtu.
- V dočasné kopii posledního vydání jsme vyzkoušeli výměnu vstupů, otevření ostatních cest, kontrolu shody ponechaných souborů a návrat. Dříve otevřená dema zůstala použitelná. Vnější provoz byl při této zkoušce zablokovaný. Zkouška nepoužila skutečné účty, provozní data, FTPS ani živý zápis.

## Co přesně se smí připravit k vydání

**Nenahrávat celý export.** Přepínač sám nevyřazuje ostatní samostatné stránky z výstupu Nextu.

1. U konkrétního schváleného sestavení sestavit nový soupis a kontrolní otisky. Vzít pouze vstupy kořene a dema, tedy index.html, index.txt a odpovídající soubory __next.*.txt v obou adresářích. Z nich dohledat používané soubory včetně navazujících skriptů, stylů a písem. Zastavit při kolizi obsahu na shodné cestě k dřívějšímu souboru s otiskem. Při místní zkoušce se měnilo deset vstupních souborů a přibylo pět souborů s otiskem. Počty a názvy při skutečném sestavení ověřit znovu.
2. Ponechat dřívější Crew, podklady, obě cesty obnovy hesla, chybové stránky, starší soubory s otiskem a stávající ochrany hostingu. Zkontrolovat odkazy a přechody mezi verzemi včetně přihlášení, odhlášení a obnovy relace. Otestovat fyzický telefon. Fiktivní sestavení z přejímky se nikdy nenahrává.
3. Před jakoukoli databázovou změnou doložit cílový projekt, aktuální katalog, přesný rozdíl, odpovídající vzdálenou zálohu a úspěšnou obnovu do odděleného cíle. Získat zvlášť souhlas ke konkrétním změnám schématu a práv. Ověřit oddělené účty, čtenáře, odebrání oprávnění, ročníky a opakování po výpadku. Neimportovat skutečné osoby.
4. Teprve po samostatném schválení vydání postupovat podle [dokumentu 68](68-TESTOVACI-WEB.md). Ověřit současný stav webu proti soupisu a odložit přesné původní soubory. Jen cílová složka testu. Nejdříve nové soubory s otiskem, poté doprovodné soubory, HTML dema a nakonec hlavní index. Ověřit HTTPS, hlavičky, načtení souborů a funkční průchod. Zachovat WordPress i doménové nastavení.

## Návrat při chybě

**Návrat souborů #99 má omezení.** Izolovaný test starého zápisu na běžném stavu prošel a ponechal nový další krok. U stavů Řeší se a Uzavřeno starý zápis skončil bezpečným odmítnutím PARTNER_CLIENT_OUTDATED. Starý web také neumí nové finanční operace. Obnova webových souborů nevrací data ani práva.

Před otevřením nových zápisů vyzkoušet na odděleném cíli kompatibilní náhradní sestavení nebo domluvit přerušení práce a postup opravy. Při incidentu zastavit nové úpravy, uchovat rozepsané a nepotvrzené operace a ověřit skutečný stav. Původní soubory vracet jen při ověřené kompatibilitě, s indexem nakonec a se zachováním obou sad souborů s otiskem. Jinak ponechat práci pozastavenou do opravy. Nepřepisovat nové stavy ani neobnovovat celou sdílenou databázi kvůli vzhledu. Jakákoli obnova dat vyžaduje samostatné posouzení novějších změn včetně registrací a souhlas.
