# Přehledy a rychlé úpravy Partnerů

3. 12. 2026. Úpravy rozhraní nad [ověřenými Brigádami](79-BRIGADY-BEHEM-ROKU.md) v samostatné větvi. Pracovní průchod vychází z [produktového rozhodnutí 74](74-PRODUKTOVE-ROZHODNUTI.md).

## Stav sdíleného Crew

Veřejný vstup [/aplikace-test/crew/](https://svdtpribram.cz/aplikace-test/crew/) při ověření 3. 12. vrátil HTTP 200. Potvrzuje to dostupnost stránky. Dřívější [katalogová kontrola rozhraní](68-TESTOVACI-WEB.md) a předaná kontrola téhož dne zaznamenaly na sdíleném cíli u volání `crew_role` pro fiktivní ročník HTTP 404 s kódem `PGRST202`. Výběr ročníku proto skončí před načtením lidí. Tento výsledek neumožňuje rozhodnout, zda funkce chybí v katalogu, má jiné vystavení v API nebo ji databázové rozhraní dosud nevidí. Platnost přihlášení a členství Vojtova účtu jsou samostatné kontroly. Kontrola této karty používala veřejnou stránku a předaný výsledek bez čtení skutečných osob.

Ve vývojové větvi stav vysvětluje hlášení **Lidi a crew se nepodařilo načíst** s akcí **Načíst znovu**. Do dostupnosti ročníku je jeho volba vypnutá. Pokud API odpoví, ale ročník přihlášenému účtu nevydá, aplikace zobrazí hlášení o přístupu. Ukázková evidence zůstává na výslovně otevřené stránce dema.

## Pořadí zprovoznění

1. Potvrdit cílový projekt podle konfigurace nasazeného sestavení a schváleného cíle. Pomocí [diagnostiky katalogu](../event-app/supabase/preflight-readonly.sql) a správce ověřit použité schéma, signaturu `crew_role(e uuid)`, dostupnost pro přihlášeného uživatele, stav RLS a skutečné verze migrací. Porovnat stav cíle s [plánem a otisky](shared-deployment-plan.json).
2. Připravit úplnou zálohu cíle včetně PostgreSQL a Auth, obsahu Storage a jeho vazeb, konfigurace, sestavení a používaných lokálních zdrojů. Soukromě stáhnout a obnovit kopii v izolaci, ověřit katalog, rozsah obnovených dat, přihlášení a zákazy přístupu. Postup a brány jsou v [aktivačním checklistu](31-AKTIVACE-A-RUCNI-KONTROLY.md) a [předprovozním protokolu](45-PREDPROVOZNI-PROTOKOL.md).
3. Po schválení rozsahu aktivovat chybějící schválené migrace v pořadí podle závislostí. Pro Lidi a Crew minimum tvoří partnerský základ `202609280001`, historie `202609290001` a základ Crew `202611020001`. Ten zahrnuje `crew_role`, `crew_finance`, správní seznam účtů a evidenci osob. Pokud je funkce v databázi, ověřit nastavení vystavení přes PostgREST a jeho obnovený katalog před dalším DDL. Provoz závodu, směny, historie importu a Brigády mají další závislosti podle skutečně schváleného sestavení. Import a skutečná pověření mají vlastní schválení.
4. V potvrzeném projektu ověřit průchod dvěma oddělenými účty. Správce načte správný ročník a jeho povolený rozsah. Omezený člen uvidí jen přidělený rozsah. Ověřit odlišný ročník, archiv a odebrání přístupu. Na cílovém HTTPS zopakovat přihlášení a načtení na telefonu. Veřejný web měnit až po schválení nasazení konkrétního sestavení.

## Co vyzkoušet na fiktivních datech

- Přihlašovací stránka, Partneři, Finance a Crew začínají v režimu podle systému. V horní liště zvol **Světlý** nebo **Tmavý** a přejdi na další stránku. Ruční režim platí v tomto prohlížeči a zůstane i po obnovení.
- U firmy **Ukázka · Horský servis** zapiš delší interní poznámku se dvěma odstavci. Přehled ukáže nejvýše tři vykreslené řádky. **Více** a **Méně** mění jen zobrazení. Krátká poznámka tuto volbu nemá. Stejnou kontrolu zopakuj v syntetickém Crew a při změně šířky.
- Tabulka i mobilní karta barvou rozlišují stav se zachováním názvu stavu a označení termínu. V rozšířené tabulce projdi pevný první sloupec, posun do strany, najetí myší a fokus klávesnicí. Na 390 px otevři filtry a zkontroluj první firmu před posunem.
- Starý sloupec **Úkol** zobrazoval termín dalšího kontaktu. **Další krok** nyní sdružuje jeho datum a nepovinnou větu, například „Poslat potvrzení.“ Obě hodnoty lze zadat v přehledu a lze je ponechat prázdné. Řazení a filtr dalšího kontaktu pracují s datem.
- V detailu **Přehled a plnění** klikni v kartě **Kontakt** přímo na hodnotu nebo volbu **Doplnit**. Vyzkoušej název, IČO, zemi, web, osobu a kontakt, stav, odpovědnou osobu a další krok. Profil firmy sdílejí její ročníky. Stav, owner, další krok a termín patří do otevřeného ročníku. **Zavolat**, **Napsat e-mail** a odkaz na web jsou samostatné akce. U domluveného plnění otevři editor v jeho kartě, například přejmenuj plnění na „Ceny pro vítěze“.
- Ověř **Zrušit** nebo Escape a potom ulož. Porovnej seznam a detail po obnovení. Ztracené potvrzení ověř fiktivní simulací. Rozepsaná hodnota zůstane v editoru a opakování stejné hodnoty používá stejné ID požadavku. Historie a archiv jsou ke čtení.

## Hranice ověření

Prošly TypeScript, 330 aplikačních a databázových testů, všech 41 scénářů Partnerů a Rozpočtu a všech 26 scénářů Crew. V prohlížeči prošly filtry Partnerů při 390, 480, 500 a 600 px, přepnutí režimu před spuštěním klientského kódu, třířádkový náhled na desktopu i telefonu a opakování úpravy po ztraceném potvrzení v simulaci API. Vedlejší text má při najetí nebo fokusu na podbarveném řádku kontrast nejméně 4,5 : 1 v obou režimech. Snímky s fiktivními daty obsahuje artefakt `svdt-partneri-ukazky` u běhu CI.

Změny rozhraní používají stávající ročníková a globální oprávnění, verze a audit. Tato karta nepřidává migraci. Provozní aktivace a přejímka Crew čekají na potvrzení cíle, obnovu a schválení změn.

## Opravy po review PR #88

- Po ztraceném potvrzení tlačítko **Uložit** nejdřív zopakuje původní požadavek se stejným ID a stejným obsahem. Při výpadku čtení zůstane formulář s posledním zadaným textem otevřený. Pokud se uživatel vrátil k původní hodnotě a databáze mezitím uložila jinou, po ověření ji vrátí nový zápis s aktuální verzí. V izolované databázi zůstaly dva vědomé zápisy a dva audity. Stejný průchod je ověřený pro ročníkový další krok na 390 px i globální název firmy na desktopu.
- Druhé otevřené pole může pokračovat s aktuální verzí, pokud jeho původní hodnota stále platí. Na desktopu šlo postupně uložit další krok i datum. Když stejný termín mezitím změnil druhý účet, jeho novější hodnota zůstala v databázi a starší návrh zůstal v otevřeném formuláři.
- Přechod do **Historie změn** ponechá formuláře Přehledu připravené. Po návratu zůstane text, hlášení i původní požadavek. Na telefonu při 390 px šlo po přerušení zápis dokončit s jedinou změnou v auditu.

### Zrušení po ztraceném potvrzení

- **Zrušit** i **Escape** po nejistém zápisu pouze načtou aktuální záznam. Pokud čtení selže nebo je verze stále původní a zápis může ještě doběhnout, editor zůstane otevřený s vysvětlením. Po načtení novější verze se editor zavře a ukáže uloženou hodnotu. Rušení neposílá požadavek na zápis.
- Na šířce 390 px a na desktopu ověř regresi po skutečném zápisu a ztraceném potvrzení. Během výpadku zůstane formulář otevřený. Po dostupnosti databáze rušení načte novou hodnotu a audit zůstane jediný. Původní hodnotu lze potom vrátit výslovným uložením, které přidá druhý audit. Při opožděném původním zápisu otevřený formulář vyčká na novější verzi.
