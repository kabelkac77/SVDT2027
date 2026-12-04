# 68 — Testovací aplikace na webu

## 4. prosince 2026 · Samostatné vydání vzhledu

[PR #99](https://github.com/kabelkac77/SVDT2027/pull/99) vychází z vydání `798a88d`. Zachovává čtyři původní stavy Partnerů, přihlášení, práci s ročníky a dosavadní databázové rozhraní. Rozsah souhlasu je pouze testovací cesta. Vývojová větev s novějšími moduly pokračuje samostatně.

- Světlý a tmavý režim se přepínají nahoře. První volba vychází ze systému, vlastní volbu si pamatuje prohlížeč.
- Dlouhá poznámka ukazuje tři řádky a volbu Více nebo Méně. U Partnerů lze klepnout na text nebo Upravit. Zápis dál probíhá při opuštění změněného pole. U Crew zůstává úprava v detailu osoby. Rozbalení samo nic nezapisuje.
- Barva celého řádku odpovídá stavu firmy. Na telefonu zůstává první sloupec připnutý a při posunu k poznámce je vedle firmy prostor pro celý řádek textu.

Před vydáním porovnat předchozí soukromý balíček se všemi veřejnými soubory. Vložit jen změněné soubory do stávající složky přes FTPS. Nejdřív přidat nové soubory s jedinečnými názvy, poté data stránek, podstránky a naposledy hlavní index. Starší soubory ponechat. Pravidla hostingu jsou shodná. Ověřit kontrolní součty, ochranné hlavičky, všech šest vstupů a průchod ve fiktivním demu.

Při návratu nejdřív ověřit, že mezitím nevyšla další verze. Vrátit původní data stránek, podstránky a nakonec původní hlavní index ze soukromé kopie. Ověřit výsledné soubory a průchod webem. Záloha tohoto vydání pokrývá rozhraní. Rozsah nezahrnuje databázi, účty ani přílohy.

Výsledek zveřejnění a přesnou verzi zaznamenat u PR. Toto vydání nezprovozňuje databázi Crew ani žádnou novější funkci z navazujících větví.

## Původní vydání

Stav 2026-11-29: **NASAZENO / veřejný vstup ověřen, přihlášení uživatele na nové adrese čeká na ruční průchod.**

Adresa: https://svdtpribram.cz/aplikace-test/ . Samostatná složka stávajícího hostingu Active24/Websupport, mimo soubory veřejného WordPressu. Nasazení výslovně vyžádal uživatel, s podmínkou ponechat aplikaci jako test. Původně uvažovaná subdoména zatím nemá platný HTTPS certifikát; proto zvolená cesta na existující HTTPS doméně bez změny DNS nebo tarifu.

## Hranice testu

Jde o testovací nasazení rozhraní, **nikoli oddělenou testovací databázi**. Používá dosavadní Supabase, účty a oprávnění. Zápis po přihlášení mění stejnou evidenci jako místní aplikace; na všech stránkách je výrazné upozornění. Demo /demo/ má nadále pouze fiktivní údaje v daném prohlížeči. Oddělený testovací backend je otevřená budoucí volba, není zde vytvořený ani předpokládaný.

Nahrané jsou pouze sestavené HTML/CSS/JS/fonty a pravidla této složky. Žádné skutečné osobní či finanční podklady, databázový export, SQLite, .env nebo servisní klíče. Veřejný klientský klíč slouží stávajícímu RLS; anonymní HEAD na organizations bez vracení řádků skončil HTTP401. Přihlášené role a skutečné operace nelze dovodit z tohoto anonymního ověření.

## Implementace a reprodukce

Statický export dle dokumentace Next.js, pouze při SVDT_STATIC_EXPORT=true. NEXT_PUBLIC_BASE_PATH=/aplikace-test opravuje vnitřní odkazy, OAuth a recovery cesty. Bez nastavení zůstává místní aplikace na kořenové cestě. Exo fonty se sestavují spolu s aplikací. NEXT_PUBLIC_APP_STAGE=test zapíná viditelné upozornění.

Příkaz z event-app se správným veřejným klientským nastavením: `npm run build:test-web`. Výstup `.next-export/` je ignorovaný a nenahrává se automaticky. Nastavení hostingu je ve `deploy/active24-test.htaccess`; patří pouze do cílové testovací složky. Sestavení nekopíruje tento soubor automaticky — přidat jej do artefaktu před publikací. Export nevyžaduje Node server na hostingu.

Nasazení přes ověřené FTPS do nové samostatné složky. Zveřejnění vstupního index.html až po ostatních souborech. Soukromý manifest obsahuje SHA256 všech62 souborů a uchovanou kopii artefaktu; není to úplná záloha databáze ani zapnutí automatických vzdálených záloh. Existující WordPress, DNS, Supabase migrace, granty a provozní řádky neměněné.

## Ověření

- Statické sestavení včetně TypeScript prošlo;8 cílených unit testů (obnova hesla / partnerské řazení) prošlo.
- Prohlížečový průchod totožným exportem místně i na HTTPS cíli: označení testu, přihlašovací vstupy Partnerů a crew, přechod k obnově hesla, řazení a vícečetné filtry v syntetickém demu, střídavé barvy včetně sticky buňky, vnitřní cesty a mobil390px. Bez chyb JS, chybějících souborů nebo anonymních požadavků na obchodní data.
- HTTP200 na vstupu, crew a obnově; neexistující cesta404. V testovací složce ověřené noindex/nofollow/noarchive, no-store a no-referrer. Veřejný web zůstává HTTP200, tyto testovací hlavičky se na něj nepřenášejí.
- Doplněné střídání pozadí běžných tabulek a provozních seznamů. Crew osoby mají vlastní selektor, takže rozbalený detail ani nadpis kategorie neposune střídání; barevné pruhy a statusy zachované. Skutečný přihlášený crew průchod na webu tímto není ověřený.

Opakování anonymní prohlížečové kontroly: `node tools/check-test-web.mjs https://svdtpribram.cz` . Nezadává heslo, neodesílá obnovovací e-mail ani nezapisuje skutečná data.

## Ručně později

1. Přihlásit se vlastním účtem na nové HTTPS adrese a postupovat Partneři → Crew → Finance.
2. Návratovou adresu pro obnovu hesla v Supabase doplnit/ověřit pro přesnou novou cestu; stávající Site URL/allowlist zde neměněné. Doručení a změna hesla na webu nejsou ověřené, e-mail nebyl znovu odeslaný.
3. Oddělené uživatelské účty, skutečné scopes a práva, provozní crew migrace/import a úplné automatické zálohy podle31/45. Nasazení rozhraní je neaktivuje.
4. Rozpočet/finance zůstávají demo; úplný sdílený finanční modul tímto není dodaný. Crew odměny nejsou celý rozpočet.
5. Případně vytvořit oddělený testovací backend a později platnou subdoménu. Nezapínat další placenou službu automaticky.

Podklady: [Next.js static export](https://nextjs.org/docs/app/guides/static-exports), [Websupport připojení](https://www.websupport.cz/podpora/kb/ftp-klienti-a-pripojeni/). Skutečná struktura cíle ověřená přes FTPS a jednorázový neosobní HTTPS kontrolní soubor, odstraněný po kontrole.

## 2026-11-29 — opravy po uživatelské kontrole

Dlouhé poznámky a jména kontaktů mají rostoucí víceřádkové pole; texty v buňkách se zalamují a zachovávají odstavce, sloupce a sticky název se neroztahují podle dlouhého slova. Ověřeno8 existujícími browser scénáři nad exportem (včetně rozšířené persistence víceřádkové poznámky),31 cílenými unit testy a buildem. Samostatný syntetický průchod opravami místně i na skutečném webu ověřil obsah hlášky Crew, zamčenou správu přístupů bez služby, uložení/obnovu poznámky a mobil390px; nepoužil skutečný účet ani provozní zápis.

Skutečná dostupnost crew API zkontrolovaná bez čtení dat: crew_role404/PGRST202, crew_roster a crew_categories404/PGRST205. Na tomto cíli proto nelze slibovat správu crew přístupů. Nyní je to prioritní aktivační blokátor31/45, nikoli opravená/aktivovaná databáze. Finanční sloupce Partnerů stále bez vstupu a ukládání; backlog výslovně doplněný. Aktualizace webu zachovává dřívější soubory statických assetů pro již otevřené prohlížeče, nahrazuje jen vlastní aplikaci a eviduje nový soukromý manifest; WordPress ani DB nemění.
