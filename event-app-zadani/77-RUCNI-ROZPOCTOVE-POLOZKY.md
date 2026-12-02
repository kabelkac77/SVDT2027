# Ruční rozpočtové položky

2. 12. 2026. První editovatelná tabulka samostatných příjmů a výdajů podle [dokumentu 74](74-PRODUKTOVE-ROZHODNUTI.md). Výchozí verze z [PR #84](https://github.com/kabelkac77/SVDT2027/pull/84) je `c880b9048db2a6b38613de95fee50ca443ed959e`.

## Průchod pro Vlastu a Vojtu

1. V izolovaném aktivním ročníku s fiktivním finančním oprávněním otevři **Rozpočet → Samostatné položky** a zvol **Přidat výdaj**. Zadej třeba „Fiktivní materiál“. K uložení stačí název a zvolený směr.
2. Stejnou položku otevři v druhé relaci a doplň **Plán** 1 600,25 Kč a **Domluveno** 0 Kč. Po obnovení první relace se zobrazí obě hodnoty. Prázdné pole zůstane neurčené. Kategorie a poznámka jsou volitelné.
3. Přes **Přidat příjem** založ „Fiktivní dotace“. Pod samostatnými položkami otevři **Partnerské příjmy**. Linka na partnera vede ke stávajícím platbám a barteru z [karty 76](76-PARTNERSKE-PLATBY-A-BARTR.md).

Na 390 × 844 se částky a směr zobrazí pod názvem položky. Po výpadku potvrzení formulář zopakuje přes **Zkusit znovu** stejný požadavek. Po konfliktu nechá rozpracované hodnoty na obrazovce. Tlačítko **Převzít uložené údaje** načte novější verzi pro další vědomou úpravu.

## Data a oprávnění

Samostatný příjem i výdaj jsou ročníkové řádky v `svdt_finance.items` bez vazby na partnera. Plán a dohoda jsou samostatné hodnoty v haléřích, včetně známé nuly. Zápis položky nevytváří peněžní pohyb. Příští karta na stejnou položku naváže úhradou, zůstatkem, souhrny a proplacením.

Čtení a zápis vyžadují výslovný ročníkový grant `svdt_finance.budget_grants`. Partnerské finanční granty dál určují dostupnost partnerských příjmů. Pro oba přehledy potřebuje vedení odpovídající granty k oběma částem. Oprávnění `read` dostane data bez možnosti zápisu. V archivu je čtení dostupné a nový zápis se odmítne. Odebrání grantu se projeví při dalším čtení či pokusu o zápis.

Úprava používá verzi řádku, audit uchová autora a obsah před změnou a po ní. Stejné UUID a obsah při opakování vrátí původní ID. Změněný požadavek pod stejným UUID databáze odmítne. Čekání na souběžný požadavek a uložení řádku s auditem probíhají v jedné transakci.

## Izolované ověření

- Dvě přihlášené fiktivní relace nad PGlite ověřily výdaj na 390 × 844, nový příjem na počítači, zachování známé nuly po obnovení stránky, ztracené potvrzení a viditelnost podle grantů. Čtenář měl položky bez editačních akcí, člen bez grantu je neviděl a archiv odmítl zápis.
- Při konfliktu rozpracovaných 2 500 Kč se převzala uložená verze s 3 000 Kč a vědomě uložilo 4 000 Kč. Při odebrání grantu se formulář zavřel, položky se skryly a samostatný přístup k partnerským příjmům zůstal dostupný.
- Databázový test ověřil oddělené řádky ve dvou aktivních ročnících i odmítnutí úpravy cizí položky při oprávnění zapisovat v obou ročnících.
- V dočasném PostgreSQL 18.6 čekal druhý souběžný zápis stejného požadavku na transakční zámek. Oba dostaly stejné ID. V databázi zůstala jedna položka, jeden audit a žádný peněžní pohyb.

Lokálně prošel TypeScript, 322 aplikačních a databázových testů a 35 partnerských scénářů Playwright na Node.js 26.5.0. Po dvou pádech testovacího procesu na Node.js 24 v různých databázových sadách používá kontrola aplikace v CI stejnou verzi jako místní test. Limit je 15 minut, protože desetiminutový běh skončil při závěrečném úklidu po úspěšných testech a sestavení.

### První výpadek načtení po review PR #85

Když první čtení samostatných položek selže, v Rozpočtu se zobrazí hlášení a tlačítko **Načíst znovu**. Přehled je dostupný i při nejistém výsledku prvního čtení pro účet, který nemá partnerský finanční grant. Částky se zobrazí po úspěšném autorizovaném načtení. Po potvrzeném odebrání přístupu se samostatné položky skryjí.

Dva scénáře v Playwrightu nad PGlite ověřily výpadek s existujícím výdajem, obnovu ze stejné stránky i odebrání grantu. V jednom scénáři zůstaly dostupné partnerské příjmy. Ve druhém měl účet přístup jen k samostatným položkám a mohl se k opakování dostat přes **Rozpočet**. Oba scénáře nejprve reprodukovaly nález na `37c8956`.

## Nasazení a obnova

Nová migrace `202612021000_manual_budget.sql` je v [plánu s otiskem SQL](shared-deployment-plan.json). Její cílová databáze, použití migrace a finanční granty vyžadují samostatné schválení. Před vydáním ověřit cílový katalog, pokrytí nových tabulek zálohou, úplnou obnovu v izolaci a práva účtů na schváleném cíli. Při návratu ke staršímu webu data ponechat v nové struktuře. Starší web zobrazí partnerské platby podle příslušných grantů, samostatné položky zpřístupní aktuální web.
