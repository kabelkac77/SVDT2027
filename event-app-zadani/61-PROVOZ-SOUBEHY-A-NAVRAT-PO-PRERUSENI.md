# Provoz — souběhy a návrat po přerušení

2026-11-28, přímo Codex dle uživatele/22/AGENTS. Navazuje na60, base d1924988770ffb749846a2a3f36bdac116b9ef94, větev codex/operations-concurrency-recovery. [Strojová evidence](operations-recovery-verification.json).

## Rozsah

Přidaná11case prohlížečová sada OPC01–11 ovládá existující aplikaci se dvěma okny, verzovaným HTTP modelem a skutečně přerušeným browser transportem. Nový config playwright.operations-recovery.config.ts sdílí stejné bezpečné nastavení operations configu: localhost4329, fiktivní Auth/REST, WhatsApp vypnutý, Chrome lokálně/Chromium v CI, žádný trace/video/screenshot. Sady spouštět postupně kvůli stejné .next cestě.

**Žádná nová runtime funkce nebo další oprava aplikace.** Nové scénáře prošly na existujícím kódu; mění se jen testy, fixture, CI a dokumentace. Aplikační src/, všech8 migrací a produkční pravidla zůstávají přesně jako na base. Neimplementuje se automatický merge, offline draft, realtime sync nebo obnova rozepsané práce po vědomě potvrzeném reloadu.

## Syntetická služba a hranice důkazu

Nová volba strictVersions je explicitní a pro starší OPB scénáře zůstává vypnutá. Sdílená fixture kontroluje uloženou verzi před novým zápisem a vrací409/OPERATIONS_VERSION_CONFLICT. Úspěšný totožný replay vyhodnotí před verzí; změněné tělo se nesmí tvářit jako stejný request. Pořadí odpovídá existující SQL smlouvě, fixture ale **není PostgreSQL nebo implementace serverové autority**. Zkoušky ověřují reakci skutečného UI na tuto smlouvu; serverové a víceklientové důkazy zůstávají oddělené.

Dvě současná okna sdílejí stejnou fiktivní přihlášenou session; změna identity používá další syntetický Auth callback a skutečný BroadcastChannel knihovny. Nejde o přihlášení Vojty a Vlasty nebo dva skutečné účty. Ztráta spojení se vyvolává Playwright route.abort přímo v browser requestu, před/po modelovaném commit; neodpojuje se skutečný server, síťový disk nebo mobilní rádio. Při prvním sestavení OPC08 se opravila samotná zkouška: nový Auth callback musí být nový dokument, ne hash-only navigace na stávajícím /crew. Žádný workaround se nepřidal do aplikace.

Scénáře čekají na skutečné zahájení odloženého requestu a na doručení odpovědi/paint před kontrolou; nevydávají předčasnou absenci markeru za úspěch. U předchozího účtu kontrolují také nulová dodatečná čtení či notice a zachování dirty guardu nové práce. Reload skutečně vyvolá beforeunload; odmítnutí zachová formulář, potvrzení zahodí jen neuložený draft. Marker se nekopíruje do localStorage/sessionStorage/URL, běžná Auth session se dál spravuje knihovnou.

## Scénáře

| ID | Ověření |
| --- | --- |
| OPC01 | Dva task editory: verze1/1, konflikt bez přepsání, odmítnuté/potvrzené obnovení, následný zápis s verzí2. |
| OPC02 | Stejný průchod pro zónu a inline editor. |
| OPC03 | Stejný průchod pro registraci; cizí NULL/0 draft se nepřenese, po obnově se přečte125,50Kč jako12550 haléřů. |
| OPC04 | Zápis modelovaně commitne, browser spojení se skutečně přeruší; retry totožného payloadu/requestId vytvoří jediný commit fixture. |
| OPC05 | Transport se přeruší ještě před modelovaným commit; draft zůstane a stejný požadavek lze úspěšně zopakovat. |
| OPC06 | Změna draftu po nejasném výsledku dostane nové requestId, ale původní stale verze narazí na409 a nic nepřepíše. |
| OPC07 | Odmítnutý beforeunload zachová draft; potvrzený hard reload načte serverová data bez automatického zápisu/obnovy draftu ze storage. |
| OPC08 | Logout z druhého okna odstraní soukromý registrační draft v prvním; nový login začne z uložených dat. |
| OPC09 | Pozdní úspěšný receipt staré identity po novém loginu nevyvolá refresh, Uloženo ani kontakty ve členském pohledu. |
| OPC10 | Retry starého úspěšného requestu po pozdější změně druhého editoru nepřepíše verzi3 a přečte nejnovější stav. |
| OPC11 | Pozdní HTTP403 staré identity nevymaže rozepsaný nový úkol jiného účtu ani nezobrazí starou chybu. |

## Provedené ověření

Finální lokální výsledky:11 nových OPC01–11,20 původních OPB01–20 a12 history HUI01–12 prošlo, dohromady43 browser scénářů. Prošlo také295 app/DB testů, typecheck, produkční build a kontrola formátu. Všech8 migračních SHA i celý runtime proti base zachované. CLI/pg nástroje v tomto bloku neprovádějí žádný skutečný import, DDL, grant nebo přístup k personálním podkladům. Python313/skutečný PG/export/RX01/obnova58/55 jsou pouze dřívější baseline, nikoli nově provedené běhy.

```sh
cd event-app
npm run typecheck
npm test
npx playwright test -c playwright.operations.config.ts
npx playwright test -c playwright.operations-recovery.config.ts
npx playwright test -c playwright.crew-history.config.ts
npm run build
```

CI má samostatný OPC krok po OPB a před build, po jedné instalaci Chromium. Testy běží s fiktivními kontakty/doménou .invalid, žádné skutečné tokeny, personál, SQLite, přílohy nebo source exporty. Sady neslibují skutečný Safari/iPhone, fyzický výpadek ani hotový sdílený provoz.

## Na později a další backlog

[31](31-AKTIVACE-A-RUCNI-KONTROLY.md)/[45](45-PREDPROVOZNI-PROTOKOL.md): skutečně odlišné účty a role v potvrzeném HTTPS projektu, JWT/RLS/OAuth, serverové verze/retry/revokace a návrat po ztraceném spojení, skutečný iPhone/Safari i společný desktop průchod. Živé G04/G06/G07 zůstávají NEPROVEDENO, izolovaný PG z55/58 je samostatný důkaz. Politika dlouho otevřených pohledů,41/42 produktové volby, přístupy/TLS/Storage/provider/aplikovaná8. migrace a úplná vzdálená záloha/klíč/obnova/aktivace dál otevřené.

Další neblokovaná práce: klávesnice, fokus a úzké obrazovky existujících provozních pohledů, bez redesignu nebo nových pravidel. Ruční potvrzení a přístupy se nyní nevyžadují, zapisují se na později.4 temporaries54 zachované bez čtení/mazání. Žádný skutečný import, DDL, grant, deploy, merge nebo Claude.
