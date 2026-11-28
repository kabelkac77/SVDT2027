# Provoz — klávesnice, fokus a mobilní čitelnost

2026-11-28, přímo Codex dle výslovného uživatele/22/AGENTS. Rozsah stávajících modulů30, base3b4db9cff9f0ee20fb08d7034317f360ecfc7a25, větev codex/operations-keyboard-mobile. [Strojová evidence](operations-accessibility-verification.json).

## Reprodukované nedostatky a oprava

První skutečný browser běh počátečních12 OPK scénářů skončil9 neúspěchy: chybějící semantika rozbalení/přesun fokusu do detailu, návrat po zrušení, ztracené místo po uložení nové verze, nová položka, readonly detail, mapový spouštěč, grant, konflikt a neplatné peníze. Jeden scénář pokrývá více kroků;9 selhání není9 nezávislých serverových chyb. Kontroly320/390px dlouhých údajů a základního viditelného fokusu už před opravou procházely. Neoznačují se zpětně jako opravený page overflow.

Panel si pamatuje skutečný spouštěcí prvek i při kliknutí, nikoli pouze document.activeElement; podporuje HTML i SVG. Otevření zaměří první zapnutý input/select/textarea, readonly detail pojmenovanou skupinu. Změna hodnoty při psaní fokus nekrade; efekt reaguje na identitu/verzi. Po uložení obnoví poslední pojmenované pole. Zrušení vrátí původní spouštěč jen při zániku aktivního prvku, vědomé přepnutí pohledu ponechá nový navigační button. Odmítnuté zahození nemění původní návratový bod. Efekt nemá unmount cleanup přesouvající fokus do jiné identity/stránky.

Seznamová tlačítka mají aria-expanded a aria-controls jen když je odpovídající inline detail skutečně v DOM; ID jsou unikátní přes useId. Zůstává nativní tlačítková group navigace s aria-pressed, nepředstírá se tablist se šipkami nebo fokusová past/dialog. Mapové Enter/Space zůstává nativně řízené původním handlerem. Grant zaměřuje existující checkbox, readonly pole se neodemykají.

Konflikt nebo odmítnutí přístupu zaměří bezpečný alert, takže klávesnice může pokračovat na retry. Neplatné peníze označí a zaměří konkrétní fee_due/fee_paid, chyba má aria-describedby/id a aria-invalid; úprava částky značku odstraní, validace se stále před uložením opakuje. Payload, haléře/NULL, práva, idempotence, ochrana draftu, ročníky a8 migrací se nemění. Nový fokus není databázová autorita.

## Mobilní čitelnost a vizuální kontrola

Scoped CSS drží formulář jako blok uvnitř detailu namísto zděděného flex kontejneru, nastavuje min-width/max-width a minimální inline šířku fieldsetu. Nativní tlačítka mají44px minimum a dlouhé názvy se mohou zalomit, odkazy kontaktu zůstávají dostupné. Mobilní vstupy mají16px text, tlačítka navigace menší boční padding: Harmonogram se na320px neláme uprostřed slova. Přidaný fokus používá stávající značkový token. SVDT barvy, Exo, rozvržení aplikace a pracovní pravidla se zachovávají.

Kontrola geometrie pokrývá všech5 pohledů (Úkoly/Harmonogram/Zóny/Registrace/Moje služba), dlouhé názvy/pokyny, rozbalené editory i horizontální hranice polí/tlačítek při320/390px. Dlouhý obsah nativního inputu může mít vlastní posun, stránka ani řádek nepřetéká. Vizuálně zkontrolované syntetické desktop/mobil náhledy jsou pouze v ignorované .local/operations-keyboard-review, ne v Gitu/CI. Screenshoty nejsou z reálné evidence. Mapové body mají dostupnou alternativu v seznamových tlačítkách; jejich skutečné dotykové cíle/gesta a VoiceOver se ověří později.

## Scénáře

| ID | Ověření |
| --- | --- |
| OPK01 | Enter na řádku: aria-expanded/controls míří na skutečný detail, fokus v prvním poli, Tab na Popis. |
| OPK02 | Odmítnuté zahození zachová draft, potvrzené zrušení vrátí fokus na původní sbalený řádek bez zápisu. |
| OPK03 | Uložení a remount nové verze obnoví naposledy upravované pole Popis. |
| OPK04 | Space na Nový úkol zaměří první pole, Zrušit vrátí fokus na stejný create button. |
| OPK05 | Readonly Moje služba zaměří pojmenovanou skupinu; disabled pole zůstanou vypnutá, Tab/Zpět vrátí fokus. |
| OPK06 | Space na SVG bodu otevře/zaměří zónu, Zrušit vrátí fokus na přesný SVG bod. |
| OPK07 | Enter v nativním details/grant účtu zaměří checkbox, zrušení vrátí fokus na účet bez zápisu. |
| OPK08 | 320px: dlouhé údaje všech5 pohledů/inline formulářů nepřetékají; Harmonogram zůstává jedním slovem. |
| OPK09 | Stejný průchod na390px, včetně geometrie polí/tlačítek a dlouhých pokynů. |
| OPK10 | Tab/Shift+Tab má viditelný fokus, běžné řádkové tlačítko na mobilu má alespoň44px výšku. |
| OPK11 | Konflikt zaměří bezpečný alert a zachová rozepsaný formulář. |
| OPK12 | Neplatná částka zaměří konkrétní input, aria-invalid/describedby ukáže chybu; oprava chybu zruší a uloží se zachováním fokusu. |
| OPK13 | Denial vyčistí editor a zaměří bezpečný alert; Tab/Enter na retry nepřenese starý draft. |
| OPK14 | Potvrzené přepnutí pohledu ponechá fokus na nové navigaci, nikoli na starém řádku. |

## Ověření a opakování

Finální lokální výsledky:14 OPK01–14,20 OPB01–20,11 OPC01–11 a12 HUI01–12 prošlo, celkem57 browser scénářů. Prošlo také295 app/DB testů, typecheck, produkční build a formát. Všech8 migračních SHA zachováno. Python313/izolovaný PG/export/RX01/obnova58/55 jsou baseline, v tomto bloku se nepřipojovaly.

```sh
cd event-app
npm run typecheck
npm test
npx playwright test -c playwright.operations.config.ts
npx playwright test -c playwright.operations-recovery.config.ts
npx playwright test -c playwright.operations-accessibility.config.ts
npx playwright test -c playwright.crew-history.config.ts
npm run build
```

Nový config sdílí bezpečné operations nastavení localhost4329, fiktivní Auth/REST, Chrome lokálně/Chromium v CI a WhatsApp vypnutý. Stejná .next znamená sady spouštět postupně. Normální běh/CI nemá screenshot/trace/video; pouze explicitní OPK_VISUAL_REVIEW=1 tvoří syntetické lokální náhledy. Nový samostatný CI krok následuje OPC. Žádné personální soubory, SQLite, přílohy, soukromé exporty nebo skutečné tokeny se nečtou.

## Odložené a další práce

[31](31-AKTIVACE-A-RUCNI-KONTROLY.md)/[45](45-PREDPROVOZNI-PROTOKOL.md): skutečný Safari/iPhone/VoiceOver a externí klávesnice, virtuální klávesnice/otočení displeje, zvětšené písmo/zoom a čitelnost/kontrast v terénu; společně projít pořadí čtení, názvy/oznámení chyby/uložení a návrat z detailu/mapy. Chrome viewport není skutečný iPhone, čtečka nebo úplný WCAG audit. Živé G04/G07 se neodškrtávají. Produktové41/42, dlouho otevřené pohledy a skutečné účty/HTTPS/JWT/RLS/OAuth/Storage/provider/aplikovaná8. migrace, úplná vzdálená záloha/klíč/obnova a aktivace zůstávají otevřené.

Další neblokovaný krok: syntetická browser akceptace hlavní sdílené evidence crew — kategorie/sbalování, PÁ/SO, inline úpravy/konflikty a oddělená oprávnění. Přístupy a potvrzení nyní bez dotazů, nic se nepovažuje za schválené mlčením.4 temporaries54 se nečtou/nemažou. Bez skutečného importu, DDL, grantů, deploy, merge nebo Claude.
