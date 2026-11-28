# Úkoly, harmonogram, závodníci, zóny a provozní pohled

## 2026-11-28 — klávesnice a úzké obrazovky62

Opravené přesuny a návrat fokusu u inline editace, readonly detailu, nové položky, uložení/verze, mapového spouštěče a registračního grantu; disclosure vztahy řádků, chyby a konkrétní neplatná částka. Mobilní ovládání drží formulář uvnitř detailu,16px vstupy a44px nativní tlačítka; Harmonogram se ve320px navigaci neláme uprostřed slova. [62](62-PROVOZ-KLAVESNICE-FOKUS-A-MOBIL.md).14 syntetických OPK po opravě prošlo (před opravou9/12 selhalo), finální úplné výsledky v62/evidenci.

Model/práva/payload/SQL se nemění; stejná tlačítková navigace, Exo a tokeny. Skutečný iPhone/Safari/VoiceOver, zoom/klávesnice a společná UX/živá akceptace dále31/45. Žádný skutečný import/DDL/grant/deploy/merge nebo automatické potvrzení41/42.

## 2026-11-28 — souběžné editory a přerušená relace61

11 OPC browser scénářů ověřilo existující editaci úkolů/zón/registrací ve dvou oknech, konflikt/draft, skutečný transport abort před/po modelovaném zápisu, přesný retry a pozdější verzi jiného editoru, reload/logout a pozdní receipt/denial starého účtu. [61](61-PROVOZ-SOUBEHY-A-NAVRAT-PO-PRERUSENI.md). Žádná runtime/schema změna nebo nové produktové pravidlo. Syntetická session/HTTP fixture není skutečný dvouuživatelský PostgreSQL/RLS důkaz.

Živé G04/G06/G07 a skutečný iPhone/HTTPS/OAuth dále31/45;41/42 a dlouho otevřená obrazovka zůstávají otevřené. Draft se po vědomě potvrzeném reloadu neobnovuje ze storage a offline režim se nepřidává. Finální testy/CI viz61/evidence,8 migrací beze změny.

## 2026-11-28 — browser ověření60

20 syntetických OPB01–20 ověřuje existující formuláře/pohledy bez změny modelu nebo pravidel. Nalezený bare403 vyřešený na hranici adapteru: HTTP401/403 při čtení i zápisu vymaže načtený obsah/draft.2 nové adapter regrese zahrnují28 kombinací hranice/status/tělo, ostatní chyby neztrácejí možnost opakování.295 app/DB/typecheck; finální browser/build výsledky viz [60](60-PROVOZNI-MODULY-BROWSER-AKCEPTACE.md). CI provozní browser běží samostatně na fiktivních datech.

Živé účty/RLS/JWT/HTTPS/iPhone a společná UX/provozní akceptace nadále31/45. Mapa zůstává orientační, příchod/hotovo běžného člena nevzniká a41/42 nejsou potvrzené. Osm migrací beze změny, žádný skutečný import/grant/DDL/deploy/merge.

Stav2026-11-02: implementované schema, doménový model, adaptér, řízené formuláře, přehledy, ukládání a integrace do /crew. Bez aplikace na skutečný server, skutečných grantů/importu a nasazení.

Autorizované pokračování 27. Tento základ je samostatný od historické místní SQLite. Skutečné podklady, individuální granty, nasazení a import se neodhadují.

## Model a hranice

- Úkol je ročníkový, má název/popisek, stav Čeká/Probíhá/Blokováno/Hotovo/Zrušeno, odpovědné přiřazení crew, zónu, začátek/konec a deadline. Harmonogram řadí uložené místní časy akce Europe/Prague, ne časové pásmo telefonu. Chybějící termín není dnešní datum. Zobrazení neslibuje výpočet směn, offline synchronizaci nebo automatické upozornění.
- Zóna má název, instrukce, barevný pruh, vedoucího jako ročníkové přiřazení crew a explicitně zveřejněný pracovní kontakt. Soukromý telefon člověka se automaticky nezpřístupňuje celé crew. Relativní souřadnice 0–100 v plánu musí být obě nebo žádná; skutečný mapový podklad/polohy dodá uživatel později. Bez sledování polohy a externího geokódování. Bez podkladu jde o plán zón, nikoli ověřenou mapu areálu.
- Registrace závodníka má jméno, kontakt, volný název kategorie, číslo, stav Nová/K ověření/Potvrzená/Zrušená, domluvený poplatek a ručně zapsanou uhrazenou část v haléřích. Potvrzení registrace není potvrzení platby. NULL neznámé je odlišné od nuly; částečné úhrady i přeplatek jsou zřetelné. Nepřidává se datum narození, zdravotní údaj, platební brána ani rozhodování o způsobilosti. Pravidla kategorií, kapacity, čísla, skutečný import a význam potvrzení zůstávají k akceptaci.
- Provozní mobilní pohled je stejná responzivní aplikace, vlastní přiřazení/termíny/úkoly, instrukce a zvolený pracovní kontakt. Zápisy příchodu/hotovo běžným členem zůstávají vypnuté do potvrzení, kdo tyto stavy spravuje. Neimplikuje nepřetržitý Race Control, offline nebo nouzovou komunikační službu.

## Přístupy

Správce a koordinátor upravují úkoly a zóny. Běžný crew člen vidí jen své přiřazené úkoly a provozní zóny. Registrace a kontakty závodníků smí číst/upravovat správce nebo člen s výslovným samostatným právem Registrace; koordinátor ho nemá automaticky. Pouhé právo Registrace neuděluje editaci crew ani odměny. Právo uděluje správce již existujícímu členství. Žádná zpráva nebo pozvánka se sama neposílá.

Zápisy přes operations_write, verzované a idempotentní; audit je neveřejný crew audit. RLS a složené vazby vynucují ročník, archiv brání změnám a odebrání práv brání i opakování dřívějšího requestu. Klient nemá přímé zápisy a lokální demo neslouží jako náhrada serverové chyby.

## Ověřování

Syntetické databázové scénáře pro vlastní/cizí úkol, samostatný grant Registrace, zakázané kontakty/odměny, archiv, cizí ročník, podvržená pole, verze/opakování/revokaci, rozsahy času/mapy a neznámé/nulové peníze. Doménové scénáře pro řazení harmonogramu beze změny pásma, přestupná data, stavy úhrady, whitelist payloadů a chybějící polohu. To není potvrzení skutečných pravidel závodu ani produkčního provozu.

Datový základ ověřen 2026-11-02: 7 PGlite scénářů a10 doménových scénářů, cílený TypeScript prošel. [Evidence](operations-foundation-verification.json). Jde o izolované ověření schématu/modelu, nikoli celkový build dosud rozpracovaného sdíleného rozhraní nebo skutečný provoz.

Správce smí i v archivu odebrat právo Registrace, aniž mění historická data. Samostatný databázový scénář ověřuje zamčení registrací a následné znepřístupnění kontaktů po revokaci.

## Ověřený první průchod aplikací

Navigace Provoz závodu sdílí přihlášení a ročník s crew. Nabízí Úkoly, Harmonogram, Zóny a plán, Moje služba a Registrace podle přístupu. Inline formuláře a guard společně chrání přepnutí pohledu, ročníku, odhlášení a běžný odchod na Partnery. Nové UUID a plný fingerprint brání duplicitě stejného pokusu při retry. Síťová chyba zachová draft, ztráta oprávnění skryje dataset. Archivovanou registraci lze otevřít ke čtení; administrátor může odebrat registrační přístup i v archivu.

147 testů celé aplikace prošlo; z toho66 nových provozních:7 databázových,12 doménových,5 HTTP adaptéru,8 SSR formulářů,16 přehledů,11 jednotkových stavového hooku a7 SSR integračních panelu. Jednotkový hook harness ověřuje asynchronní hranici s řízenými useState/useRef/useEffect a falešným backendem; nepředstírá skutečné React DOM plánování. SSR používá skutečné podkomponenty a zvolený snímek hooku. Prohlížeč je v místním nastavení vypnutý; nový interaktivní/visual/mobile E2E průchod není ověřený. Skutečný Supabase provoz a reálné role/OAuth také ne.
