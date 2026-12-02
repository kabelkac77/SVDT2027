# Personál, směny a obsazení

2. 12. 2026. Karta podle [pořadí první verze](74-PRODUKTOVE-ROZHODNUTI.md) a [přejímky směn](72-PRINCIPY-A-PREDANI-VYVOJE.md). Základ je [PR #85](https://github.com/kabelkac77/SVDT2027/pull/85) na `0a09bdbd1c682bd322d5d46b0096532f1f8c7f2e`.

## Jak vyzkoušet

1. V izolovaném aktivním ročníku založ v **Lidi a crew** skupinu Registrace a jmenovitě zapiš člověka. V **Směny a obsazení** rozbal Registraci a přidej páteční přípravu s jedním místem a sobotní zápis se dvěma místy. Na sobotu doplň čas, místo, pracovní kontakt a pokyny.
2. Vedoucí Registrace přes **Přiřadit člověka** přidá stejnou osobu na obě směny. Použije **Potvrdit** jen v sobotu. Pátek hlásí 0 z 1, sobota 1 ze 2. Vedoucí může potvrzení vzít zpět nebo člověka odebrat.
3. Člen s účtem propojeným se zapsanou osobou otevře **Provoz závodu → Moje služba**. Vlastní směna ukáže kdy, kam, pokyny a pracovní kontakt i bez provozního úkolu. Potvrzené směny se zobrazí jako první. Tlačítko **Kdo je se mnou na směně** načte jen jména dalších potvrzených lidí.

## Data a oprávnění

- Skupiny a osoby jsou stávající Crew kategorie a jmenovité řádky se společnou identitou osoby. Směna má samostatný den, volitelný čas a potřebný počet. Domluvy v původních řádcích zůstávají čitelné. Do počtu se započítá jen potvrzené přidělení ke konkrétní směně. Osoba může mít více směn. V rámci jedné směny má nejvýše jedno přidělení.
- Kapacitu a údaje směny spravuje členství správce v ročníku. Provozní schválení ověří, že tuto odpovědnost mají Vojta a Vlasta. Vedoucí potřebuje záznam `crew_shift_leads` pro svou skupinu a aktivní členství Crew. Může obsadit a potvrdit směny této skupiny. Pověření se při této kartě zkouší nad fiktivními přiděleními.
- Člen dostane vlastní směny navázané na jeho účet. Změna identity, přesun nebo archivace pracovního řádku vyřadí neplatné přidělení z obsazení. Odpovědi směn a jmen spolupracovníků neobsahují odměny. Oprávnění k odměnám a správa pověření v uživatelském rozhraní mají vlastní návaznost.
- V archivu jde číst pouze povolenou část. Databáze ukládá změnu, audit a potvrzení stejného požadavku v jedné transakci. Při ztrátě potvrzení **Zkusit znovu** odešle stejný požadavek. Stará verze zápis zastaví.

## Izolované ověření

- Tři fiktivní účty v Playwrightu nad PGlite ověřily výpadek po založení směny, potvrzení pouze soboty a omezenou správu Registrace. Na 390 × 844 se kontakt k potvrzené sobotní směně ukázal před posunem a jméno kolegy až po otevření seznamu. Po odebrání přidělení se směna i kolega skryli.
- Databázové kontroly ověřily zákaz změny kapacity vedoucím, odmítnutí VIP a jiného ročníku, oddělení odměn, archiv, konflikt verze a odebrání pověření. Dvě transakce v dočasném PostgreSQL 18.6 získaly po čekání stejné ID. Zůstala jedna směna, jeden audit a jedno potvrzení požadavku.
- Prošly TypeScript, 324 aplikačních a databázových testů a 53 scénářů Playwright ve třech dotčených sadách Crew a Provozu.

## Provozní vydání

Nová migrace `202612021300_crew_staffing.sql` je v [plánu s otiskem SQL](shared-deployment-plan.json). Vydání vyžaduje samostatné schválení cílové databáze, migrace a skutečných oprávnění. Při předprovozní kontrole ověřit nové tabulky směn, přidělení, pověření a auditu, jejich pokrytí zálohou a úplnou obnovu v izolaci. Po schváleném nasazení provést přejímku se skutečnými účty a telefonem na cílovém HTTPS.
