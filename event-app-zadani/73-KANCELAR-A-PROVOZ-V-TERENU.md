# Kancelář a provoz v terénu

Plán vývoje k 1. 12. 2026. Potvrzeným zadáním je celoroční kancelářská práce a snadné ovládání z telefonu už při přípravě. Brigádníci používají převážně telefon od prvního otevření. Níže uvedené obrazovky, doplňky a výchozí rozsah mapy jsou návrhem pro vývoj. Ověřený rozsah jednotlivých dodávek popisují [stav implementace](IMPLEMENTATION-STATUS.md) a [provozní moduly](30-PROVOZNI-MODULY.md).

## Jedna aplikace od příprav až po závod

| Člověk a situace | Co potřebuje jako první | Jak poznáme, že to funguje |
| --- | --- | --- |
| Vlasta připravuje ročník u počítače | V přehledu **Moje práce** má další oslovení, termíny a slíbená plnění. Z něj otevře příslušný řádek. Tabulka podporuje filtrování, řazení, práci klávesnicí a detail v místě práce. | Z přehledu otevře partnera, doplní domluvu a vrátí se na stejné místo se zachovaným filtrem. Na telefonu uvidí stejnou uloženou domluvu. |
| Vedení a vedoucí oblasti před závodem | Na telefonu mají nahoře nejbližší termín, chybějící potvrzené obsazení a překážku s odpovědnou osobou. Na místě otevřou svou zónu. Vojta a Vlasta mohou dál pracovat s úplnou evidencí na počítači. | Vedoucí přiřadí potvrzenou osobu ke konkrétní sobotní směně. Vedení hned po načtení vidí změnu pokrytí. Počet potřebných míst mění jen Vojta nebo Vlasta. |
| Brigádník při prvním přihlášení i v den závodu | **Moje služba** ukáže nejbližší vlastní směnu, čas od–do, místo srazu, práci, pokyn a pracovní kontakt na vedoucího. Odtud otevře místo na mapě nebo zavolá. Jména kolegů dohledá v detailu směny. | Na telefonu po přihlášení zjistí čas a místo bez hledání v seznamu lidí. Kontakt nebo mapu otevře jedním klepnutím, pokud jsou dostupné. Člověk bez přidělení vidí „Zatím nemáš přidělenou směnu“. Chyba načtení má samostatnou zprávu a možnost opakování. |

Zdroj každého času, kontaktu, dohody a úkolu je společný pro počítač i telefon. Přihlášený odkaz na konkrétní službu respektuje aktuální účet, ročník a jeho práva. Změna termínu závodu posune řazení přehledu. Přístup k modulu se mění pouze přidělením oprávnění. Zachovat barvy SVDT, Exo a současná pravidla detailů a tabulek.

Na telefonu použít pro běžnou práci jediný sloupec, čitelné popisky a hlavní akce s dotykovou plochou alespoň 44 × 44 CSS px. Význam stavu vyjádřit i slovem. Částka a její význam musejí zůstat čitelné pohromadě. Přepnutí na širší seznam může uživatel vyvolat sám. Při ztrátě spojení zobrazit čas posledního načtení a rozlišit rozepsanou změnu, nejasný výsledek a potvrzený zápis. Při ztrátě přístupu nebo změně účtu chráněná data odstranit z pohledu. Pro první verzi fungující bez signálu plánovat samostatnou přejímku čtení vlastní služby s omezenou platností a bezpečným ukončením relace. [Projektová přejímka obsluhy na mobilu](62-PROVOZ-KLAVESNICE-FOKUS-A-MOBIL.md) · [Velikost dotykových cílů podle W3C](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html).

## Doporučené doplňky

| Dodávka | Nejmenší použitelný rozsah | Přejímka na fiktivních údajích |
| --- | --- | --- |
| Karta zóny a její připravenost | Během příprav k existující zóně připojit kontaktní osobu, místo srazu, nejbližší termín a otevřené úkoly. Vedoucí výslovně potvrdí připravenost s časem. Překážku s odpovědnou osobou vidí i vedení. | Vlasta připraví na počítači zónu Registrace. Vedoucí z telefonu otevře pokyny a zjistí, kdo veze chybějící stůl. Stav bez kontroly se zobrazí jako „Nepotvrzeno“. |
| Předání směny | Vedoucí předá následující směně otevřený úkol ve stejné zóně a připojí krátkou poznámku. Úkol má jednoho aktuálního řešitele a historii předání. U běžné závady lze úkol ze zóny rovnou založit. | Další vedoucí najde po přihlášení rozdělanou věc, termín a poslední domluvu. Po vyřešení se uzavře i v přehledu vedení. Bezpečnostní incident se řeší postupem Race Control a příslušným rádiovým kanálem. |
| Výdej a vrácení vybavení | U sdílených kusů evidovat označení, kdo a kdy věc převzal a komu ji vrátil. Začít vysílačkami a klíči. Před závodem připraví seznam kancelář, na místě odbaví výdej pověřený člověk z telefonu. | Vysílačka má vždy nejvýše jednu otevřenou zápůjčku. Opakování výdeje po výpadku nevytvoří duplicitu. Po závodě lze vypsat pouze nevrácené kusy. |

**Širší plán.** Úkoly, harmonogram, registrace, podpora jezdců, mobilní služba a zóny mají rozpracovaný základ. K dalším etapám patří celoroční brigády, stavba a logistika, dodavatelé a dokumenty, Race Control a incidenty, akreditace, média a branding, portály pro partnery a veřejnost a pozávodní uzavření. Stav trati, počasí a aktuální program patří do příslušných pracovních pohledů. Hlas, AI a crew shop mohou počkat. [Původní přehled rozsahu](APP_ARCHITECTURE.md) · [Karty jednotlivých oblastí](42-HLASOVE-PROJITI-KARTY-MODULU.md).

## Jedna mapa a dobrovolné sdílení polohy

První dodávka mapy potřebuje ověřený podklad a zeměpisná místa srazu. Stávající relativní body na plánu zón tuto podmínku nesplňují. Odkaz ze směny může místo otevřít i člověku, který nesdílí vlastní polohu. Pro veřejný web vybírat jen zveřejnitelné vrstvy.

**Návrh pro den závodu.** Člověk zahájí sdílení ze své směny a předem vidí komu, na jak dlouho a jak je vypnout. Výchozí návrh dává přehled všech sdílejících Vojtovi, Vlastovi a výslovně pověřenému dispečinku, vedoucímu jeho oblast. Oprávnění vyhodnotí server při čtení i příjmu aktualizací. Poslední bod má čas měření a přesnost. Při přerušení přenosu zešedne a ukáže stáří. Ukončením sdílení, koncem směny nebo odebráním přístupu bod z mapy zmizí. Opožděný přenos po ukončení jej neobnoví. Běžný přehled potřebuje jen poslední platný bod. Souřadnice vynechat z běžného auditu, exportu a historie tras.

Sdílení při zobrazené stránce může zajistit web. Pro telefony v kapse navrhujeme nejdřív zkoušku malé mobilní části se systémovým oprávněním k poloze na pozadí. Příjemci mapy dál vystačí s webem. Přejímka proběhne v areálu na skutečném iPhonu a Androidu se zamčeným displejem, při ztrátě signálu, jeho návratu a ručním vypnutí. Baterii, stáří polohy a prodlevu ověřit v podmínkách běžné směny. Teprve podle výsledku rozhodnout o distribuci. [Mapa a zóny](08-MAPA-A-ZONY.md) · [Pravidla webové geolokace](https://www.w3.org/TR/geolocation/#request-a-position).

WhatsApp může doručit odkaz nebo jednorázový přihlašovací kód. Existující přihlašovací formulář vyžaduje nastaveného poskytovatele a zkoušku skutečného doručení. Přihlášení se má svázat se správným účtem a členstvím. Kód již existujícímu člověku nesmí vytvořit druhou provozní identitu. Rozhodnutí o odesílateli a ceně patří před aktivaci. WhatsApp Business API předá jednorázově zaslané souřadnice. Průběžné body pro tuto mapu získává aplikace přímo z telefonu. [Připravené přihlášení](PRIHLASOVANI.md) · [Polohové zprávy ve WhatsAppu](https://www.twilio.com/docs/whatsapp/message-features#location-message-types).

## Pořadí implementace a ověření

Pro první vydání je rozhodující [rozsah první verze](74-PRODUKTOVE-ROZHODNUTI.md). Vedení má vedle Partnerů, Personálu a Brigád samostatný Rozpočet. Na počítači může plánovat ročník a na telefonu ručně zapsat výdaj v místě nákupu. Mobilní vstup brigádníka vede k jeho vlastní službě.

Po praktické kontrole partnerského dema a posouzení provozu upřesňuje [produktové rozhodnutí](74-PRODUKTOVE-ROZHODNUTI.md) pořadí. Mobilní seznam Partnerů přijde v první dodávce. Ve fázi přípravy následuje po kartě zóny harmonogram s cíleným předáním změn a otevřené práce. Výdej vybavení a pilot živé polohy lze dodat samostatně.

1. **Partneři v kanceláři i v mobilu.** Začít kartou ve [vývojovém předání](72-PRINCIPY-A-PREDANI-VYVOJE.md). Dokončit stavy, filtr a návrat do rozpracovaného seznamu, potom platby a barter. Na počítači vyzkoušet editaci klávesnicí, na úzkém telefonu čitelný souhrn, dosažitelný detail a uložení po návratu. První výřez „Moje práce“ může využít tyto termíny a plnění hned.
2. **Použitelná Crew a vlastní služba.** Navázat na dnešní [Crew](../event-app/src/components/crew-workspace.tsx) a [provozní pohledy](../event-app/src/components/operations-views.tsx). Nejprve ručně založit směnu a přidělit dva fiktivní lidi v odděleném prostředí. Otestovat otevření na telefonu rolí brigádníka, druhou směnu a odebrání přístupu. Převod skutečných lidí má vlastní schválení.
3. **Rozpočet a finance v první verzi.** K partnerským příjmům přidat ručně zadávané příjmy a výdaje celého ročníku. Na telefonu pořídit nákup zaplacený osobně, na počítači dohledat otevřený doplatek a zapsat proplacení. Práva obou vedoucích vyzkoušet proti účtu bez finančního přístupu. Budoucí automatické převzetí registračních plateb vyžaduje předem sladit rozhraní s veřejnými registracemi.
4. **Příprava a den závodu.** Na existujících úkolech a zónách postupně vydat kartu zóny, předání směny a výdej vybavení. Skutečné mapové místo a přehled zón předcházejí živé vrstvě lidí. Zkouška sdílení na pozadí může v odděleném prostředí proběhnout dřív. Každý z těchto celků má samostatnou přejímku a přístup podle role.
5. **Před každým živým zásahem.** Ověřit obě pracovní kopie, cílový projekt, změny registrací, oprávnění a obnovu odpovídající zálohy. Sdílený web pod `/aplikace-test/` používá skutečnou evidenci. Převzetí mobilního provozu vyžaduje průchod na obou telefonních platformách v terénu a změřenou obnovu podle níže uvedených cílů.

### Provozní cíle potvrzené 1. 12. 2026

| Období podle místního dne závodu | Nejvyšší přípustná ztráta posledních zápisů | Nejdelší doba od výpadku do obnovení práce |
| --- | ---: | ---: |
| Běžný provoz | 24 hodin | 24 hodin |
| Sedmý až druhý den před závodem | 1 hodina | 3 hodiny |
| Den před závodem | 10 minut | 1 hodina |
| Den závodu | 10 minut | 30 minut |

Platí pro hlavní moduly. Návrh kombinuje úplnou šifrovanou vzdálenou kopii databáze včetně účtů, souborů příloh a konfigurace s častějším ukládáním změn a předem připraveným cílem pro závodní období. Dočasné místní zdroje zahrnout, dokud obsahují platné zápisy. Při převzetí změřit stáří skutečně obnovitelného záznamu a čas do přihlášení dvou rolí, otevření přílohy a oprávněného zápisu. Volba technického řešení, případné výdaje a splnění lhůt na reálném cíli čekají na ověření. [Provozní přejímka](45-PREDPROVOZNI-PROTOKOL.md).
