# Provozní moduly — browser akceptace

2026-11-28. Přímo Codex podle výslovného zadání, existující rozsah [30](30-PROVOZNI-MODULY.md). Base bda94383f1c262fbd0f3c3067890420eaeab3d40, větev codex/operations-browser-acceptance. [Strojová evidence](operations-browser-verification.json).

## Co je dokončené

Přidaná skutečná prohlížečová sada pro Moje služba, úkoly/harmonogram, registrace a zóny/plán. Ovládá existující aplikaci/formuláře a zachytává HTTP smlouvu na fiktivním backendu. Nejde o nový modul, import nebo změnu produktových pravidel. Pouze syntetická jména/kontakty, žádný soubor personálu, SQLite, produkční služba nebo skutečný Auth účet.

Samostatný playwright.operations.config.ts používá vlastní localhost4329, jeden worker a výchozí Chrome; CI tentýž kód spouští na instalovaném Chromium. Fiktivní Supabase URL/key, WhatsApp vypnutý, bez trace/video/automatických screenshotů. Pacific/Honolulu je záměrné pásmo testovacího telefonu; aplikace stále zadává/zobrazuje místní čas akce Europe/Prague. Šířka390px není skutečný Safari/iPhone.

Fixture zachycuje přenášené ročníky, whitelist payloady, verze a requestId; identické opakování modeluje jako jediný commit. Tento model **nedokazuje živou idempotenci/RLS**; serverová pravidla pokrývá existující syntetická DB sada, víceklientový PostgreSQL55 je starší oddělený důkaz. Skutečné účty/JWT/OAuth/HTTPS a produkční G04/G07 jsou nadále NEPROVEDENO.

## Nalezená a opravená chyba

OPB09 před opravou skutečně selhal: operations_write vrátil prostý HTTP403 bez PostgREST code nebo ACCESS_DENIED textu. Adapter zahodil HTTP status a hook chybu považoval za běžné selhání, takže ponechal načtený kontakt závodníka a rozepsaný formulář. Oprava normalizuje HTTP401/403 na OPERATIONS_ACCESS_DENIED na všech read/write hranicích: role, samostatné registrační právo, každá tabulka/stránka a zápis. Existující hook na takovou chybu vyčistí data, výběr a draft. Raw detail služby se nezobrazuje.

Dvě nové adapter regrese ověřují28 kombinací7 hranic ×2 statusy ×2 typy těla a odlišení běžné chyby400, která nesmí být denial. Browser po opravě zkouší strukturovaný i prostý403 přímo při uložení kontaktu. Konflikt/verze a jiné chyby zůstávají opravitelné; při již potvrzeném zápisu a neúspěšném refresh se opakuje stejné tělo/requestId. Žádná změna SQL/grantů nebo práva Registrace.

Při prvním sestavení sady opravené i chyby testů: accessible role selektory místo exact textu labelu obsahujícího možnosti/hodnotu, očekávání automatického opakování503 knihovnou a vývojového Strict Mode. Scénář19 výslovně čeká na zahájení původního HTTP čtení před změnou kontextu a na jeho doručení/paint před kontrolou, aby neprošel jen díky předčasnému přepnutí. Produkční workaround nebo oslabení ochrany se nepřidává.

## Scénáře OPB01–20

| ID | Kontrola |
| --- | --- |
| OPB01 | Načtení až po přepnutí do provozu; ročník u každého čtení. |
| OPB02 | Mobil390px: vlastní služba/úkoly/PÁ/SO, jen zveřejněný kontakt, bez příchodu/hotovo. |
| OPB03 | Koordinátor s financemi upraví úkol, ale nevidí registrace/kontakty závodníků. |
| OPB04 | Člen s výslovným právem Registrace upraví závodníka, nezíská správu úkolů. |
| OPB05 | Správce odebere existující registrační právo i v archivovaném ročníku. |
| OPB06 | Inline uložení úkolu: přesné přiřazení/termín, správná verze/payload a obnovený řádek. |
| OPB07 | Potvrzený zápis + výpadek refresh: zachovaný draft, stejný requestId/tělo a jediný commit fixture. |
| OPB08 | Konflikt verze zachová draft; jeho zahození vyžaduje potvrzené načtení. |
| OPB09 | Strukturovaný i prostý HTTP403 skryje kontakty závodníků i draft. |
| OPB10 | Výpadek čtení je chyba; skutečně prázdná sada je úspěšný prázdný pohled. |
| OPB11 | Rozepsaný editor chrání přepnutí záložky/ročníku/crew, logout, odkaz i filtr. |
| OPB12 | Běžící zápis blokuje duplicitní odeslání, změnu kontextu i logout. |
| OPB13 | Odebrání registračního práva při refresh odstraní údaje bez dalšího rider read. |
| OPB14 | Archiv dovoluje čtení všech modulů, nikoli změny úkolu/zóny/registrace. |
| OPB15 | Telefon v Pacific/Honolulu zachová místní Europe/Prague časy, pořadí a neznámé termíny. |
| OPB16 | Nulová souřadnice v plánu platí; Enter otevře stejnou inline zónu, pokyny se uloží. |
| OPB17 | Potvrzení registrace není úhrada; NULL/0/částečně/přeplatek jsou odlišené. |
| OPB18 | Neplatná částka neodešle zápis a zachová vstup; známá nula je integer0 haléřů. |
| OPB19 | Prokazatelně zahájené staré čtení se doručí až po přepnutí ročníku/účtu; nepřepíše nový kontext. |
| OPB20 | 501 úkolů: stránkování0/500, pokaždé ročník; vývojový Strict Mode smí zopakovat celý load. |

## Ověření a opakování

Finální lokální běhy prošly:295 app/DB testů (2 nové adapter regrese),20 provozních browser scénářů OPB01–20,12 stávajících history browser scénářů HUI01–12, typecheck i produkční build. Výsledky jsou v operations-browser-verification.json.8 migračních SHA zůstává nezměněných. Python313/skutečný PG/export/RX01/obnova jsou baseline58/55, v tomto bloku nebyly znovu spuštěné.

```sh
cd event-app
npm run typecheck
npm test
npx playwright test -c playwright.operations.config.ts
npx playwright test -c playwright.crew-history.config.ts
npm run build
```

Obě Next browser sady spouštět postupně, protože používají stejnou vývojovou .next cestu; nepřebírají cizí server. V CI jsou samostatné následné kroky po jedné instalaci Chromium. Běžný test nemá skutečné přístupy a neprovádí DDL nebo import.

## Odložené a další práce

Do [31](31-AKTIVACE-A-RUCNI-KONTROLY.md)/[45](45-PREDPROVOZNI-PROTOKOL.md) zapsané skutečné účty/JWT/RLS/OAuth/HTTPS, oddělené povolené/zakázané přístupy, skutečný iPhone a společný UX průchod. Potvrdit [41](41-HLASOVE-PROJITI-STAV-A-OSNOVA.md) a [42](42-HLASOVE-PROJITI-KARTY-MODULU.md): pravidla registrací/kategorií/kapacity/čísel/potvrzení, mapový podklad/polohy, explicitní pracovní kontakty a kdo zapisuje příchod/hotovo. Dlouho otevřená obrazovka/reautorizace a Vlastův finanční rozsah zůstávají otevřené. Zelené syntetické testy tyto volby nepotvrzují.

Další neblokovaná práce: browser souběhy dvou editorů a návrat po přerušené relaci v existujících modulech. Přístupy/aktivace/úplná vzdálená záloha a obnova se řeší později, bez dotazů v tomto bloku.4 temporaries54 zachované bez čtení/mazání. Žádný skutečný import, DDL, grant, deploy, merge nebo Claude.
