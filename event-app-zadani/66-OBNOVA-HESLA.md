# Obnova hesla k aplikaci SVDT

Stav 2026-11-29: implementováno přímo Codexem na žádost uživatele; odeslání konkrétního e-mailu a uživatelské nastavení hesla se zaznamenává samostatně neveřejně. Nové hlavní priority: Partneři → Personál / Crew → Rozpočet / finance. Tato změna dokončuje chybějící přístupový průchod před společnou kontrolou modulů.

## Chování

- Partneři i crew mají odkaz **Zapomenuté heslo** na `/zapomenute-heslo`. E-mail není předvyplněný ani uložený v kódu nebo URL.
- `resetPasswordForEmail` pošle žádost pro zadaný e-mail s návratem do kořene stejné aplikace. Odpověď neprozrazuje existenci účtu: „Pokud pro tento e-mail existuje účet…“. Žádný signup, administrátorské API, nové členství, grant nebo automatické rozšíření rolí.
- Kořenový a crew vstup přesměrují implicitní recovery callback na `/obnova-hesla` před vytvořením běžných modulových loaderů. Funguje i stávající fallback na nakonfigurovanou Site URL: není potřeba kvůli tomuto průchodu rozšiřovat seznam návratových adres. Provozní HTTPS doména je stále samostatná konfigurace k potvrzení.
- Na stránce nového hesla se relace ověří serverovým `getUser`; samotný fragment nestačí. Neplatný/vypršelý odkaz a chybějící relace nabízejí nový odkaz. Recovery fragment se po ověření nebo bezpečném odmítnutí odstraní z URL. Stránky mají no-referrer; tokeny ani hesla se nelogují a aplikace je neukládá do vlastní storage. Standardní Supabase session persistence zůstává beze změny.
- Nové heslo se zadává dvakrát, nejméně8 znaků, bez ořezávání mezer. Backend může vyžadovat silnější heslo; vrací se bezpečné české hlášení bez raw detailu. Změna proběhne pouze pro ověřenou aktuální relaci přes `updateUser`; ztráta/změna relace zneplatní formulář a pozdní výsledek. Synchronní ref zámek blokuje dvojí submit.
- Po úspěchu se vstupy vymažou, provede se místní odhlášení a nabídne návrat do Partnerů. Selhání odhlášení nesmí vydávat již úspěšnou změnu hesla za neúspěch. Nové heslo při skutečné obnově zadá výhradně uživatel.

## Ověření a hranice

Nová sada má13 syntetických browser případů: odkazy z obou vstupů, přesný recover request a dvojí submit, bezpečné429/500 a vědomý retry, oba kořenové callbacky bez modulových čtení, ověřenou jednorázovou změnu hesla a local logout, shodu polí a chybu backendové politiky s retry, chybějící/vypršelou relaci, podvržený token a320px viewport. Konfigurace zahrnuje také4 stávající OAuth/přihlašovací regrese, tedy17 testů. Vedle toho15 crew session scénářů,305 app/DB testů (včetně3 nových testů čistých pravidel), typecheck a build. Všechny uvedené zkoušky prošly:32 browser scénářů,305 app/DB, typecheck a build. [Strojová evidence](password-recovery-verification.json).

Původní selhání nových browser testů byla opravena ve fixture/asercích: Next route announcer má vlastní alert, SDK posílá také nulové PKCE položky a chybové kódy Auth potřebují API version hlavičku zpřístupněnou CORS. Po opravě těchto předpokladů nový průchod13/13 prošel. Původní OAuth test nově používá baseURL konfigurace místo pevného portu3000, aby ověřoval stejnou bezpečnou návratovou adresu i na4328. Žádné skutečné heslo není součástí testů. Testy nedokládají doručení do schránky ani dokončení skutečné změny hesla.

Příkazy z event-app: `npm test`, `npm run typecheck`, `npx playwright test -c playwright.password-recovery.config.ts`, `npx playwright test -c playwright.crew-session.config.ts`, `npm run build`. CI doplňuje konfiguraci obnovy po členství crew. Ostatních96 starších browser scénářů se lokálně v tomto bloku znovu nespouštělo; běží v navazujícím CI. Všech8 SQL migrací zůstává beze změny. Žádný skutečný import/DDL/grant nebo nasazení.

## Živá kontrola a další krok

Předchozí obnova projektu v dashboardu skončila Healthy; Auth settings vrací200 a e-mailovou metodu povolenou. Přihlašovací účet do administrace Supabase je oddělený od aplikačního účtu. Kontrola seznamu všech účtů byla automatickým posouzením odmítnutá; bezpečný průchod používá přímý reset jediného uživatelem určeného e-mailu a seznam nepotřebuje.

Úspěch API žádosti neprokazuje existenci účtu ani doručení zprávy. Živý adresát, pokus o odeslání, případná chyba, přečtení e-mailu a dokončení hesla patří jen do neveřejného provozního záznamu. Heslo a odkaz s tokenem se nesbírají do chatu. Uživatel otevře e-mail na tomto Macu, protože callback zatím vede na místní aplikaci. Další společná kontrola začne po přihlášení Partnerů ročníkem2027 a seznamem partnerů. Vzdálené nasazení, přístupová práva ročníků, skutečně aplikované migrace, finance v Supabase a zálohy zůstávají31/45.

Podklady: [Supabase password recovery](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail), [password-based Auth](https://supabase.com/docs/guides/auth/passwords). Implementace používá stávající implicitní tok supabase-js; změna na PKCE/SSR není součástí této dodávky.
