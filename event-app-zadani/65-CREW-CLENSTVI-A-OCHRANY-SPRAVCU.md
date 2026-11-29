# Členství crew a ochrany posledního a zděděného správce

Stav 2026-11-29: synteticky ověřené existující chování, bez změny runtime a bez aktivace skutečné služby. Implementátor a autor testů: Codex přímo, podle výslovného pokynu uživatele. Výsledky: [strojová evidence](crew-membership-verification.json).

## Výsledek a hranice

Správce vytváří členství pouze pro již existující účet podle přesného e-mailu. Výchozí role je Člen, zapnuto, bez financí. Existující členství se mění podle user_id a verze; e-mail se znovu neposílá. Koordinátor má finanční přístup pouze s výslovným grantem; návrat na Člena jej vymaže. Správce má účinný finanční přístup automaticky, odděleně od uloženého can_finance. Koordinátor ani finanční koordinátor členství nespravuje a nečte adresář účtů.

Původní SQL chrání posledního správce v rámci ročníku: vypnutý nebo jinoročníkový správce není nástupce. Zděděného správce ročníku nelze degradovat ani vypnout přes crew, s explicitním crew řádkem ani bez něj. Odepřená změna nezvyšuje verzi, nevytváří audit ani uloženou odpověď requestu. Povolený nástupce umožní explicitního správce odvolat. Po vlastním snížení role se UI správy zavře a adresář účtů se znovu nenačítá.

Browser ověřuje přesné zprávy serverových ochran a zachování rozepsaného formuláře, nikoli jejich nezávislou autoritu. Autoritativní pravidla se provádějí odděleně původním migračním SQL v PGlite. To neprokazuje skutečnou Auth/JWT infrastrukturu, serverový souběh nebo živé RLS v cílovém projektu. V tomto bloku nebyla nalezena nová runtime chyba. První19case běh měl16 úspěchů a3 nesprávné aserce exact-text: alert obsahuje vedle zprávy také tlačítko obnovy. Opravené testové aserce ověřují zprávu uvnitř alertu; runtime neměněný. Rozšířená21case sada prošla.

## Akceptační scénáře

| ID | Ověřené chování |
| --- | --- |
| CMB01 | Nový existující účet: konzervativní role/finance, verze0, po uložení existující členství; žádná pozvánka. |
| CMB02 | Koordinátorův explicitní finanční grant; přesný user_id/verze, bez e-mailu v editaci. |
| CMB03 | Přechod na Člena maže finanční grant, návrat na koordinátora ho sám nevrací. |
| CMB04 | Automatický finanční přístup správce nepřepisuje uložený explicitní grant. |
| CMB05–06 | Degradace a vypnutí posledního správce: přesná bezpečná chyba, bez úspěchu a ztráty formuláře. |
| CMB07–08 | Zděděný správce bez explicitního řádku i s řádkem: zákaz změny, zachovaný draft. |
| CMB09 | Povolená vlastní degradace při jiném zapnutém správci ihned odstraní správu přístupů. |
| CMB10 | Archiv dovoluje odvolat členství, zapisuje pouze do vybraného ročníku. |
| CMB11–12 | Chybějící a nejednoznačný účet: srozumitelná chyba, bez vytvoření členství. |
| CMB13 | Konflikt verze ponechá zamýšlenou změnu bez přepsání novějšího grantu. |
| CMB14 | Ztracená odpověď po modelovaném commit: stejný requestId/body, jediná změna. |
| CMB15 | Odmítnutí zahození draftu nemění zvolený účet a následný zápis cílí původní identitu. |
| CMB16–18 | Koordinátor s/bez financí a člen nemají správu ani RPC adresář účtů. |
| CMB19 |501 explicitních členství, stránkování500+1 a oddělení ročníků. |
| CMB20 | Dvojí submit v jednom browser kroku: jediný požadavek, žádné falešné selhání pending zápisu. |
| CMB21 | Nestrukturovaný403 při zápisu odstraní soukromý adresář, evidenci i draft; raw detail se nezobrazí. |

Tři doplněné SQL regrese ověřují: (1) vypnutí i degradaci posledního správce při neplatných nástupcích, zachování verze/auditu a následnou úspěšnou degradaci s aktivním nástupcem; (2) zděděného správce bez/s explicitním řádkem pro tři zakázané změny včetně nezměněného počtu receiptů a finančního účinku dědičnosti; (3) povolené sebeodvolání při zděděném nástupci a zákaz adresáře/členství pro finančního koordinátora. Jsou sekvenční, netvrdí skutečný paralelní závod dvou serverových transakcí.

## Ověření

Prošlo **111 browser scénářů** (21 CMB +18 CRB +15 CFS +20 OPB +11 OPC +14 OPK +12 HUI), **302 app/DB testů**, typecheck, sestavení aplikace a formát nových testů/configu. Samostatná crew databázová sada má15 úspěšných testů včetně3 nových.

Příkazy z event-app: `npm run typecheck`, `npm test`, `npx playwright test -c playwright.crew-membership.config.ts`, navazující crew-roster/crew-session/operations/operations-recovery/operations-accessibility/crew-history konfigurace postupně, `npm run build`. Úplné výsledky viz evidence. CI nově spouští CMB samostatně po CFS; fiktivní data, WhatsApp vypnutý, žádné sdílené screenshoty/trace/video. Osm migračních SHA se porovnává s baseline64; žádná migrace se nepřepisuje ani neaplikuje na skutečný projekt. Python313 a skutečný PostgreSQL/export/RX01/obnova58/55 jsou starší baseline, nikoli nové běhy tohoto UI bloku.

## Ruční kontrola a další backlog

[31](31-AKTIVACE-A-RUCNI-KONTROLY.md) a [45](45-PREDPROVOZNI-PROTOKOL.md): později potvrdit skutečné účty/HTTPS/JWT/RLS/OAuth a role včetně Vlastova finančního rozsahu. Provést skutečnou revokaci, přenos správy, serverový souběh, expiraci/refresh relace a nejasný výsledek zápisu; G04/G06/G07 zůstávají živě NEPROVEDENO. Společně projít texty a obnovu, Safari/iPhone/VoiceOver a finanční oprávnění. Adresář obsahuje explicitní crew_members; nevyjmenovává zděděné správce bez řádku a klient si dědičnost neodvozuje. Viditelné označení původu/účinných oprávnění je návrh na později, nikoli nyní schválená změna.

Další neblokovaná práce: klávesnice/fokus a mobilní čitelnost stávající správy crew (členství/kategorie). Přístupy, skutečné zálohy/klíč/obnova, Storage/provider a aktivace zůstávají na později bez dotazů. Žádné skutečné účty/granty/import/DDL/merge/deploy nebo Claude; žádné čtení personálních souborů/SQLite ani dočasných zbytků54.
