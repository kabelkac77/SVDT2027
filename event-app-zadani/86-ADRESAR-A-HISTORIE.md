# 86 · Adresář, ročníky a historie spolupráce

Navazuje na [samostatné vydání Partnerů](85-PARTNERI-VYDANI.md).

## Vydání 6. prosince 2026

Na [testovacím webu](https://svdtpribram.cz/aplikace-test/) běží adresář ze [schváleného sestavení](https://github.com/kabelkac77/SVDT2027/commit/ebb2950e8820b89ac00d3a39d9ad02087d8f8827) z PR 109. Web používá sdílenou evidenci. V Partnerech otevři **Adresář**. Pro výběr starších firem použij **K projití**. Nově zařazená firma začíná jako **Neoslovený**.

- Ve sdílené databázi proběhla migrace `202612051500_partner_directory.sql`. Při dalším vydání ji přeskočit. Před potvrzením i po něm prošlo porovnání původních dat včetně stavů, členství a finančních přístupů. V databázi proběhla kontrola čtení v roli správce. Data API odmítlo oba anonymní dotazy.
- Oba šifrované databázové snímky prošly obnovou v oddělené databázi. Před změnou se shodovalo 60 porovnávaných tabulek, po změně 62 včetně obou tabulek adresáře. Obě vzdálené kopie se po stažení shodovaly s místními. Jde o zálohy tohoto vydání. Soukromý protokol obsahuje otisky a postup návratu.
- Na hostingu se ověřilo 71 souborů včetně místního `.htaccess`, z toho 70 přes HTTPS. Přenos zahrnoval čtyři nové soubory a deset vstupních souborů Partnerů a dema. Při návratu webu zachovat ochranu historie a před povolením práce prověřit trvalé neoslovování, které starší rozhraní nezobrazuje.
- Na nasazeném sestavení prošlo šest scénářů v Chrome. Přihlašovací obrazovka a průchod demem byly ověřeny při šířkách 390 a 1440 px. Kontrola při 320 px zahrnula odvolání neoslovování a neznámou částku. Ztracenou odpověď a jediné přidání ověřil prohlížeč s fiktivním účtem a izolovanou databází.

Zbývá průchod po přihlášení skutečným účtem na telefonu. Doplnění historických podkladů a případná oprava převzatých stavů mají samostatný postup níže.

## Pracovní postup

Výchozí obrazovkou zůstává seznam vybraného ročníku. Adresář vede jednu kartu firmy i po několikaleté přestávce. Výběr se opírá o identifikátor organizace. Shoda jmen sama nestačí. Společná úprava kontaktu může ovlivnit více let.

1. V adresáři otevři poslední spolupráci, případně najdi firmu podle jména. Poslední spolupráce vychází z potvrzeného či uzavřeného vztahu nebo dostupného skutečného pohybu. Volba Evidováno v roce najde i samotný starší podklad. Zkontroluj také firmy bez doložené spolupráce. Starý zdroj bez ověření nesmí vytvořit fiktivní potvrzení.
2. K projití ukazuje dostupné firmy bez letošního rozhodnutí. Zaškrtni jednu či více firem. Přidání založí pouze nové oslovení ve vybraném roce. Dosavadní řádky včetně odmítnutých zůstanou nedotčené. Nevzniká kopie firmy ani kontaktu.
3. Odpovědnou osobou zůstává poslední dostupný vlastník s právem editace cíle. Pokud chybí, vyber náhradu z oprávněných lidí. Preferovaný náhradník podle starší dohody je Vlasta, pokud má přístup. Účet se nikdy neurčuje shodou zobrazovaného jména. Výběr nikoho nepovýší.
4. Letos vynechat platí pro jediný rok. Další rok firmu znovu nabídne. Trvale neoslovovat je vratná volba správce všech otevřených ročníků stejné akce. U již zařazené firmy ji nastavíš v Historii spolupráce. V seznamu a detailu se objeví upozornění. Volba brání novému zařazení stejné organizace. Staré ročníkové záznamy lze dál spravovat podle běžných práv. Před opětovným zařazením ji musí zrušit správce. Starší vztahy zůstanou dohledatelné. Samotné odmítnutí letos neznamená zákaz pro další roky.
5. V detailu firmy odlišit Historii spolupráce od Historie změn. Kategorie je krátký ručně upravitelný text pro daný ročník. Může zůstat prázdná. Dřívější kategorii lze jedním klepnutím předvyplnit a před uložením upravit. Nabízí se hodnoty posledního dostupného dřívějšího roku s kategorií. Uloženou hodnotu uvidí čtenáři cílového ročníku. Kontakt je označen jako současný a sdílený. Přesný historický kontakt lze doložit až ze zdroje. Plnění a poznámky se rozbalují podle roku.
6. Založení následujícího ročníku je výslovná samostatná akce správce. Vytvoří prázdný sdílený ročník stejné akce, s jediným počátečním správcem, který založení potvrdil. Organizátor musí spravovat aktivní ročníky této akce a vycházet z nejnovějšího roku, který může už být v archivu. Nezakládá účty, nerozesílá pozvánky a nekopíruje finanční přístupy. Ostatní budou vybráni samostatně. Předchozí rok se automaticky neuzavře. Starý archiv je pouze ke čtení. Před vydáním posoudit i děděné role ve sdílených modulech a napojení registrací. Nezakládat duplicitní ročník vedle veřejného webu.

Výchozí stav nového oslovení je **Neoslovený**. Klíč `neosloven` zůstává. Historický název Kandidát se přestává používat. Nový rok začíná bez odhadu, dohody, platby, barteru, faktury, dalšího kroku, poznámky, termínu a plnění. Přechod mezi roky žádné údaje nemaže. Jednorázovou opravu již rozpracovaných stavů řešit zvlášť po náhledu změn a potvrzení výjimek.

## Historie a bezpečnost

- Každý přístup respektuje členství v roce zdroje. Adresář je omezen na příslušnou akci a dostupné organizace. Částky z plateb se počítají po odečtení vratek, bez faktur, přiřazení a odhadů. Barter má vlastní popis a případné ocenění. Částky se přenášejí jako řetězce celých haléřů. Bez peněžního pohybu je údaj neznámý, plně vrácená platba je nula.
- U skutečných pohybů se ověřuje finanční přístup pro daný rok a případně vlastnictví firmy. Bez něj klient nedostane částky ani texty barteru. Volné provozní poznámky jsou viditelné oprávněným čtenářům ročníku. Před přidáním dalších členů zkontrolovat staré poznámky a audit na citlivé údaje. Nové finanční údaje ukládat do určených finančních polí.
- Podklady bez spolehlivého vlastníka smí číst jen správce s plným partnerským finančním rozsahem. Existuje-li zdrojový ročník, musí tento přístup platit přímo v něm. U starších podkladů bez existujícího ročníku je potřeba totéž u dané akce. Ochrana platí i pro přímé čtení tabulky. Při rekonstrukci starého roku proto předem připravit odpovídající přístupy.
- Historické celé Kč se převádějí jen pro zobrazení. Podklady se nesčítají mezi sebou ani s platbami. Pozice a popis plnění z podkladu samy nedokládají hodnotu barteru. Zdroj bez určení akce zůstává k prověření. Nové historické podklady lze přiřadit jednoznačně přes `source_event_id`. U dřívějšího SVDT se smí vazba odvodit jen při jediné akci dané firmy.
- Hromadný zápis je jedna transakce s kontrolou oprávnění, verzí, vlastníka a stavu archivu. Přijetí požadavku a audit se ukládají společně. Opakování stejného požadavku má jediný účinek. Při změně obsahu je nutné nové rozhodnutí. Vydání nerozšiřuje přístup žádného reálného účtu.

## Příprava ročníku 2026 a starších let

Majitel může dodat libovolné původní soubory. Převod do pracovního formátu provede zpracovatel v soukromí. Originály a jejich otisky zachovat. Zaznamenat akci, rok, zdroj, list, řádek a případné pozdější upřesnění. Rozlišit rok závodu a datum úhrady. Přesné IČO se zemí pomůže s identitou, názvy a kontakty mohou navrhnout shodu. O sporných případech rozhodne člověk.

Místní nástroj `event-app/tools/partner_history_review.py` přijímá cestu k normalizovanému CSV a cestu k novému soukromému JSON mimo Git. Pořadí sloupců v UTF-8, oddělovač středník:

`source;event;year;organization_id;name;category;kind;amount_czk;description;verified`

Každá položka má dohledatelný zdroj, u více položek na řádku i označení pole. Druhy jsou received, refund, estimate, agreed, invoice, barter a unknown. U vratky se uvede kladná velikost. Prázdné ocenění barteru je přípustné. Ověření yes patří pouze k doloženým údajům. Kontrola označí chybějící identity, opakované zdroje, možné překryvy a nejasné hodnoty. Formálně správný identifikátor ještě nemusí být správná firma. Report je soukromý, nic nezapisuje do databáze a negeneruje souhlas s importem.

### Porovnání dvou verzí Excelu

Nástroj `event-app/tools/partner_history_compare.py` vytvoří český HTML přehled pro schválení změn mezi původní a doplněnou kopií XLSX. Spusť ho ze složky aplikace v prostředí s knihovnou `openpyxl` (ověřeno s verzí 3.1.5).

```sh
python3 tools/partner_history_compare.py puvodni.xlsx doplnena.xlsx prehled.html
python3 -B tests/partner_history_compare_test.py
```

Porovnávají se ročníkové listy 2018–2027, Další firmy, Bez roku a Podklady. Nástroj hledá hlavičky v prvních 15 řádcích. Přesun celého řádku, sloupce nebo listu nezakládá změnu. Odvozený list Přehled se vynechává. Chybějící povinný list nebo hlavička porovnání zastaví. Nepokryté listy či vyplněné sloupce jsou v přehledu výjimek.

V rámci listu má přednost jednoznačný shodný zdroj. Jinak se páruje podle jednoznačného názvu bez ohledu na velikost písmen a rozdíly v mezerách. Na listu Podklady tvoří klíč kombinace sešitu, listu a kódu řádku. U nezměněných duplicit se ověřuje shoda celých řádků. Rozporné zdroje, nejednoznačné změny, možné přejmenování, vzorce a chyby Excelu vyžadují ruční posouzení.

V přehledu jsou staré a nové hodnoty s číslem řádku a zdrojem, přidané či chybějící řádky a položky k ruční kontrole. Nula se liší od prázdné částky. Peníze, účel částky a barter se sledují samostatně. Úhradu ověř podle jejího doložení. Shoda názvu nebo zdroje znamená párování mezi kopiemi sešitu a sama nepotvrzuje identitu v aplikaci.

Nástroj čte XLSX bez přepočtu vzorců a bez připojení k databázi. HTML ukládá jako nový soubor s oprávněním pouze pro vlastníka mimo Git. Z přehledu lze schválit změny k dalšímu zpracování. Případný import má vlastní postup a schválení.

Před rekonstrukcí spojit report s existujícími historickými řádky i skutečnými pohyby. U překryvů ponechat důkazy a vybrat jediný započtený údaj. Zvlášť předložit nejisté identity, částky bez dokladů a sdílené příspěvky. Teprve po náhledu, souhlasu, záloze a zkoušce na kopii doplnit ověřenou skutečnost a následně rok uzamknout. Nedoložené historie nevytvářet. Opravy a případné pozdní úhrady vyžadují auditovaný postup.

## Navazující Crew a Brigády

Tato část je zadání pro další kartu. Jeden člověk může mít více prací, termínů i ročníků. Zachovat existující identitu osoby a navázat práci na stejnou osobu. Skupiny bez jmen a nejasné shody zůstávají samostatně k ověření. Členství v aplikaci je nezávislé na zařazení člověka.

- Stejné pohledy Ročník, Adresář a K projití. U člověka zobrazit poslední oblast, práci, dostupné roky a možnost přidat do konkrétní kategorie. Telefon a e-mail jen podle přístupu. Vedení má celkový pohled, vedoucí pouze svůj rozsah. Brigádník dostane vlastní termíny.
- Přenést identitu, nabídnout minulou pozici k úpravě. Nová domluva začíná jako Neoslovený. Nezdědit směnu, potvrzení, hodiny, odměnu, výplatu, přístup ani souhlas se sdílením kontaktů. Chybějící pokrytí počítat podle konkrétní potvrzené práce a termínu.
- Letos vynechat a trvalé nenabízení fungují nezávisle na odmítnutí jednotlivého termínu. Historie dostupná podle roku a oblasti, odměny výhradně podle finančního rozsahu. Dlouhodobé uchování osobních údajů musí mít účel a možnost opravy, omezení nebo anonymizace.
- Přejímka na telefonu prověří člověka naposledy aktivního před třemi lety, dvě různé práce, samostatné změny účasti a hodin u brigády, nezměněnou závodní směnu, odebrání přístupu a skryté odměny. Skutečný import vyžaduje samostatný pokyn.

## Místní přejímka s fiktivními daty

- Přihlášení, platby a souběhy na provozním projektu se při této práci nezkoušely. Claude Code připravil základ adresáře a testů výběru. Codex doplnil databázi, napojení, opravy a ověření.
- TypeScript a 363 testů v `npm test` prošlo. Včetně sedmi databázových scénářů adresáře, omezení historie, atomického výběru, staršího podkladu bez ročníku, archivu, verzí a opakování. Dvě samostatné zkoušky spustí `python3 -B tests/partner_history_review_test.py` ze složky aplikace.
- V dočasném PostgreSQL 18.6 s PostgREST 13.0.7 a fiktivní identitou prošlo založení dalšího ročníku z archivu a čtení adresáře. Dva souběžné HTTP požadavky na přidání se stejným identifikátorem vrátily úspěch. Vzniklo jedno oslovení a jediný odpovídající záznam auditu. Po označení firmy se varování načetlo přes vypočtené pole `directory_blocked` v obou ročnících.
- Všech 12 scénářů izolovaného PostgreSQL podle dokumentu 46 prošlo i s novou migrací v plánu. Obsahují obnovu syntetického balíčku. Samostatné ověření provozní zálohy, zahrnutí nových tabulek do zálohování, účtů a vzdálených příloh před vydáním zůstává nutné.
- Samostatná zkouška s naplněným adresářem uložila databázi přes pg_dump a obnovila ji do prázdné databáze téhož izolovaného serveru. Ověřila počty oslovení, trvalých označení, záznamů auditu a potvrzení požadavků. Zopakování přidání pod stejným účtem se stejným identifikátorem po obnově vrátilo úspěch a počty se nezměnily. Jde o místní zkoušku databáze s existujícími rolemi.
- První širší průchod odhalil překrytí mobilní navigace vývojovým indikátorem, nejednoznačnou volbu Oslovený v testu a staré očekávání viditelné historie u čtenáře. Indikátor je vypnutý, hlášení chyb zůstává. Test rozlišuje přesný stav. Čtenář vidí povolený ročník, neověřené částky z podkladů vyžadují plný přístup správce. Neznámá částka je ověřena odděleně.
- V konečném místním běhu prošlo 74 scénářů přes `playwright.partner-list.config.ts` a odděleně 2 přes `playwright.partners-release.config.ts`. Kontrola adresáře zahrnuje 320, 390 a 1440 px, výběr firmy z roku 2024, nabídku kategorie, trvalé označení a návrat, archiv a opakování po ztrátě potvrzení. Zvlášť prošel statický export a otevření jeho dema při 390 a 1440 px.
- Při další místní zkoušce statického dema na telefonu i počítači se dvě firmy přidaly společně. Firma vynechaná na rok se v dalším roce znovu nabídla. Trvale označená zůstala mimo K projití.
- První běh na GitHubu zastavil test ztraceného potvrzení. Obecný výběr oznámení našel kromě chyby formuláře i prázdné oznámení navigace. Oprava kontroluje viditelnou českou zprávu přímo v otevřeném formuláři, jediný požadavek před ručním opakováním, shodu obou požadavků a výsledek po obnovení. Při výpadku spojení aplikace upozorňuje, že uložení nelze potvrdit.
- Web vyžaduje novou migraci včetně vypočteného pole a obnovený katalog API. Režim pouze Partneři byl sestaven s fiktivní konfigurací. Kontrola telefonu používá šířky prohlížeče. Skutečný telefon ještě ověřit.
- Při ztrátě potvrzení zůstaň v otevřeném formuláři a použij Zkusit znovu. Po zavření stránky nejdřív zkontroluj adresář a ročník. Databáze nepovolí druhé zařazení stejné firmy do téhož ročníku. Opakování stejného požadavku v otevřeném formuláři zachová původní identifikátor.
- Po výběru se společné údaje firmy zpřístupní členům cílového ročníku podle dosavadních pravidel. Historické finance tím nepřejdou. Před vydáním prověřit oprávněnost sdílení kontaktů a úprav mezi ročníky. Přiřazení k nové akci může znejasnit původ starých podkladů. Před takovým krokem ověřit a zaznamenat jejich akci.

## Případná oprava již rozpracovaného roku

Nejdřív soukromě oddělit nezměněné převzaté stavy od pozdějších ručních zápisů. Zvlášť ukázat firmy s potvrzením, plněním, platbou, fakturou, novou poznámkou či termínem. Bez doloženého původu označit k rozhodnutí. Předložit náhled po ročnících a výjimkách. Pro schválenou množinu zachovat verze, historii a vazby. Při mezitím změněném záznamu jej znovu předložit. Tato karta neobsahuje hromadný přepis.

## Vydání a návrat

Následující postup vznikl před vydáním. Pro nasazenou verzi platí [výsledek z 6. prosince](#vydání-6-prosince-2026). Na tomto cíli už migrace adresáře proběhla.

Před DDL ověřit projekt, stav katalogu, migrace, souběžné registrace, úplnost zálohy včetně soukromých schémat a obnovu mimo provoz. Nová migrace `202612051500_partner_directory.sql` navazuje na partnerské platby a stavy. Dříve aplikované migrace nepouštět znovu. Přehled migračních souborů není povolení k aktivaci. Po migraci ověřit katalog a oddělené účty, omezení přímého čtení historie, nový rok, kategorii, opakování při ztrátě odpovědi a mobil. Teprve potom schválené samostatné sestavení Partnerů. Při potížích zastavit zápisy, ověřit výsledky a vrátit pouze kompatibilní web. Zachovat historii, potvrzení požadavků a zpřísněná oprávnění. Databázi automaticky nevracet přes novější práci.
