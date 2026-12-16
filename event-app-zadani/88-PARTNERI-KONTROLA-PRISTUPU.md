# 88 · Kontrola přístupu k historii a financím Partnerů

Lokální ověření [#110](https://github.com/kabelkac77/SVDT2027/issues/110) vychází z revize `86f6dc3` z 15. prosince 2026. Tato revize obsahuje ochranu při předání firmy z #114 i potvrzení původní platby po výpadku z #117. Kontroly používají výhradně fiktivní účty, ročníky, firmy a pohyby.

## Ověřené chování

| Oblast | Kontrola |
| --- | --- |
| Čtení | Přístup k částkám, dokladům, platbám a barteru odpovídá finančnímu oprávnění. Test porovnává adresář, přehled, detail, dostupné tabulky a partnerské funkce. Anonymní účet, účet bez identity a účet bez příslušného členství nemají k údajům přístup. |
| Ročníky, akce a historie | Stejná firma může mít v různých ročnících odlišný finanční rozsah. Historické podklady vyžadují odpovídající rozsah správce a jednoznačný původ v akci. Archiv s platným oprávněním dovoluje čtení. K auditním záznamům mají přístup členové příslušného ročníku. |
| Předání a změny přístupu | Chráněné předání schvaluje správce ročníku. Po předání se finanční historie a potvrzení platby posuzují podle aktuálního vlastníka a rozsahu účtu. Čtecí grant dovoluje původnímu autorovi potvrdit uloženou platbu. Pokus o uložení s čtecím grantem se zamítne. |
| Opakování a archiv | Opakování stejného platného požadavku vrací potvrzení původní platby a zachovává jediný pohyb i jeho audit. V archivu lze ověřit nebo bezpečně zopakovat už uložený shodný pokus. Archiv zamítne zápis nového pohybu. Změna role nebo archivace také omezí opakované změny v adresáři. |
| Změna účtu a relace | Potvrzení platby patří původnímu účtu. Opožděné ověření relace nespustí čtení pod přihlášením jiného účtu. Obnovení relace může jednou zopakovat čtení stejného účtu a zápis vyžaduje výslovný úkon uživatele. |
| Rozpočet | Ruční rozpočet vyžaduje vlastní oprávnění. Jeho čtecí rozhraní vrací ruční položky a přístup k nim sám nedává práva k partnerským financím. |

PGlite ověřuje databázová pravidla po aplikaci migrací. Samostatná sada vychází ze [samostatného vydání Partnerů](85-PARTNERI-VYDANI.md) a zahrnuje [adresář](86-ADRESAR-A-HISTORIE.md) i následné úpravy předání a plateb. Rozšířená sada použije stejné partnerské migrace a přidá ruční Rozpočet v pořadí podle [plánu migrací](shared-deployment-plan.json). Scénář předání, historie, potvrzení a archivu běží v obou sadách. Test relace používá fiktivní HTTP odpovědi.

## Výsledky a rozsah ověření

V adresáři `event-app` spustí [cílenou sadu](../event-app/tests/partner-directory-access.test.ts) příkaz `node --import tsx --test tests/partner-directory-access.test.ts`. Kontrola číselných údajů porovnává celé hodnoty polí včetně čísel, hodnot `bigint` a číselných řetězců. Regrese odlišuje částku od shodných číslic uvnitř identifikátoru nebo názvu pole. Textové poznámky se ověřují samostatně.

Dne 16. prosince 2026 prošlo při nezávislé kontrole všech 17 cílených testů včetně vnořených scénářů pro obě sady migrací. Celá sada `npm test` prošla v 387 testech včetně těchto 17. Žádný test nebyl přeskočen. Prošel i příkaz `npm run typecheck`.

Při samostatné místní zkoušce v Chromu na šířkách 320 a 390 px se po odebrání finančního přístupu a obnovení dat v otevřené historii skryly částka i popis barteru. Opožděná předchozí odpověď je znovu nezobrazila. Tato zkouška v prohlížeči není součástí výše uvedené databázové sady.

Testy dokládají chování uvedené revize v izolované databázi a v simulované relaci. Stav skutečného nasazení, nastavení Supabase, doručení přihlášení a výkon při souběhu ve více databázových spojeních vyžadují samostatné provozní nebo integrační ověření.
