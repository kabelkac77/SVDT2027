# Evidence faktur u partnera

## Co lze udělat v místní aplikaci

Ve sloupci **Fakturace** může oprávněný uživatel zaevidovat již vystavený doklad. Číslo je povinné, datum vystavení, splatnost a částka v CZK jsou volitelné. Doklad lze později opravit nebo označit jako stornovaný. Každá změna zachová předchozí podobu v neveřejné finanční historii. U jedné spolupráce lze evidovat více dokladů. Buňka ukazuje stav a číslo dokladu s nejnovějším známým datem vystavení a počet dalších dokladů. Kliknutím se otevře celý seznam.

Faktury i odhad a potvrzená částka odkazují na stejnou rozpočtovou položku ročníkového oslovení. První fakturu lze vložit ještě před zadáním odhadu. Částka dokladu je v celých haléřích, prázdná hodnota představuje neznámou částku. Vystavení a storno mění evidenci dokladů. Pohyby peněz i osobní proplacení budou mít vlastní zápis. Sloupec „Kč real“ čeká na potvrzení významu. Vytvoření a odeslání faktury nebo uložení jejího PDF jsou samostatné funkce. Demo nadále používá dosavadní fiktivní finanční údaje.

## Přístup a souběh

Čtení a zápis přebírají finanční rozsah partnera v daném ročníku. Finanční čtenář může rozbalit doklady. Editor může měnit doklad u vlastních nebo všech partnerů podle přiděleného rozsahu. Archiv dovolí čtení. Změna proběhne společně se záznamem autora a původních a nových hodnot. Opakované odeslání stejného požadavku vrátí původní výsledek. Každá faktura má vlastní verzi, proto změna jednoho dokladu nezneplatní rozpracovaný odhad nebo jinou fakturu. Databáze hlídá jedinečnost čísla u téže spolupráce bez ohledu na velikost písmen.

## Akceptace na fiktivních datech

| Průchod | Ověřený výsledek |
| --- | --- |
| Editor zadal první fakturu za 1 234,56 Kč. Server potvrdil zápis, prohlížeč odpověď nedostal a editor znovu uložil stejný formulář. | Vznikla jedna faktura a jedna změna v auditu. Doklad uchoval 123 456 haléřů a obě data. |
| Dvě relace otevřely stejnou fakturu. První ji stornovala a druhá se pokusila uložit opravu původní verze. | Storno se uložilo, druhé relaci zůstal koncept a mohla načíst platnou verzi. |
| Editor přidal druhou fakturu bez částky. Čtenář otevřel seznam a poté přešel do ročníku bez grantu. | V prvním ročníku viděl oba doklady pouze ke čtení, ve druhém buňku bez údajů. Průchod proběhl při šířce 390 px přes místní statický export, skutečné přihlášení testovacích účtů, PostgREST a PostgreSQL. |
| Kontrola výsledku a obnova logického snímku do další prázdné databáze v místním clusteru. | Jedna společná položka s prázdným odhadem a dohodou, dva doklady, tři auditované změny, žádné automatické potvrzení partnerství. Porovnání pěti finančních tabulek a kontrola zákazu přímého čtení prošly. |
| Databázový regresní test | Pokrývá i zadání odhadu po první faktuře, rozdíl mezi neznámou částkou a nulou, duplicitu, změněný obsah opakovaného požadavku, ochranu archivu a odebrání přístupu po změně vlastníka. |
| Prohlížečový regresní test s náhradním HTTP rozhraním | Klávesa Escape vrátí fokus do partnerské tabulky. Nedostupná fakturace má vlastní hlášení a další kontaktní pole zůstávají použitelná. |

V opakované úplné sadě prošlo 315 aplikačních a databázových testů. V prvním běhu jednou skončil s chybou stávající test kolektoru PostgreSQL. Příčina není potvrzená. Prošlo také 19 partnerských a finančních scénářů v prohlížeči, TypeScript a statické sestavení pro testovací cestu.

## Před vydáním na sdílený web

Migrace `202611300930_partner_invoices.sql` navazuje na `202611291950_partner_amounts.sql`. Plán eviduje otisky obou souborů a ponechává spuštění na schválení operátora. Před aktivací ověřit skutečný katalog a stav migrací, přesný cíl, rozsah rolí a obnovu odpovídající zálohy. Do inventáře finančních tabulek pro obnovu patří `svdt_finance.items`, `partner_grants`, `partner_amount_changes`, `invoices` a `invoice_changes`, všechny ve schématu `svdt_finance`. Klient čte doklady přes `public.partner_invoices` a ukládá přes `public.save_partner_invoice`. Přímé klientské čtení a změny soukromých tabulek mají zůstat zakázané. Sladit souběžnou práci na registracích a katalogové kontrole v původní kopii před spojením větví.

Nasazení na sdílený cíl, přidělení skutečných oprávnění, vzdálená záloha celé služby a obnova příloh zůstávají k samostatné přejímce.
