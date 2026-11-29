# SVDT — Codex a místní Claude Code

## 2026-11-29 — členství crew a ochrany správců65

Dokončeno21 syntetických browser scénářů CMB01–21 pro nové/existující členství, role a finanční grant, posledního/zděděného správce, archiv, konflikt, nejasný výsledek/retry, dirty guard, soukromý adresář501 členství, dvojí submit a ztrátu přístupu. Tři nové databázové regrese provádějí původní SQL v PGlite: vypnutý/cizoročníkový správce není nástupce; zděděný správce s/bez explicitního řádku je chráněný bez audit/receipt vedlejšího účinku; povolené sebeodvolání a zákaz správy pro finančního koordinátora. [65](65-CREW-CLENSTVI-A-OCHRANY-SPRAVCU.md), [evidence](crew-membership-verification.json).

Nová runtime chyba se v tomto bloku nepotvrdila; runtime, payloady, práva a8 migrací zůstávají beze změny. První browser běh16/19 prošel; tři chybné exact-text aserce nezohlednily tlačítko obnovy uvnitř alertu a byly opravené v testu. Rozšířená sada21/21 prošla. Úplné výsledky ověření viz65/evidence; CI přidává samostatný CMB krok. Browser používá fiktivní HTTP autoritu, PGlite původní SQL; živé JWT/OAuth, skutečné oddělené účty a serverový souběh nejsou tímto prokázané.

31/45 na později: cílové HTTPS prostředí/účty, skutečné role a finanční rozsahy včetně Vlasty, živé G04/G06/G07, iPhone/Safari/VoiceOver a společný UX průchod. Zděděný správce bez explicitního crew řádku není automaticky přidáván do adresáře ani odhadován na klientu; zákaz změny rozhoduje server. Případné zobrazení původu role a souhrnu účinných práv zůstává návrhem k pozdější kontrole. Žádný skutečný účet/grant/import/DDL/merge/deploy nebo Claude, soukromé podklady ani4 temporaries54 nečtené. Další neblokovaná práce: klávesnice/fokus a mobilní přehlednost stávající správy crew a formulářů členství/kategorií, bez změny provozních pravidel.

## 2026-11-28 —64: crew formuláře/relace přímo Codexem

15 syntetických CFS browser případů a12řádková oprava lokálních submit zámků3 async formulářů. Původně selhalo2/14 a doplněný členský případ také, po opravě15 prošlo; úplné výsledky64/evidence. Přímý Codex, bez Claude/auth/model/usage. Payload/práva/SQL/8 migrací beze změny, vlastní větev/Draft PR bez merge/deploy/importu. Přístupy a ruční31/45 kontroly později bez dotazů.

## 2026-11-28 —63: hlavní crew browser přímo Codexem

18 CRB scénářů sdílené evidence a oprava bare401/403/42501 v crew adapteru se4 HTTP regresními testy. Zachované přesné zápisové ochrany archivu a správců; práva/model/SQL neměněné. Finální výsledky63/evidence, nový CI krok bez skutečných podkladů. Přímo Codex, bez Claude/auth/model/usage, vlastní větev/Draft PR bez merge/deploy/importu; přístupy a potvrzení31/45 později bez dotazů.

## 2026-11-28 —62: klávesnice/fokus/mobil přímo Codexem

Přímé opravy stávajících provozních komponent a scoped CSS,14 OPK browser scénářů a samostatný CI krok. První12case běh měl9 skutečných selhání, finální výsledky62/evidence. Práva/ukládání/8 migrací neměněné, bez Claude/auth/model/usage a bez importu/deploy/merge. Ruční iPhone/VoiceOver a živé přístupy31/45 později bez dotazů.

## 2026-11-28 —61: souběhy a návrat po přerušení přímo Codexem

11 nových OPC browser scénářů stávajícího provozu, volitelný version-check v syntetické fixture a samostatný CI krok. Runtime/8 migrací beze změny, žádné další aplikační opravy. Finální výsledky viz61. Přímý Codex, bez Claude/auth/model/usage, vlastní větev/Draft PR bez merge/deploy/importu. Přístupy a potvrzení31/45 odložené bez dotazů.

## 2026-11-28 — provozní browser60 přímo Codexem

Dokončené20 syntetické browser scénáře modulů30, opravený bare401/403 a2 adapter regrese/28 kombinací.295 app/DB/typecheck, finální browser/build dle60. Přímý Codex dle uživatele; Claude/auth/model/usage nepoužité. Vlastní větev/Draft PR, bez merge/deploy/importu. Skutečné přístupy a akceptace zůstávají31/45 na později bez dotazů.

## 2026-11-28 — historie pod řádkem implementovaná přímo Codexem59

Dokončená44 UI/typed adapter,293 app/DB/typecheck/build,12 nových unit/adapter/SSR a12 syntetických browser scénářů prošly;8 migrací neměněno. CI přidává history browser testy na fiktivních podkladech, WhatsApp vypnutý. Další neblokovaná práce browser akceptace existujících modulů30. Uživatelské UX/živé HUI účty/JWT/RLS/provozní přístupy/aktivace31/45 na později bez dotazů; žádné Claude auth/model/usage nebo skutečný import/nasazení.

## 2026-11-28 — soukromý export implementovaný přímo Codexem58

Dokončený čtecí operátorský export/readback58,19 nových scénářů,313 hostitelských a281 app/DB/typecheck/build; skutečný psql/PG export před/po + checker1/1 prošel. Kontejner/volumes/jednorázové přístupy uklizené,8 migrací neměněno. Další neblokovaná práce44 UI historie. Přístupy/provozní potvrzení později31/45 bez dotazů; žádné skutečné podklady/import/DDL/grant/deploy/merge a žádné Claude auth/model/usage.

## 2026-11-28 — checker39 implementovaný přímo Codexem57

Dokončený čistý checker39 s reuse parseru43 a syntetickým DB propojením;26 původních scénářů přesunuto a prošlo,9 nových hranic také.294 hostitelských/60 optimalizovaných,281 app/DB/typecheck/build prošly. Další technicky úplný privátní exportér (běžný RPC postrádá source_history_id), potom44 UI historie. Claude auth/model/usage nepoužité; přístupy a potvrzení nadále později31/45, bez skutečného importu nebo nasazení.

## 2026-11-28 — parser43 implementovaný přímo Codexem56

Přímá implementace56 dokončuje pouze parser přesného plánu:18 původních a7 hraničních scénářů,259 hostitelských/25 optimalizovaných prošlo. Claude auth/model/usage se nespouští. Následuje39 checker (26 pending), potom44 UI historie; živé brány31/45 zůstávají otevřené bez dotazů. Starší nativní zadání níže jsou historická.

## 2026-11-28 — oprava61 implementovaná a synteticky ověřená55

Přímo Codexem implementovaná oprava48/61 je ověřená v55; stejný striktní RX01 po nové8. migraci prošel. Oprava je připravená k review, ne sloučená nebo nasazená. Další přímé pořadí43 parser →39 checker →44 UI historie. Claude auth/model/usage ani přihlášení se nevyžaduje. Ochrana soukromých dat a živé brány31/45 nadále platí.

## Aktuální výslovná změna — 2026-11-28

Uživatel: „Programuj teď ty a ne Claude.“ Implementaci a opravy nyní provádí přímo Codex; nečeká na přihlášení Claude, nespouští jeho auth/model/usage ani modelové předání. Starší rozdělení implementátor Claude / revizor Codex níže je historické a není aktuální podmínkou práce. Runner/účet/kvóta/guard iNice ani SVDT se nepřepínají či neobcházejí, jednoduše se nepoužívají.

Pokračují konkrétní zadání a skutečné testy, cílené změny v čisté vlastní větvi, kontrola diffu/indexu/citlivých dat a Draft PR bez merge/nasazení. Zákaz skutečného crew importu a oddělené živé brány31/45 zůstávají platné. Po rozpracovaném bloku54 je nejbližší implementace oprava48/issue61 přímo Codexem, potom43/39/44. Přihlášení Claude lze řešit pouze jako volitelnou pozdější věc, ne blokátor tohoto pořadí.

2026-10-28. Výslovně zadaný postup z uživatelem určeného zahajovacího promptu. Nezadává novou funkci aplikace, produkční import/migraci, platbu, nasazení, odesílání zpráv ani pravidelnou automatizaci.

## Úložiště a zdroje pravdy

| Účel | Umístění a ověřený stav |
| --- | --- |
| Obecný kód aplikace a syntetické testy | Veřejný `kabelkac77/SVDT2027`, hlavně `event-app/`; uživatel `vojtechhrach` má ověřený admin/push přístup. |
| Zadání, backlog, rozhodnutí, stav a předání | `event-app-zadani/` ve stejném veřejném repozitáři. Aktuální `HANDOFF-CLAUDE.md`, `IMPLEMENTATION-STATUS.md`, `DECISIONS.md`, `BACKLOG.md` mají přednost před historickým popisem etap. |
| Provozní podklady | Samostatný ověřený neveřejný repozitář; konkrétní identita a cesty jsou jen v místním provozním záznamu. Místní GitHub CLI přístup ověřený jako admin/push; konektor v této relaci vrací 404, což neznamená neexistenci repa. Žádné podklady se při nastavování nepřenášejí. |
| Skutečný personál 2027 a historie 2026/2025 | Místní `.local/`, mimo Git, modelový kontext i CI. Pracovní SQLite, WAL/SHM, zálohy, exporty a soukromé screenshoty patří sem. Tento nástroj není sdílený Supabase personální modul. |
| Tajemství | Lokální konfigurace / správce secrets příslušného prostředí, nikdy ani soukromý Git nebo issue/PR. `public/` a klientský bundle jsou veřejné. |

Repozitář ani jeho veřejnost/origin se nemění. Nový soukromý repozitář kódu nebyl založený. Dosavadní rozdělení odpovídá projektovým pravidlům a zahajovacímu promptu. Změna vlastnictví/veřejnosti nebo větší přesun kódu vyžaduje samostatně vymezený krok.

Při inventuře byla hlavní kopie rozpracovaná na `main` s prázdným indexem; konkrétní otisky jsou v soukromém místním záznamu. Soukromý manifest otisků zachycuje původní rozpracované soubory; ty se nestageují hromadně. Nová izolovaná worktree z tohoto HEAD neobsahuje necommitnutý personál a nesmí se vydávat za jeho úplnou kopii.

## Odpovědnost a provádění

Vojta mluví s Codexem. Claude Pro připravuje implementace a opravy vybraných souborů; Codex píše zadání, samostatně přezkoumává celý diff, skutečně testuje, spravuje Git a předává výsledek. V konkrétním souboru má v danou chvíli jednoho autora. Větve `codex/` nebo `claude/`, malé Draft PR, žádný přímý push main, merge ani deploy.

Udržovaný skill: `event-app/skills/svdt-claude-handoff/SKILL.md`; osobní `~/.codex/skills/svdt-claude-handoff` je odkaz na tento projektový zdroj. Runner `event-app/tools/claude_handoff.py` má vlastní pevný projekt, identitu autora/revizora a marker `<!-- svdt-local-claude -->`; runner a konfigurace iNice se nemění.

Runner ověřuje čistou vlastní worktree stejného Git projektu, origin, větev, úplný očekávaný HEAD, autora/otevřenost issue a u opravy aktuální vzdálený PR head, repozitář, větev, odeslané review a jeho autora/commit. Kontext tvoří jen výslovně vybrané sledované veřejné zdroje ze stejného commitu. Zkontrolované schema-only SQL lze úzce předat jako `--context-ddl`; dumpy a skutečné řádky ne. Přesný allowlist výstupu, syntetické příklady, žádné nástroje/MCP/filesystem/shell/produkce pro model. Host kontroluje strukturovaný výstup a stav před aplikací souborů. Výsledek sám není test nebo schválený commit.

Nativní přihlášení `claude.ai`, předplatné Pro, výchozí model CLI, bez API klíče nebo fallbacku. Společný účet používá existující nezměněný guard a přesně jeho účtový stav a zámek. Konkrétní vazby jsou v neveřejné místní konfiguraci hostitele a nejsou předávané modelu. Nevzniká druhá projektová kvóta. Nativní `/usage` pouze před/po konkrétním běhu; neznámý/stará kapacita blokuje, 100 % do doloženého resetu, týdenní 50/75/90 % jednou oznámit/potvrdit. Timeout/nejasná chyba bez slepého opakování. Žádný generativní dotaz na spotřebu nebo pravidelný polling.

## Testy a veřejné předání

Pro změny nástroje: `python3 -B -m unittest discover -s event-app/tests -p '*_test.py' -v`, syntetická data. Pro změny aplikace navíc skutečné `npm run typecheck`, `npm run build`, doménové/DB testy a browser podle `event-app/README.md`; testovací server oddělený od uživatelské evidence. PGlite a mock OAuth/OTP nejsou živá akceptace Supabase, účtů nebo doručení.

Před push zkontrolovat konkrétní index, diff, cesty, soukromé údaje a deploy vazby. Existující GitHub Pages nasazuje televizní `DT-grafika-TV/docs/` z main; ostatní dva workflow se týkají grafiky. Aktuální inventura ukázala žádné repo webhooky a žádné externí check/status integrace na výchozím HEAD. Na cestách této změny není v těchto workflow deploy trigger; nejde o univerzální důkaz všech budoucích služeb.

## Skutečný ověřovací běh

- Issue [#16](https://github.com/kabelkac77/SVDT2027/issues/16), [Draft PR #17](https://github.com/kabelkac77/SVDT2027/pull/17), větev `codex/svdt-local-claude`.
- Dry-run bez modelu na `86453b50df007d50be002753ee2493845d1f7586`; 3 990 bajtů vybraného veřejného kontextu a dva přesně povolené soubory. Následný skutečný nativní návrh dokončen, commit `b22159e6e946a3f9f8df56b4ba397cd7b399ffa6`.
- Nezávislé [review 5683683976](https://github.com/kabelkac77/SVDT2027/pull/17#pullrequestreview-5683683976) připnuté na tento commit: reprodukováno chybné přijetí SHA s koncovým odřádkováním, TypeError pro nehashovatelný state a whitespace místo vyplněných hodnot.
- Skutečný opravný běh na stejném headu/větvi podle tohoto review, 14 577 bajtů veřejného kontextu. Claude opravil oba původní soubory a přidal regresní případy. Žádné modelové tvrzení nebylo vydávané za test hostitele.
- Codex znovu přečetl diff a skutečně spustil **40 testů** (18 hostitelských + 22 validátoru) a dalších **41 nezávislých kontrol poškozených vstupů**: vše prošlo. Skill prošel oficiálním validátorem skill-creator; CI je na syntetických datech, přesný stav závěrečné revize v PR. Frontend/SQL se nemění, historické aplikační testy se tímto neopakují.
- Strojově čitelná veřejná evidence: [claude-handoff-verification.json](claude-handoff-verification.json), pouze syntetická ověření a veřejné identifikátory. Konkrétní vazby/config, surové odpovědi ani provozní data se nezveřejňují.
- Skutečně ověřeno i zastavení při nedostupném odečtu kapacity a obsazeném společném účtu; po cílené diagnóze/ověřeném uvolnění proběhl návrh i oprava přes nezměněný sdílený guard s nativními odečty před/po běhu. Žádná samostatná projektová kvóta.
- Původní hlavní HEAD a index zůstaly beze změny, původní zdroje zachované; upravené jen zamýšlené MD. Místní Finder `.DS_Store` se nezávisle změnil a nebyl publikován ani vracen. Excel a historická personální data znovu porovnané se zdrojem, beze změny.

Denní kompletní zálohy SVDT a jejich obnova nejsou aktivací tohoto postupu vyřešené. Lokální snímek personální DB při použití aplikace je samostatná, užší funkce. WhatsApp/Twilio zůstávají odložené a vypnuté. Žádné zprávy lidem ani tajné údaje jiným nástrojům se tímto neodesílají.

## 2026-11-02 — diagnostika konzistence návrhů

Po výstupu INCONSISTENT_RESPONSE z tabulkového kroku #33 zůstává odmítnutí beze změny: completed s otázkami ani blocked se soubory se neaplikuje. Prompt nyní odlišuje blokující otázky od neblokujících poznámek pro pozdější ruční průchod. Po návratu modelu se strukturovaný návrh uchová v ignorovaném soukromém adresáři .local/svdt-claude-handoff/proposals/ (adresář0700/soubor0600); veřejný receipt uvádí jen náhodné ID. Neukládá se raw provider metadata ani žádný kontext skutečné personální evidence. Osm nových syntetických testů ověřuje soukromé uložení, symlinky, velikost, konzistenci a zachování odmítnutí; celkem104 Python a37 Node kontrol prošlo. Účtový guard, účet, model, API fallback a iNice konfigurace se nemění. Nativní návrh stále podléhá samostatnému review a aplikačním testům.
