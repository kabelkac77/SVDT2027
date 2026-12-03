# Obnova přihlášení při čtení a ukládání

## Příčina hlášení

PostgREST hlásí `JWT issued at future`, když je podle hodin ověřující služby čas vydání tokenu `iat` příliš daleko v budoucnosti. Občasný výskyt této chyby řeší PostgREST 14.18. Bez provozního záznamu Auth a PostgREST a bez ověření verze cíle nelze potvrdit, která příčina nastala na používané instanci. [Ověření nároků v PostgREST](https://raw.githubusercontent.com/PostgREST/postgrest/v13.0.7/src/PostgREST/Auth.hs) a [oprava serveru](https://github.com/PostgREST/postgrest/releases/tag/v14.18).

K ověření na provozní straně stačí čas incidentu v UTC, stav HTTP, kód chyby, identifikátor požadavku a verze obou služeb. Přístupové ani obnovovací tokeny, hesla a soubory relací do diagnostiky nepatří. Správce může podle záznamů ověřit rozdíl hodin a dostupnost schválené aktualizace PostgREST.

## Chování v aplikaci

- Když PostgREST odmítne token kvůli času, společný klient bezpečné čtení zkusí znovu po 350 ms a případně po další sekundě se stejnou relací. Platí i pro výslovně čtecí volání posílaná přes POST. Přetrvávající problém ukáže české vysvětlení a **Zkusit znovu**. Oprava nemění ověření podpisu, času ani přístupů na serveru.
- Po rozpoznaném vypršení přístupového tokenu společný klient použije obnovu relace ze Supabase SDK. Souběžné požadavky sdílejí jednu obnovu. Čtecí požadavek lze poté zopakovat s tokenem téhož přihlášeného účtu. Zápis aplikace automaticky neopakuje. Opakování z rozepsaného editoru zachová původní ID požadavku, pokud mohlo dojít k uložení.
- Když služba obnovu definitivně odmítne, aplikace skryje pracovní plochu a ponechá rozepsaný návrh v paměti otevřené záložky. Po přihlášení stejným účtem v nové záložce se vrátí původní editor a údaje se znovu načtou. Přepnutí na jiný účet otevře jeho vlastní pracovní plochu. Skutečné odebrání oprávnění má dosavadní pravidla databáze a aplikace. Zachování návrhu závisí na ponechání původní záložky otevřené. [Relace a automatická obnova Supabase](https://supabase.com/docs/guides/auth/sessions).

## Izolovaná přejímka

- První čtení ročníků Partnerů a první čtení role Crew dostaly odpověď HTTP 401 s kódem `PGRST303` a budoucím časem vydání. Čtení se dokončila při opakování. Přetrvávající chyba Partnerů se zobrazila česky a po **Zkusit znovu** se načetl ročník i partner.
- Vypršení tokenu při otevřeném editoru vedlo k jediné obnově přihlášení. Dokud uživatel znovu nestiskl **Uložit**, neproběhl další zápis. Po uložení zůstal jeden nový zápis v ročníku.
- Odmítnutá obnova skryla rozepsaná data. Stejný účet je po přihlášení v nové záložce obnovil. Jiný účet předchozí návrh nepřevzal. Souběžná čtení po vypršení sdílela jednu obnovu a pravá chyba oprávnění prošla beze změny. Pokus o obnovení při ztraceném potvrzení předchozího zápisu zachoval jeho ID.
- Prošly TypeScript, 53 scénářů Playwright v Partnerské sadě a 15 scénářů změn relace Crew. Samostatná regrese Provozu ověřila, že **Zkusit znovu** zachová rozepsaný úkol a při skutečném odebrání přístupu ho skryje.
- Provozní kontrola verze PostgREST, souvisejících záznamů a schváleného vydání zůstává samostatným krokem.
