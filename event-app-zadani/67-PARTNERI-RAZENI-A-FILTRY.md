# Partneři — řazení, vícečetné filtry a kompatibilita přihlášení

2026-11-29, implementoval přímo Codex podle dvou nových požadavků uživatele. Aktuální pořadí práce nadále Partneři → Personál / Crew → Rozpočet / finance. [Strojová evidence](partner-list-verification.json).

## Výsledné ovládání

Všech14 existujících sloupců má v hlavičce vedle názvu dvě samostatné šipky ↑/↓. Zvolený směr je zvýrazněný a oznámený aria-sort/aria-pressed. Výchozí řazení podle Partnera vzestupně; data chronologicky, historické částky číselně, text česky a s přirozeným číselným pořadím. Shody mají stabilní pořadí podle jména a ID; prázdné hodnoty jsou poslední v obou směrech. Zdrojové pole se nemění. Řadí se uložené hodnoty, editovaný text nezačne během psaní přeskakovat. Plnění se porovnává podle poměru splněných položek; neexistující plán je neurčený.

Sloupce zůstávají vedle sebe ve vodorovně posouvatelné tabulce; první sloupec Partner je při posunu připnutý. Žádné nové karty nebo rozšíření datového modelu. Fakturace, současné částky, logo/podklady a druh partnerství zatím nemají v tomto seznamu uloženou hodnotu a zobrazují „—“. Jejich šipky fungují jako volba řazení, při shodně prázdných hodnotách zůstává stabilní abecední pořadí. Tato změna nepředstírá hotový finanční backend.

Filtry Stav, Owner a Další kontakt jsou kompaktní rozbalovací nabídky se zaškrtávátky, volbami Vše/Nic a stručným počtem výběru. Libovolný počet hodnot v jedné skupině se kombinuje OR; různé skupiny a hledání se protínají AND. Vše je reprezentované nezadaným omezením, Nic skutečně vybere nula řádků; nejde o totéž. Termíny: po termínu, dnes, později, bez aktivního termínu. Zamítnuté oslovení nemá aktivní termín, stejně jako v předchozím overdue/today filtru. Statistiky stavů také dovolují více hodnot; první kliknutí z Vše zvolí jeden stav, další jej přidá nebo odebere. Zrušit filtry obnoví všechny skupiny a hledání.

Nabídka se zavírá klávesou Escape (vrací fokus na spouštěč) a kliknutím mimo. Rozbalený panel není ořezaný rámečkem seznamu, na úzké obrazovce zůstává ve viewportu. Řazení/volby se blokují při probíhajícím inline zápisu. Nadále platí stávající správa verzí, archivu a práv; žádné nové RPC, migrace nebo skutečný datový zápis při testování.

## Oprava snímku s chybou vykreslení

Doložený snímek ukazuje dva atributy body vložené rozšířením pro kontrolu pravopisu: data-new-gr-c-s-check-loaded a data-gr-ext-installed. Root layout toleruje neshodu atributů pouze přímo na body přes suppressHydrationWarning. Neodpojuje SSR a nepotlačuje chyby potomků. Dvě browser regrese simulují přidání atributů MutationObserverem před hydratací na obou přihlašovacích vstupech. Třetí záměrně přidá atribut na vnořený main a ověřuje, že se tato chyba stále hlásí. Skutečné rozšíření se neinstaluje ani nevypíná.

Původní pokus o simulaci přepsáním HTML přes route.fetch/fulfill zastavil Chrome Local Network Access kontrolou vývojové spojení HMR; byl nahrazen věrnějším přidáním atributů do DOM při jeho parsování. Bez vypínání ochrany prohlížeče. Původní předpoklady testovacích dat (archivní čtvrtý řádek a neexistující stav v demu) byly opraveny ve fixture/asercích.

## Ověření

Prošlo14 browser scénářů:4 nové pro řazení a filtry,3 kompatibilní hydratace a7 stávajících pro vytváření, potvrzení, plnění, inline editace, zamčený zápis, konflikt, archiv, readonly a mobil. Vedle toho310 app/DB testů včetně5 nových čistých pravidel pro kombinace filtrů, termíny, všechny sloupce/stabilitu/immutabilitu, chronologii a finanční NULL versus0. Typecheck a build prošly; zkontrolovaný syntetický desktop screenshot. Žádné živé přihlášení, zkoušení cizích hesel nebo zápis do skutečného personálu/partnerů. Všech8 SQL migrací beze změny. Další sady zůstávají k automatickému CI běhu, nikoli vydávané za tento místní běh.

Z event-app: npm test; npm run typecheck; npx playwright test -c playwright.partner-list.config.ts; npm run build. Nový samostatný CI krok běží po obnově hesla. Nové/UI soubory jsou formátované; CSS se formátovalo jen v přidané sekci.

## Ruční kontrola

Obnovit Partnerů stránku a projít šipky, výběr více stavů/ownerů/termínů, Vše/Nic, reset a vodorovný posun. Uživatel stále ověřuje vlastní přihlášení a skutečné údaje. Nově nalezené registrované adresy a stav obnovy hesla jsou výhradně v neveřejném provozním záznamu. Žádné nové účty, granty, změny hesel, import/DDL, merge nebo vzdálené nasazení.

Technický podklad: [Next.js hydration mismatch](https://nextjs.org/docs/messages/react-hydration-error), [React hydrateRoot](https://react.dev/reference/react-dom/client/hydrateRoot). Tolerance body je úzká kompatibilní výjimka; skutečné chyby obsahu uvnitř aplikace zůstávají hlášené.
