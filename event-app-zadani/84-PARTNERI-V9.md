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

## Přejímka

Průběžná kontrola před opravou rozepsaných změn prošla v TypeScriptu a ve všech 338 aplikačních a izolovaných databázových testech. V prohlížeči prošlo 58 z 63 scénářů. Čtyři cesty opuštění formuláře ztratily rozepsaný krok a v mobilním detailu spodní navigace překryla uložení. Vydání je pozastavené.

## Před vydáním na testovací web

Poslední samostatné vydání vzhledu #99 vychází ze starší aplikace. Test používá stejnou evidenci a účty jako místní připojená aplikace. Stav GitHubu nevypovídá o aktivaci databáze. V této změně se neprovádí migrace, přidělení práv, import ani nasazení.

1. Ověřit cílový projekt a pouze čtením porovnat katalog, dostupná rozhraní a oprávnění s použitým kódem. Proti #99 přibyly mimo jiné partnerské změny rozsahu zápisu, částek, faktur, stavů a pohybů. Jejich skutečná aktivace na cíli se musí doložit jednotlivě. Zkontrolovat také návaznosti starších migrací. Nespouštět celý adresář.
2. Pokud cíl nové rozhraní nepodporuje, pozastavit vydání. Před změnou databáze doložit odpovídající vzdálenou zálohu, úspěšnou izolovanou obnovu a samostatné schválení konkrétního zásahu. Na odděleném cíli ověřit oprávněný zápis, čtenáře, odebrání přístupu, archiv a opakování po výpadku. Otestovat také dosud otevřenou starší verzi klienta, zejména odlišné stavy partnera.
3. Připravit samostatné vydání Partnerů. Nepřenést automaticky změny Crew, registrací, rozpočtových obrazovek ani dalších cest z vývojové větve. Porovnat soupis cest a sdílených souborů s posledním manifestem, ověřit přechody mezi verzemi, přihlášení, návrat po obnově hesla a varování o společných datech. Předložit výsledek ke schválení.
4. Uchovat předchozí artefakt a ověřit, že i po návratu funguje proti cílové databázi. Přenos jen do /aplikace-test/ podle dokumentu 68. Zachovat WordPress, doménové nastavení a staré soubory otevřených klientů. Nová aktiva první, vstupní stránky poslední. Při chybě vrátit předchozí kompatibilní vydání, zaznamenat důvod a ověřit čtení. Návrat webových souborů nevrací změny dat.
