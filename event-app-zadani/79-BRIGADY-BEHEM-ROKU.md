# Brigády během roku

3. 12. 2026. Samostatná evidence termínů podle [produktového rozhodnutí 74](74-PRODUKTOVE-ROZHODNUTI.md), [matice přístupů 69](69-ARCHITEKTURA-A-AKCEPTACE.md) a [principů 72](72-PRINCIPY-A-PREDANI-VYVOJE.md). Základ je [Personál v PR #86](https://github.com/kabelkac77/SVDT2027/pull/86) na `fff20e28e3031901c91ebee2f4a9c56594327697`.

## Pracovní průchod

1. V izolovaném aktivním ročníku otevři v Crew **Brigády**. Přes **Nová brigáda** vyber oblast a datum. Podle domluvy doplň od kdy, do kdy, místo, popis práce a poznámku.
2. Přes **Přidat člověka** vyber jméno ze stávajícího adresáře. Zapiš **Může**, **Nemůže**, **Ještě neví** nebo ponech **Bez odpovědi**. Do **Časové domluvy** lze zapsat například „až od 9:00“. Organizátor může zapsat i odpověď z telefonu.
3. Po termínu vyber skutečnou účast a doplň hodiny. Tabulka na počítači má termíny v řádcích, jména ve sloupcích a součty po termínech i osobách. Na telefonu vidí člen v Brigádách vlastní nejbližší termíny. Může u nich změnit vlastní odpověď.
4. Při přesunu vyber nové datum nebo čas. Přiřazení a individuální domluvy zůstanou a odpovědi se vrátí na **Bez odpovědi**. V dříve otevřeném formuláři se uložení zastaví. Zavři ho, otevři novou verzi a zkontroluj zobrazený termín. Pokud už je u někoho zapsaná skutečná účast nebo hodiny, ponech původní termín a pro jiný čas nebo datum založ novou brigádu. Poznámku můžeš dál opravit, dosavadní odpovědi zůstanou.

## Data a oprávnění

- Výběr ze společného adresáře nabízí aktivní jmenovité řádky Crew v daném ročníku. Organizátor s výslovným pověřením může spravovat termíny a vybírat lidi ve své oblasti. Správce ročníku pracuje napříč oblastmi. Přidělení běžnému členovi se zpřístupní přes jeho aktivní spojení s osobou v Crew. Člen může měnit pouze svoji odpověď. Po odebrání přidělení nebo přístupu už další čtení termín nevydá.
- Odpověď, individuální časová domluva, skutečná účast a odpracované hodiny jsou samostatné hodnoty. Hodiny se zadávají u příchozího, až na dvě desetinná místa. Ukládají se jako celé setiny hodiny. Prázdné pole zůstane neurčené, **0 h** je známá hodnota. Součet obsahuje zadané hodiny. Hodiny nevytvářejí odměnu ani peněžní pohyb.
- Oprava používá verzi termínu nebo přidělení. Stejné UUID a obsah lze po ztraceném potvrzení zopakovat. Zápis a audit tvoří jednu transakci. V archivu zůstává čtení v povoleném rozsahu.
- Změna data, začátku nebo konce zvýší verzi časového rozvrhu a do jedné transakce zapíše přesun i reset dosavadních odpovědí s jejich původními hodnotami v auditu. Každý zápis přidělení, odpovědi, účasti či hodin kontroluje tuto verzi. Opakování již uložené odpovědi po přesunu vrátí potvrzení původního zápisu a aktuální termín zůstane bez odpovědi.

## Izolovaná přejímka

- Jedna fiktivní osoba měla dvě brigády a potvrzenou závodní směnu. U první brigády se zapsala účast a 3,5 h, potom se hodiny opravily na 4,25 h. Po ztraceném potvrzení zápisu a opakování byl součet termínu i osoby 4,25 h a v historii byla jedna oprava. Druhá brigáda měla dál **Bez odpovědi** a **0 h**. Závodní směna zůstala potvrzená, odměny i stav finančních položek a pohybů se nezměnily.
- Na 390 × 844 se datum, čas a místo vlastní nejbližší brigády zobrazily před posunem. Člen upravil svoji odpověď a po odebrání přidělení už termín neviděl. Organizátor Registrace neviděl VIP a po odebrání pověření zmizel jeho přehled. Archiv šel číst, databáze odmítla zápis.
- V dočasném PostgreSQL 18.6 počkala konkurenční úprava na první transakci a skončila konfliktem verze. Opakování prvního zápisu vrátilo stejné ID a zůstal jeden audit.
- Prošly TypeScript, 328 aplikačních a databázových testů a 58 scénářů Playwright v sadách Crew a Provozu.

### Oprava přesunu v PR #87

- Změna poznámky zachovala odpověď **Může**. Po přesunu se odpověď vrátila na **Bez odpovědi** a opakování po ztraceném potvrzení ponechalo v auditu jediný reset. Pokusy o uložení staré odpovědi z formuláře člena na šířce 390 px a staré účasti s 3,5 h z formuláře druhého organizátora byly odmítnuty. Po otevření nových formulářů šlo potvrdit nový čas a zapsat hodiny. Druhá brigáda a potvrzená závodní směna zůstaly stejné.
- Databázové testy pokryly zvlášť změnu data a času, zachování poznámek a individuálních domluv, odmítnutí starého klienta i opakování staré úspěšné odpovědi. Přesun se odmítl i s evidovanou neúčastí nebo 0 h. V dočasném PostgreSQL 18.6 čekal starý zápis na dokončení přesunu a pak vyvolal konflikt. Když se jako první uložila účast s 0 h, odmítl se čekající přesun. Opakování obou úspěšných požadavků zachovalo audit.
- Po opravě prošly TypeScript, 330 aplikačních a databázových testů a všech 25 scénářů Playwright v sadě hlavní evidence Crew.

## Provozní vydání

Migrace `202612031000_crew_brigades.sql` a navazující `202612031100_crew_brigade_reconfirmation.sql` jsou v [plánu s otisky SQL](shared-deployment-plan.json). Vydání čeká na schválení cílové databáze, migrací a skutečných oprávnění a na ověření úplné obnovy. Provozní přejímka ověří pokrytí nových tabulek zálohou, pověření organizátorů, propojení skutečných účtů s osobami a mobilní průchod na cílovém HTTPS.
