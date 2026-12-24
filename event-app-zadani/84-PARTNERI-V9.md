# Partneři v9

Vedení schválilo pracovní návrh Partnerů pro počítač a telefon. Nejdřív dokončujeme Partnery. Ostatní části aplikace mají vlastní plán. [Zadání #101](https://github.com/kabelkac77/SVDT2027/issues/101) a [vývojová změna #105](https://github.com/kabelkac77/SVDT2027/pull/105) navazují na #98. Návrh obsahuje i ukázkové obrazovky dalších modulů. Jejich implementace do této změny nepatří.

## Co má jít vyřídit

- Otevřít aktuální ročník, najít firmu podle názvu, kontaktu nebo dalšího kroku, odkrýt odmítnuté a vrátit výchozí filtry. Více voleb uvnitř jednoho filtru se sčítá, různé filtry platí současně.
- Přidat kandidáta jen názvem, pokud lze předvyplnit odpovědnou osobu. Přes Více polí doplnit údaje nebo vybrat existující organizaci. Globální profil sdílejí ročníky. Stav, odpovědnost, další krok a poznámka patří k ročníku.
- Na počítači pracovat v deseti hlavních sloupcích. Rozšířená tabulka ponechává přístup k historickým a podrobnějším údajům včetně fakturace. Prázdné sloupce bez datového modelu nedokládají funkční evidenci.
- Na telefonu vyřídit další krok přímo z karty, přečíst delší poznámku, otevřít detail a vrátit se ke stejné firmě. Barva pouze doplňuje slovní stav.
- V Plnění najít všechny závazky ročníku nezávisle na filtrech firem, včetně uzavřených partnerů. Otevřené jsou první, po termínu až od dalšího pražského dne. Osoba uvedená u firmy odpovídá za partnera. Přehled neurčuje vykonavatele plnění. Úprava používá stejný záznam v detailu.
- Dohoda ukazuje potvrzenou částku, případně výslovně označený odhad. Přijato a barter vycházejí z dostupné partnerské evidence. Přiřazení k faktuře samo nemění příjem. Historie z roku 2025 je oddělená. Nedostupnost nebo chybějící oprávnění nesmí vyrobit nulu.
- Při nejistém uložení zachovat rozepsanou hodnotu a možnost bezpečného dokončení stejným účtem. Změna šířky, filtrů nebo pohledu nesmí potichu zrušit práci. Čtenář a archiv zůstávají bez běžných zápisů. Demo používá pouze fiktivní data.

## Co je ve vývojové větvi

- Partneři mají vlastní horní lištu, na telefonu spodní navigaci. Seznam přechází pod 900 px na karty. Na počítači je výchozích deset sloupců a volba Všechny sloupce. Světlý i tmavý motiv rozlišují stavy slovem i barvou.
- Termíny rozlišují dnešek, dalších sedm pražských kalendářních dnů včetně sedmého, pozdější termíny, prošlé termíny a záznamy bez aktivního termínu. Mobilní filtr umí řadit také podle kroku a dohody.
- Při zakládání se kontroluje podobný název v dostupné evidenci. Shoda ignoruje diakritiku, velikost písmen a nadbytečné mezery. Stejnojmennou firmu lze založit vědomě. Zrušit a Escape nabídnou Vrátit u změněného rychlého formuláře. Návrh se drží jen v paměti daného účtu a ročníku. Obnovení celé stránky jej nezachová. Neověřený požadavek se při běžném přechodu v aplikaci nezahodí a dokončuje se vědomým opakováním.
- U dalšího kroku Enter uloží a Shift+Enter vloží nový řádek. V poznámce Enter dál odřádkuje. Delší poznámky mají Více a Méně. Zpětná vazba vychází ze skutečného výsledku uložení.
- Společný formulář partnerských pohybů se otevírá i z Rozpočtu. Před odesláním nového pohybu kontroluje skutečné datum a částku v haléřích. Jde o kontrolu rozhraní. Databázové podmínky se v #105 neměnily. Vratka se nezobrazuje jako přiřazení k faktuře.

## 24. prosince 2026 · Čitelnost a klávesnice na kartách

Pod 900 px se dlouhý název firmy zalomí i bez mezer. Výběr stavu si ponechá šířku pro celý text a šipku. Při nedostatku místa se přesune pod název. Čtenář vidí celý štítek. Při přechodu klávesami Tab a Shift+Tab má seznam karet rezervu pro horní lištu, spodní navigaci a bezpečné okraje obrazovky.

V místním Chromu s fiktivními daty prošla kontrola čitelnosti na šířkách 320, 390 a 430 px při zvětšení písma až na 200 %. Při průchodu klávesnicí v obou směrech prošla i šířka 768 px. Ověřen byl návrat ke stejné firmě a stabilní poloha stránky při psaní. Zkouška proběhla v prohlížeči bez nasazení.

## Nezávislá přejímka vývojové verze

Kontrola se vztahuje ke kódu [6e6e905](https://github.com/kabelkac77/SVDT2027/commit/6e6e905d16ab0fbc307e92454add4eb7b998a94e). Aktuální výsledek automatické kontroly je u [PR #105](https://github.com/kabelkac77/SVDT2027/pull/105/checks).

- [x] TypeScript, 339 aplikačních a izolovaných databázových testů, 70 scénářů partnerské sady v prohlížeči a samostatný průchod z finančního dema k partnerovi. Počty patří k výsledné verzi. Dílčí běhy se k nim nepřičítají.
- [x] Po ztraceném potvrzení a opakování je v izolované databázi jediná platba 12 000 Kč s jedním zápisem historie. Při dohodě 30 000 Kč a barteru 5 000 Kč zbývá z peněžní dohody 18 000 Kč. Změna přiřazení ze 7 000 na 12 000 Kč u faktury na 20 000 Kč snížila zůstatek faktury z 13 000 na 8 000 Kč. Přibyla jedna změna přiřazení. Příjem zůstal stejný.
- [x] Opraveny chyby nalezené při kontrole. Přepnutí pohledu a odmítnutí firmy už neschovají rozepsaný krok. Spodní navigace nebrání uložení v mobilním detailu. Ověřeno vrácení formuláře, výpadek při zakládání, konflikt, archiv a omezené zobrazení. Částky s haléři a měnou drží pohromadě i při vysokých hodnotách a částečně neoceněném barteru.
- [x] Statický export pod cestou /aplikace-test/ ověřen na místním serveru. Demo prošlo ve světlém a tmavém režimu při šířkách 320, 390, 768, 900, 1024, 1280, 1366 a 1440 px bez rozšíření celé stránky. Široká tabulka má vlastní posuv. Ověřeno také založení oběma formuláři, filtry, dokončení konkrétního plnění, návrat k hledání a čtení archivu.
- [x] Ve vzorku s přihlášením simulovaným prohlížečem se při 1366 × 768 vešlo všech deset běžných řádků. Při 390 × 844 se vešly dvě celé karty s krokem, termínem a částkami. Delší obsah, poznámky, plnění nebo pruh dema mohou počet snížit.
- [ ] Provozní ověření zůstává otevřené. Testy používají fiktivní údaje, místní databázi a simulované přihlášení. Kontrola v Chrome při mobilních rozměrech nepokrývá fyzický telefon ani Safari. Před vydáním na telefonu vyzkoušet klávesnici, volání a návrat z pozadí.

## Před vydáním na testovací web

Poslední samostatné vydání vzhledu #99 vychází ze starší aplikace. Test používá stejnou evidenci a účty jako místní připojená aplikace. Stav GitHubu nevypovídá o aktivaci databáze. V této změně se neprovádí migrace, přidělení práv, import ani nasazení.

1. Ověřit cílový projekt a pouze čtením porovnat [katalog](../event-app/supabase/preflight-readonly.sql), dostupná rozhraní a oprávnění s použitým kódem. Dotaz na katalog doplnit kontrolou skutečných verzí migrací a definic funkcí. Proti #99 je ve vývojové větvi deset dalších migračních souborů. Pět partnerských řeší rozsah zápisu, částky, faktury, stavy a pohyby. Další se týkají ručního rozpočtu a Crew. Zkontrolovat i návaznosti starších migrací. Nespouštět celý adresář.
2. Pokud cíl nové rozhraní nepodporuje, pozastavit vydání. Před změnou databáze doložit odpovídající vzdálenou zálohu, úspěšnou izolovanou obnovu a samostatné schválení konkrétního zásahu. Na odděleném cíli ověřit oprávněný zápis, čtenáře, odebrání přístupu, archiv a opakování po výpadku. Otestovat také dosud otevřenou starší verzi klienta, zejména odlišné stavy partnera.
3. Připravit samostatné vydání Partnerů. Nepřenést automaticky změny Crew, registrací, rozpočtových obrazovek ani dalších cest z vývojové větve. Porovnat soupis cest a sdílených souborů s posledním manifestem, ověřit přechody mezi verzemi, přihlášení, návrat po obnově hesla a varování o společných datech. Předložit výsledek ke schválení.
4. Uchovat předchozí artefakt a ověřit, že i po návratu funguje proti cílové databázi. Přenos jen do /aplikace-test/ podle dokumentu 68. Zachovat WordPress, doménové nastavení a staré soubory otevřených klientů. Nová aktiva první, vstupní stránky poslední. Při chybě vrátit předchozí kompatibilní vydání, zaznamenat důvod a ověřit čtení. Návrat webových souborů nevrací změny dat.
