# Partnerské platby, barter a Rozpočet

## Práce v ročníku

- **Vlasta.** V Partnerech otevři u firmy **Kč** nebo **Bartr**. Na telefonu klepni na částky přímo v kartě firmy. Použij **Zapsat platbu** a doplň datum a částku. Poznámka je volitelná. **Zapsat barter** vyžaduje popis a nabízí ocenění. Věc bez ceny zůstane v pohybech dohledatelná podle popisu a data.
- **Vojta.** V **Rozpočtu** vyber stejný ročník a firmu. Přehled sčítá povolené partnerské příjmy odděleně od barteru. U firmy použij stejné zápisové akce. Tlačítko **Otevřít partnera** u pohybu vede k jeho ročníkové spolupráci. Otevřený Rozpočet obnovuje údaje každých pět sekund a při návratu do okna.
- **Přiřazení a vratka.** U platby použij **Přiřadit k faktuře** a zadej celkovou část této platby pro vybraný doklad. Zbytek je k dalšímu přiřazení. Nulou lze přiřazení odebrat. **Zapsat vratku** odkazuje na původní platbu a čerpá z částky, která zbývá k přiřazení. Při vracení již přiřazených peněz se nejdřív sníží příslušné přiřazení. U faktury bez částky zůstává zůstatek neurčený.

## Jediný zdroj údajů

`202612011830_partner_ledger.sql` doplňuje do `svdt_finance` tabulky `movements`, `allocations` a `ledger_changes`. Pohyb je v haléřích a následuje ID stávající ročníkové položky `items`. Pokud položka dosud neexistuje, vznikne v téže transakci. Odhad, dohoda, částka faktury a historické Kč mají vlastní zdroje. Peněžní součet vychází z přijatých plateb po vratkách. Oceněný barter má vlastní součet. Pozdější přiřazení mění uhrazenou částku dokladu a část platby k přiřazení.

Zápis a audit autora probíhají společně. Identitu opakování určuje ročník, účet a UUID požadavku. Změněný obsah pod stejným UUID databáze odmítne. Po výpadku zůstane v otevřeném formuláři volba **Zkusit znovu** pro stejný požadavek. Každá samostatně zadaná platba má nové UUID, takže lze evidovat dva převody stejné hodnoty a data. Současné přiřazení chrání zámek partnerského záznamu a verze přiřazení. Storno nebo oprava faktury uchovávají vykázaná přiřazení. Uživatel je může snížit či odebrat.

Čtecí i zapisovací RPC používají stávající partnerské finanční granty. Server omezuje zápis i součty na ročník a povolené partnery. Finanční čtenář vidí přehled bez zápisových akcí. Archiv má běžný zápis uzamčený. Tato karta pokrývá partnerské příjmy. Samostatné příjmy a výdaje, proplácení osobních výdajů a výslovná operace pozdní úhrady v archivu mají své navazující karty.

## Přejímka na fiktivních datech

| Průchod | Výsledek |
| --- | --- |
| Vlasta z Partnerů uloží převod 12 000 Kč proti dohodě 30 000 Kč. | Dvojklik odešle jediný zápis. Po ztracené odpovědi a opakování zůstane jediná platba. Otevřený Rozpočet ve druhém účtu ji načte. |
| Vojta v Rozpočtu zaeviduje věcné ceny za 5 000 Kč. | Po obnovení mají Partneři Kč 12 000 a Bartr 5 000. Rozpočet ukazuje jediný peněžní příjem 12 000 Kč a doplatek dohody 18 000 Kč. Další věcný dar lze zobrazit bez ocenění. |
| Vojta přiřadí 7 000 Kč k dokladu za 20 000 Kč. | Uhrazeno je 7 000 Kč, zůstatek dokladu 13 000 Kč a k přiřazení zbývá 5 000 Kč. Příjem je dál 12 000 Kč. Izolovaný SQL test ověřil i rozdělení mezi dva doklady a konflikt verze. |
| Vojta zapíše z Rozpočtu samostatnou platbu 100 Kč a následně vrátí 50 Kč. | U partnera je stejný pohyb i vratka s vazbou na původní platbu. Čistý příjem stoupne na 12 050 Kč, barter zůstane oceněn na 5 000 Kč. |
| Čtenář, člen bez finančního grantu a archiv stejné firmy. | Čtenář částky načte. Člen bez finančního grantu nedostane částky ani součty. Archivovaný ročník ukazuje své údaje a odmítá nový zápis. |

Automatická prohlížečová sada používá fiktivní přihlášení a spouští skutečné migrační SQL v odděleném PGlite. Průchod pokrývá počítač a Chrome s viewportem 390 × 844. Samostatná zkouška v dočasném PostgreSQL 18.6 použila dvě souběžné transakce. Shodné UUID uložilo jediný pohyb a audit. Dvě samostatná UUID uložila oba shodné převody.

Místně prošly `npm run typecheck`, `npm test` (320 aplikačních a databázových testů), `npx playwright test -c playwright.partner-list.config.ts` (28 scénářů) a `npm run build:test-web` s fiktivním klientským nastavením.

### Opravy po review PR #84

- **Ztracené potvrzení a výpadek detailu.** Otevřený formulář uchová přesné zadání a UUID původního zápisu. Dokud je detail nedostupný, údaje formuláře se skryjí a zápis čeká na úspěšné načtení. Po obnově použije **Zkusit znovu** stejné UUID. Regrese v PGlite ověřila jediný pohyb 12 000 Kč a jediný audit. Samostatně zadaný shodný převod měl vlastní UUID. Po odebrání finančního grantu zmizel formulář i finanční přehled.
- **Současný výpadek přehledu a detailu.** Rozpočet uchová otevřený formulář ve stejné relaci. Skryje součty i podrobnosti a umožní zopakovat původní požadavek až po obnově obou čtení. Test po uložení 12 000 Kč zahodil potvrzení a přerušil obě čtení. Obnovení samotného detailu zápis stále blokovalo. Po úplné obnově databáze potvrdila jednu platbu a jeden audit. Samostatný shodný převod se uložil zvlášť. Po odebrání grantu skončil rozpracovaný zápis a finanční údaje zůstaly skryté.
- **Návrat do záložky po zápisu přes Partneři → Kč.** Prohlížečový test nad fiktivní databází nechal uložit 12 000 Kč, zahodil potvrzení a simuloval návrat do záložky událostí fokusu při výpadku obou čtení. Formulář zůstal otevřený, částky se skryly a opakování bylo po dobu výpadku nedostupné. Po obnově volba **Zkusit znovu** odeslala stejné UUID a databáze potvrdila jedinou platbu s jediným záznamem v historii. Samostatný shodný převod se uložil pod novým UUID. Při odebrání grantu se formulář zavřel a finance zůstaly skryté.
- **Nová firma v otevřeném Rozpočtu.** Když finanční přehled vrátí nový ročníkový záznam, klient při stejném automatickém načtení doplní údaje o partnerovi. Ve dvou přihlášených testovacích relacích se bez obnovení stránky zobrazila nová firma, její příjem 4 200 Kč v součtu a odkaz na správného partnera.
- **Konflikt přiřazení v Partnerech.** Při konfliktu se znovu přečtou podrobnosti. Formulář zobrazí aktuální částku, použije její verzi a čeká na další potvrzení. Dvě relace ověřily změnu 2 000 → 3 000 → 4 000 Kč. Celkový příjem zůstal 12 000 Kč.

Všechny tři regrese nejprve reprodukovaly nálezy na commitu `927fbd4`. Po opravách prošly TypeScript, 320 aplikačních a databázových testů a všech 31 partnerských scénářů Playwright.

Regrese současného výpadku přehledu a detailu selhala na `a6e26f3`. Po doplnění opravy prošel TypeScript, 320 aplikačních a databázových testů a všech 32 partnerských scénářů Playwright.

### Obnovení stránky po výpadku platby

Před ručním odesláním platby se v prohlížeči uloží pouze UUID pokusu pod klíčem účtu, ročníku a partnera. Částka, datum, poznámka ani přihlašovací údaje se do tohoto úložiště neukládají. Po otevření stejného partnera si editor ověří výsledek u serveru. Po potvrzeném zápisu se další platba nabídne, až je vidět příslušný pohyb a čistý součet přehledu odpovídá detailu. Poslední UUID zůstává v úložišti. Vymění se při odeslání další samostatné platby. Bez potvrzení lze ručně doplnit původní údaje a dokončit původní pokus pod stejným UUID. Původní otisk obsahu server kontroluje, pokud už byl zápis proveden. U pokusu, který na server vůbec nedorazil, původní údaje zná jen uživatel.

Dvě karty si výměnu UUID koordinují přes zámek prohlížeče. Pokud se v jiné kartě změnil pokus, otevřený formulář ověří nový stav a počká na další akci uživatele. Při výpadku čtení nebo nedostupném úložišti je nová platba pozastavena. Obnova platí na stejném webu a v témže prohlížečovém profilu se zachovaným úložištěm. Otevřený formulář může stále zopakovat původní požadavek s nezměněnými údaji.

Migrace `202612151200_partner_payment_recovery.sql` doplňuje čtecí potvrzení z existujícího auditu a zápisové rozhraní vázané na účet pokusu. Oprávnění, zápis i audit používají dosavadní transakci. Nasadit nejdřív schválenou migraci, ověřit čtecí preflight a dostupnost RPC, potom odpovídající web. Při návratu ke staršímu webu ponechat migraci i záznamy. Nové rozhraní nevyžaduje novou tabulku.

## Provozní vydání

Na schváleném cíli ověřit katalog a stávající rozsahy finančních grantů, přidat nové finanční tabulky do povinného inventáře zálohy, prověřit obnovu a provést přejímku se skutečnými účty. Při návratu ke staršímu webu ponechat nové tabulky a zaznamenané pohyby v databázi. Starší web nemá jejich zobrazení ani zápis. Pro schválení migrace platí [plán s otiskem SQL](shared-deployment-plan.json).
